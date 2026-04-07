import { Router, type IRouter, type Request, type Response, type NextFunction } from "express";
import { rateLimit } from "express-rate-limit";
import jwt from "jsonwebtoken";
import { db, subscriptionsTable, usageLogsTable, accountsTable, documentsTable } from "@workspace/db";
import { eq, desc, sum, count, and } from "drizzle-orm";

const router: IRouter = Router();

const JWT_SECRET = process.env.SESSION_SECRET ?? "change-me-in-production";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? "admin123";
const COOKIE_NAME = "cs_admin_token";

if (!process.env.ADMIN_PASSWORD) {
  console.warn("[SECURITY] ADMIN_PASSWORD env var not set — using insecure default. Set it immediately.");
}

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: { error: "Too many login attempts. Try again in 15 minutes." },
  standardHeaders: true,
  legacyHeaders: false,
});

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const token = req.cookies?.[COOKIE_NAME];
  if (!token) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  try {
    const payload = jwt.verify(token, JWT_SECRET) as { role: string };
    if (payload.role !== "admin") {
      res.status(403).json({ error: "Forbidden" });
      return;
    }
    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired session" });
  }
}

async function logAction(action: string, entityType?: string, entityId?: number, metadata?: object, ipAddress?: string) {
  try {
    await db.insert(usageLogsTable).values({
      action,
      entityType: entityType ?? null,
      entityId: entityId ?? null,
      metadata: metadata ? JSON.stringify(metadata) : null,
      ipAddress: ipAddress ?? null,
    });
  } catch { /* non-fatal */ }
}

router.post("/admin/login", loginLimiter, async (req, res): Promise<void> => {
  const { password } = req.body ?? {};
  if (!password || typeof password !== "string") {
    res.status(400).json({ error: "Password required" });
    return;
  }

  if (password !== ADMIN_PASSWORD) {
    await logAction("ADMIN_LOGIN_FAILED", undefined, undefined, {}, req.ip);
    res.status(401).json({ error: "Invalid credentials" });
    return;
  }

  const token = jwt.sign({ role: "admin" }, JWT_SECRET, { expiresIn: "8h" });
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: 8 * 60 * 60 * 1000,
  });

  await logAction("ADMIN_LOGIN", undefined, undefined, { ip: req.ip });
  res.json({ ok: true });
});

router.post("/admin/logout", requireAdmin, async (req, res): Promise<void> => {
  await logAction("ADMIN_LOGOUT");
  res.clearCookie(COOKIE_NAME, { httpOnly: true, sameSite: "strict" });
  res.json({ ok: true });
});

router.get("/admin/me", requireAdmin, async (_req, res): Promise<void> => {
  res.json({ role: "admin", authenticated: true });
});

router.get("/admin/stats", requireAdmin, async (_req, res): Promise<void> => {
  const [accountCount] = await db.select({ count: count() }).from(accountsTable);
  const [docCount] = await db.select({ count: count() }).from(documentsTable);
  const [subCount] = await db.select({ count: count() }).from(subscriptionsTable);
  const [activeSubs] = await db
    .select({ count: count() })
    .from(subscriptionsTable)
    .where(and(eq(subscriptionsTable.status, "ACTIVE"), eq(subscriptionsTable.suspended, false)));
  const [mrrRow] = await db
    .select({ total: sum(subscriptionsTable.monthlyFee) })
    .from(subscriptionsTable)
    .where(and(eq(subscriptionsTable.status, "ACTIVE"), eq(subscriptionsTable.suspended, false)));

  const recentLogs = await db
    .select()
    .from(usageLogsTable)
    .orderBy(desc(usageLogsTable.createdAt))
    .limit(10);

  res.json({
    accounts: accountCount.count,
    documents: docCount.count,
    totalSubscriptions: subCount.count,
    activeSubscriptions: activeSubs.count,
    mrr: parseFloat(String(mrrRow.total ?? "0")),
    recentActivity: recentLogs.map((l) => ({
      ...l,
      createdAt: l.createdAt.toISOString(),
    })),
  });
});

