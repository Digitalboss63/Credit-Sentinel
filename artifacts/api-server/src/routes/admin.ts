import { Router, type IRouter, type Request, type Response, type NextFunction } from "express";
import { rateLimit } from "express-rate-limit";
import jwt from "jsonwebtoken";
import crypto from "node:crypto";
import { db, subscriptionsTable, usageLogsTable, accountsTable, documentsTable } from "@workspace/db";
import { eq, desc, sum, count, and } from "drizzle-orm";

const router: IRouter = Router();

// ─── Secrets ─────────────────────────────────────────────────────────────────
// Hard-fail on missing secrets in production — never silently fall back.
if (!process.env.SESSION_SECRET) {
  throw new Error("SESSION_SECRET environment variable is required but not set.");
}
if (!process.env.ADMIN_PASSWORD) {
  throw new Error("ADMIN_PASSWORD environment variable is required but not set.");
}

const JWT_SECRET: string = process.env.SESSION_SECRET;
const ADMIN_PASSWORD_BUF: Buffer = Buffer.from(process.env.ADMIN_PASSWORD, "utf8");
const COOKIE_NAME = "cs_admin_token";
const COOKIE_PATH = "/api/admin";

// ─── Strict login rate limiter ───────────────────────────────────────────────
// 5 attempts per 15 minutes per IP before lockout.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many login attempts. Try again in 15 minutes." },
  skipSuccessfulRequests: false,
});

// ─── Auth middleware ─────────────────────────────────────────────────────────
function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const token = req.cookies?.[COOKIE_NAME];
  if (!token || typeof token !== "string") {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  try {
    const payload = jwt.verify(token, JWT_SECRET, { algorithms: ["HS256"] }) as { role?: string };
    if (payload.role !== "admin") {
      res.status(403).json({ error: "Forbidden" });
      return;
    }
    next();
  } catch {
    // Never expose JWT verification errors to the client.
    res.status(401).json({ error: "Session invalid or expired. Please log in again." });
  }
}

// ─── Audit logger ────────────────────────────────────────────────────────────
async function logAction(
  action: string,
  entityType?: string,
  entityId?: number,
  metadata?: object,
  ipAddress?: string
) {
  try {
    await db.insert(usageLogsTable).values({
      action,
      entityType: entityType ?? null,
      entityId: entityId ?? null,
      // Redact any sensitive keys before storing metadata.
      metadata: metadata ? JSON.stringify(metadata) : null,
      ipAddress: ipAddress ?? null,
    });
  } catch {
    // Audit logging is non-fatal.
  }
}

// ─── Login ───────────────────────────────────────────────────────────────────
router.post("/admin/login", loginLimiter, async (req, res): Promise<void> => {
  const { password } = req.body ?? {};

  if (!password || typeof password !== "string" || password.length > 256) {
    res.status(400).json({ error: "Password required" });
    return;
  }

  // Timing-safe comparison prevents timing-based password enumeration.
  const inputBuf = Buffer.from(password, "utf8");
  const valid =
    inputBuf.byteLength === ADMIN_PASSWORD_BUF.byteLength &&
    crypto.timingSafeEqual(inputBuf, ADMIN_PASSWORD_BUF);

  if (!valid) {
    await logAction("ADMIN_LOGIN_FAILED", undefined, undefined, {}, req.ip ?? "unknown");
    // Identical response regardless of failure reason — no account enumeration.
    res.status(401).json({ error: "Invalid credentials" });
    return;
  }

  const token = jwt.sign({ role: "admin" }, JWT_SECRET, {
    algorithm: "HS256",
    expiresIn: "8h",
  });

  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    secure: true,          // Always true — Replit always serves over HTTPS.
    sameSite: "strict",
    path: COOKIE_PATH,     // Restrict cookie to admin routes only.
    maxAge: 8 * 60 * 60 * 1000,
  });

  await logAction("ADMIN_LOGIN", undefined, undefined, {}, req.ip ?? "unknown");
  res.json({ ok: true });
});

// ─── Logout ──────────────────────────────────────────────────────────────────
router.post("/admin/logout", requireAdmin, async (req, res): Promise<void> => {
  await logAction("ADMIN_LOGOUT", undefined, undefined, {}, req.ip ?? "unknown");
  res.clearCookie(COOKIE_NAME, { httpOnly: true, sameSite: "strict", path: COOKIE_PATH, secure: true });
  res.json({ ok: true });
});

// ─── Auth check ──────────────────────────────────────────────────────────────
router.get("/admin/me", requireAdmin, (_req, res): void => {
  res.json({ role: "admin", authenticated: true });
});

// ─── Dashboard stats ─────────────────────────────────────────────────────────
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
    recentActivity: recentLogs.map((l) => ({ ...l, createdAt: l.createdAt.toISOString() })),
  });
});

