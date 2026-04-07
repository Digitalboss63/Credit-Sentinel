import { Router, type IRouter } from "express";
import { db, accountsTable, violationsTable, processStepsTable } from "@workspace/db";
import { AnalyzeCreditReportBody } from "@workspace/api-zod";
import { analyzeCreditReport } from "../lib/ai-analysis.js";
import { generateProcessSteps } from "../lib/process-steps-engine.js";

const router: IRouter = Router();

router.post("/credit-report/analyze", async (req, res): Promise<void> => {
  const parsed = AnalyzeCreditReportBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { reportText, clientName, state } = parsed.data;

  req.log.info({ reportLength: reportText.length }, "Starting credit report analysis");

  const analysis = await analyzeCreditReport(
    reportText,
    clientName ?? null,
    state ?? null
  );

  const createdAccounts = [];

  for (const extracted of analysis.accounts) {
    // Insert account
    const [account] = await db.insert(accountsTable).values({
      creditorName: extracted.creditorName,
      accountNumber: extracted.accountNumber,
      balance: extracted.balance != null ? String(extracted.balance) : null,
      debtType: extracted.debtType,
      secured: extracted.secured,
      currentHolder: extracted.currentHolder,
      arbitrationClause: extracted.arbitrationClause,
      solStatus: extracted.solStatus,
      solExpiry: extracted.solExpiry,
      sevenYearDelete: extracted.sevenYearDelete,
      bureaus: extracted.bureaus,
      priority: extracted.priority,
      status: extracted.status,
      tilaViolation: extracted.tilaViolation,
      fcraViolation: extracted.fcraViolation,
      fdcpaViolation: extracted.fdcpaViolation,
      mlaNotes: extracted.mlaNotes,
      notes: extracted.notes,
    }).returning();

    // Insert violations
    if (extracted.violations && extracted.violations.length > 0) {
      await db.insert(violationsTable).values(
        extracted.violations.map((v) => ({
          accountId: account.id,
          statute: v.statute,
          violationType: v.violationType,
          description: v.description,
          severity: v.severity,
          actionRequired: v.actionRequired,
        }))
      );
    }

    // Generate and insert process steps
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

    createdAccounts.push({
      ...account,
      balance: account.balance ? parseFloat(String(account.balance)) : null,
      createdAt: account.createdAt.toISOString(),
      updatedAt: account.updatedAt.toISOString(),
    });
  }

  req.log.info({ accountsCreated: createdAccounts.length }, "Credit report analysis complete");

  res.json({
    clientName: analysis.clientName,
    state: analysis.state,
    accountsFound: analysis.accounts.length,
    accountsCreated: createdAccounts.length,
    summary: analysis.summary,
    accounts: createdAccounts,
  });
});

export default router;