router.get("/admin/subscriptions", requireAdmin, async (_req, res): Promise<void> => {
  const subs = await db
    .select()
    .from(subscriptionsTable)
    .orderBy(desc(subscriptionsTable.createdAt));
  res.json(subs.map((s) => ({
    ...s,
    monthlyFee: parseFloat(String(s.monthlyFee)),
    createdAt: s.createdAt.toISOString(),
    updatedAt: s.updatedAt.toISOString(),
  })));
});

router.post("/admin/subscriptions", requireAdmin, async (req, res): Promise<void> => {
  const { clientName, email, plan, monthlyFee, startDate, renewalDate, notes } = req.body ?? {};
  if (!clientName || !email) {
    res.status(400).json({ error: "clientName and email are required" });
    return;
  }
  const VALID_PLANS = ["FREE", "PRO", "ENTERPRISE"];
  const safePlan = VALID_PLANS.includes(plan) ? plan : "FREE";
  const [sub] = await db.insert(subscriptionsTable).values({
    clientName,
    email,
    plan: safePlan,
    status: "ACTIVE",
    monthlyFee: String(parseFloat(monthlyFee ?? "0") || 0),
    startDate: startDate ?? null,
    renewalDate: renewalDate ?? null,
    notes: notes ?? null,
  }).returning();
  await logAction("SUBSCRIPTION_CREATED", "subscription", sub.id, { clientName, plan: safePlan });
  res.status(201).json({ ...sub, monthlyFee: parseFloat(String(sub.monthlyFee)), createdAt: sub.createdAt.toISOString(), updatedAt: sub.updatedAt.toISOString() });
});

router.patch("/admin/subscriptions/:id", requireAdmin, async (req, res): Promise<void> => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const { clientName, email, plan, status, monthlyFee, startDate, renewalDate, notes, suspended } = req.body ?? {};
  const VALID_PLANS = ["FREE", "PRO", "ENTERPRISE"];
  const VALID_STATUS = ["ACTIVE", "SUSPENDED", "CANCELLED"];
  const updates: Record<string, unknown> = { updatedAt: new Date() };
  if (clientName !== undefined) updates.clientName = clientName;
  if (email !== undefined) updates.email = email;
  if (plan !== undefined && VALID_PLANS.includes(plan)) updates.plan = plan;
  if (status !== undefined && VALID_STATUS.includes(status)) updates.status = status;
  if (monthlyFee !== undefined) updates.monthlyFee = String(parseFloat(monthlyFee) || 0);
  if (startDate !== undefined) updates.startDate = startDate;
  if (renewalDate !== undefined) updates.renewalDate = renewalDate;
  if (notes !== undefined) updates.notes = notes;
  if (suspended !== undefined) updates.suspended = Boolean(suspended);
  const [updated] = await db.update(subscriptionsTable).set(updates).where(eq(subscriptionsTable.id, id)).returning();
  if (!updated) { res.status(404).json({ error: "Not found" }); return; }
  await logAction("SUBSCRIPTION_UPDATED", "subscription", id, { updates });
  res.json({ ...updated, monthlyFee: parseFloat(String(updated.monthlyFee)), createdAt: updated.createdAt.toISOString(), updatedAt: updated.updatedAt.toISOString() });
});

router.delete("/admin/subscriptions/:id", requireAdmin, async (req, res): Promise<void> => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  await db.delete(subscriptionsTable).where(eq(subscriptionsTable.id, id));
  await logAction("SUBSCRIPTION_DELETED", "subscription", id);
  res.json({ ok: true });
});

router.get("/admin/activity", requireAdmin, async (req, res): Promise<void> => {
  const limit = Math.min(parseInt(String(req.query.limit ?? "50"), 10), 200);
  const logs = await db
    .select()
    .from(usageLogsTable)
    .orderBy(desc(usageLogsTable.createdAt))
    .limit(limit);
  res.json(logs.map((l) => ({ ...l, createdAt: l.createdAt.toISOString() })));
});

export default router;
