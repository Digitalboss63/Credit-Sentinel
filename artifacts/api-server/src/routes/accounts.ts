import { Router, type IRouter } from "express";
import { eq, sql } from "drizzle-orm";
import { db, accountsTable, violationsTable, processStepsTable } from "@workspace/db";
import {
  CreateAccountBody,
  UpdateAccountBody,
  GetAccountParams,
  UpdateAccountParams,
  DeleteAccountParams,
  GetAccountViolationsParams,
  GetAccountProcessStepsParams,
  CompleteProcessStepParams,
} from "@workspace/api-zod";
import { generateProcessSteps } from "../lib/process-steps-engine.js";

const router: IRouter = Router();

router.get("/accounts/summary", async (req, res): Promise<void> => {
  const accounts = await db.select().from(accountsTable);

  const totalBalance = accounts.reduce((sum, a) => {
    const bal = a.balance ? parseFloat(String(a.balance)) : 0;
    return sum + bal;
  }, 0);

  res.json({
    totalAccounts: accounts.length,
    totalBalance,
    immediateCount: accounts.filter((a) => a.priority === "IMMEDIATE").length,
    urgentCount: accounts.filter((a) => a.priority === "URGENT").length,
    highCount: accounts.filter((a) => a.priority === "HIGH").length,
    protectCount: accounts.filter((a) => a.priority === "PROTECT").length,
    solExpiredCount: accounts.filter((a) => a.solStatus === "Expired").length,
    arbitrationCount: accounts.filter((a) => a.arbitrationClause).length,
    tilaViolationCount: accounts.filter((a) => a.tilaViolation).length,
    fcraViolationCount: accounts.filter((a) => a.fcraViolation).length,
    fdcpaViolationCount: accounts.filter((a) => a.fdcpaViolation).length,
  });
});

router.get("/accounts", async (_req, res): Promise<void> => {
  const accounts = await db.select().from(accountsTable).orderBy(accountsTable.createdAt);
  res.json(accounts.map((a) => ({
    ...a,
    balance: a.balance ? parseFloat(String(a.balance)) : null,
    createdAt: a.createdAt.toISOString(),
    updatedAt: a.updatedAt.toISOString(),
  })));
});

router.post("/accounts", async (req, res): Promise<void> => {
  const parsed = CreateAccountBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [account] = await db.insert(accountsTable).values({
    ...parsed.data,
    balance: parsed.data.balance != null ? String(parsed.data.balance) : null,
  }).returning();

  // Generate process steps for this account
  const steps = generateProcessSteps({
    debtType: account.debtType,
    secured: account.secured,
    currentHolder: account.currentHolder,
    arbitrationClause: account.arbitrationClause,
    solStatus: account.solStatus,
    tilaViolation: account.tilaViolation,
    fcraViolation: account.fcraViolation,
    fdcpaViolation: account.fdcpaViolation,
    priority: account.priority,
  });

  if (steps.length > 0) {
    await db.insert(processStepsTable).values(
      steps.map((s) => ({ ...s, accountId: account.id }))
    );
  }

  res.status(201).json({
    ...account,
    balance: account.balance ? parseFloat(String(account.balance)) : null,
    createdAt: account.createdAt.toISOString(),
    updatedAt: account.updatedAt.toISOString(),
  });
});

router.get("/accounts/:id", async (req, res): Promise<void> => {
  const params = GetAccountParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [account] = await db.select().from(accountsTable).where(eq(accountsTable.id, params.data.id));
  if (!account) {
    res.status(404).json({ error: "Account not found" });
    return;
  }

  res.json({
    ...account,
    balance: account.balance ? parseFloat(String(account.balance)) : null,
    createdAt: account.createdAt.toISOString(),
    updatedAt: account.updatedAt.toISOString(),
  });
});

router.patch("/accounts/:id", async (req, res): Promise<void> => {
  const params = UpdateAccountParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateAccountBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const updateData: Record<string, unknown> = { ...parsed.data };
  if (parsed.data.balance != null) {
    updateData.balance = String(parsed.data.balance);
  }

  const [account] = await db
    .update(accountsTable)
    .set(updateData)
    .where(eq(accountsTable.id, params.data.id))
    .returning();

  if (!account) {
    res.status(404).json({ error: "Account not found" });
    return;
  }

  res.json({
    ...account,
    balance: account.balance ? parseFloat(String(account.balance)) : null,
    createdAt: account.createdAt.toISOString(),
    updatedAt: account.updatedAt.toISOString(),
  });
});

router.delete("/accounts/:id", async (req, res): Promise<void> => {
  const params = DeleteAccountParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  await db.delete(violationsTable).where(eq(violationsTable.accountId, params.data.id));
  await db.delete(processStepsTable).where(eq(processStepsTable.accountId, params.data.id));
  const [account] = await db.delete(accountsTable).where(eq(accountsTable.id, params.data.id)).returning();

  if (!account) {
    res.status(404).json({ error: "Account not found" });
    return;
  }

  res.sendStatus(204);
});

router.get("/accounts/:id/violations", async (req, res): Promise<void> => {
  const params = GetAccountViolationsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const violations = await db
    .select()
    .from(violationsTable)
    .where(eq(violationsTable.accountId, params.data.id))
    .orderBy(violationsTable.createdAt);

  res.json(violations.map((v) => ({
    ...v,
    createdAt: v.createdAt.toISOString(),
  })));
});

router.get("/accounts/:id/process-steps", async (req, res): Promise<void> => {
  const params = GetAccountProcessStepsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const steps = await db
    .select()
    .from(processStepsTable)
    .where(eq(processStepsTable.accountId, params.data.id))
    .orderBy(processStepsTable.phaseNumber, processStepsTable.stepNumber);

  res.json(steps.map((s) => ({
    ...s,
    completedAt: s.completedAt ? s.completedAt.toISOString() : null,
    createdAt: s.createdAt.toISOString(),
  })));
});

router.patch("/accounts/:id/process-steps/:stepId/complete", async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const rawStepId = Array.isArray(req.params.stepId) ? req.params.stepId[0] : req.params.stepId;
  const params = CompleteProcessStepParams.safeParse({ id: rawId, stepId: rawStepId });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [step] = await db
    .update(processStepsTable)
    .set({ completed: true, completedAt: new Date() })
    .where(
      sql`${processStepsTable.id} = ${params.data.stepId} AND ${processStepsTable.accountId} = ${params.data.id}`
    )
    .returning();

  if (!step) {
    res.status(404).json({ error: "Process step not found" });
    return;
  }

  res.json({
    ...step,
    completedAt: step.completedAt ? step.completedAt.toISOString() : null,
    createdAt: step.createdAt.toISOString(),
  });
});

export default router;