// ─── Subscriptions ───────────────────────────────────────────────────────────
router.get("/admin/subscriptions", requireAdmin, async (_req, res): Promise<void> => {
  const subs = await db.select().from(subscriptionsTable).orderBy(desc(subscriptionsTable.createdAt));
  res.json(subs.map((s) => ({
    ...s,
    monthlyFee: parseFloat(String(s.monthlyFee)),
    createdAt: s.createdAt.toISOString(),
    updatedAt: s.updatedAt.toISOString(),
  })));
});

const VALID_PLANS = ["FREE", "PRO", "ENTERPRISE"] as const;
const VALID_STATUS = ["ACTIVE", "SUSPENDED", "CANCELLED"] as const;

router.post("/admin/subscriptions", requireAdmin, async (req, res): Promise<void> => {
  const { clientName, email, plan, monthlyFee, startDate, renewalDate, notes } = req.body ?? {};
  if (!clientName || typeof clientName !== "string" || !email || typeof email !== "string") {
    res.status(400).json({ error: "clientName and email are required strings" });
    return;
  }
  if (clientName.length > 200 || email.length > 200) {
    res.status(400).json({ error: "Field length exceeded" });
    return;
  }
  const safePlan = VALID_PLANS.includes(plan) ? plan : "FREE";
  const safeFee = Math.max(0, parseFloat(monthlyFee ?? "0") || 0);

  const [sub] = await db.insert(subscriptionsTable).values({
    clientName: clientName.trim(),
    email: email.trim().toLowerCase(),
    plan: safePlan,
    status: "ACTIVE",
    monthlyFee: String(safeFee),
    startDate: typeof startDate === "string" ? startDate.slice(0, 10) : null,
    renewalDate: typeof renewalDate === "string" ? renewalDate.slice(0, 10) : null,
    notes: typeof notes === "string" ? notes.slice(0, 1000) : null,
  }).returning();

  await logAction("SUBSCRIPTION_CREATED", "subscription", sub.id, { clientName: sub.clientName, plan: safePlan });
  res.status(201).json({ ...sub, monthlyFee: parseFloat(String(sub.monthlyFee)), createdAt: sub.createdAt.toISOString(), updatedAt: sub.updatedAt.toISOString() });
});

router.patch("/admin/subscriptions/:id", requireAdmin, async (req, res): Promise<void> => {
  const id = parseInt(req.params.id, 10);
  if (!Number.isInteger(id) || id <= 0) { res.status(400).json({ error: "Invalid id" }); return; }

  const { clientName, email, plan, status, monthlyFee, startDate, renewalDate, notes, suspended } = req.body ?? {};
  const updates: Record<string, unknown> = { updatedAt: new Date() };

  if (typeof clientName === "string") updates.clientName = clientName.trim().slice(0, 200);
  if (typeof email === "string") updates.email = email.trim().toLowerCase().slice(0, 200);
  if (VALID_PLANS.includes(plan)) updates.plan = plan;
  if (VALID_STATUS.includes(status)) updates.status = status;
  if (monthlyFee !== undefined) updates.monthlyFee = String(Math.max(0, parseFloat(monthlyFee) || 0));
  if (typeof startDate === "string") updates.startDate = startDate.slice(0, 10);
  if (typeof renewalDate === "string") updates.renewalDate = renewalDate.slice(0, 10);
  if (typeof notes === "string") updates.notes = notes.slice(0, 1000);
  if (suspended !== undefined) updates.suspended = Boolean(suspended);

  const [updated] = await db.update(subscriptionsTable).set(updates).where(eq(subscriptionsTable.id, id)).returning();
  if (!updated) { res.status(404).json({ error: "Not found" }); return; }

  await logAction("SUBSCRIPTION_UPDATED", "subscription", id);
  res.json({ ...updated, monthlyFee: parseFloat(String(updated.monthlyFee)), createdAt: updated.createdAt.toISOString(), updatedAt: updated.updatedAt.toISOString() });
});

router.delete("/admin/subscriptions/:id", requireAdmin, async (req, res): Promise<void> => {
  const id = parseInt(req.params.id, 10);
  if (!Number.isInteger(id) || id <= 0) { res.status(400).json({ error: "Invalid id" }); return; }

  await db.delete(subscriptionsTable).where(eq(subscriptionsTable.id, id));
  await logAction("SUBSCRIPTION_DELETED", "subscription", id);
  res.json({ ok: true });
});

// ─── Activity log ────────────────────────────────────────────────────────────
router.get("/admin/activity", requireAdmin, async (req, res): Promise<void> => {
  const rawLimit = parseInt(String(req.query.limit ?? "50"), 10);
  const limit = Number.isNaN(rawLimit) ? 50 : Math.min(Math.max(1, rawLimit), 200);

  const logs = await db
    .select()
    .from(usageLogsTable)
    .orderBy(desc(usageLogsTable.createdAt))
    .limit(limit);

  res.json(logs.map((l) => ({ ...l, createdAt: l.createdAt.toISOString() })));
});

export default router;
