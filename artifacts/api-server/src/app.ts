import express, { type Express, type Request, type Response, type NextFunction } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import pinoHttp from "pino-http";
import { rateLimit } from "express-rate-limit";
import { clerkMiddleware } from "@clerk/express";
import { CLERK_PROXY_PATH, clerkProxyMiddleware } from "./middlewares/clerkProxyMiddleware";
import router from "./routes";
import { logger } from "./lib/logger";

const app: Express = express();

// ─── Trust proxy (Replit runs behind a reverse proxy) ──────────────────────
// Required for accurate req.ip, rate limiting per real IP, and secure cookies.
app.set("trust proxy", 1);

// ─── Clerk proxy (must be before body parsers — streams raw bytes) ──────────
app.use(CLERK_PROXY_PATH, clerkProxyMiddleware());

// ─── Security headers via helmet ───────────────────────────────────────────
app.use(
  helmet({
    contentSecurityPolicy: false, // Frontend is served separately; keep flexible for Vite dev
    crossOriginResourcePolicy: { policy: "same-site" },
    crossOriginOpenerPolicy: { policy: "same-origin" },
    referrerPolicy: { policy: "strict-origin-when-cross-origin" },
    hsts: { maxAge: 31536000, includeSubDomains: true },
    noSniff: true,
    frameguard: { action: "deny" },
    xssFilter: true,
    hidePoweredBy: true,
  })
);

// ─── CORS ───────────────────────────────────────────────────────────────────
// Only allow requests from the known Replit deployment domains.
// Never use `origin: true` with credentials — that allows any site to call the API.
const ALLOWED_ORIGINS = new Set<string>(
  [
    process.env.REPLIT_DOMAINS,                         // prod: *.replit.app
    process.env.REPLIT_DEV_DOMAIN,                      // dev preview
    "http://localhost:3000",
    "http://localhost:5173",
    "http://localhost:80",
    "http://localhost",
  ]
    .filter(Boolean)
    .flatMap((d) => [`https://${d}`, `http://${d}`, d as string])
);

app.use(
  cors({
    origin: (origin, callback) => {
      // Same-origin requests (no Origin header) or allowed origins pass through.
      if (!origin || ALLOWED_ORIGINS.has(origin)) return callback(null, true);
      logger.warn({ origin }, "CORS blocked request from unlisted origin");
      callback(new Error("Not allowed by CORS"));
    },
    credentials: true,
    methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    maxAge: 86400,
  })
);

// ─── Global API rate limit ──────────────────────────────────────────────────
// Broad limit: 300 requests per 5 minutes per IP across all routes.
app.use(
  "/api",
  rateLimit({
    windowMs: 5 * 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many requests. Please slow down." },
  })
);

// ─── Request parsing ─────────────────────────────────────────────────────────
app.use(cookieParser());
// Hard limit on JSON body size to prevent payload DoS.
app.use(express.json({ limit: "1mb" }));
// extended: false uses the simple querystring library (avoids deep object parsing / prototype pollution).
app.use(express.urlencoded({ extended: false, limit: "1mb" }));

// ─── HTTP logging ─────────────────────────────────────────────────────────────
app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return { id: req.id, method: req.method, url: req.url?.split("?")[0] };
      },
      res(res) {
        return { statusCode: res.statusCode };
      },
    },
  })
);

// ─── Clerk auth middleware ───────────────────────────────────────────────────
app.use(clerkMiddleware());

// ─── Routes ──────────────────────────────────────────────────────────────────
app.use("/api", router);

// ─── 404 handler ─────────────────────────────────────────────────────────────
app.use((_req: Request, res: Response) => {
  res.status(404).json({ error: "Not found" });
});

// ─── Global error handler ────────────────────────────────────────────────────
// NEVER expose stack traces or internal error details to the client.
app.use((err: Error, req: Request, res: Response, _next: NextFunction) => {
  logger.error({ err, url: req.url, method: req.method }, "Unhandled server error");
  res.status(500).json({ error: "An internal server error occurred." });
});

export default app;
