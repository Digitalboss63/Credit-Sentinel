# Credit Sentinel — Architecture

## System Overview

```
Browser (React + Vite)
    ↓ HTTPS (Replit reverse proxy — mTLS)
Express API Server (port from $PORT env var)
    ↓
PostgreSQL (Replit managed DB — DATABASE_URL)
    ↓
OpenAI API (GPT-4o — OPENAI_API_KEY)
```

---

## Monorepo Structure (pnpm workspaces)

```
/workspace
├── artifacts/
│   ├── api-server/               @workspace/api-server
│   │   ├── src/
│   │   │   ├── app.ts            Express app + all middleware
│   │   │   ├── index.ts          Server entry (reads $PORT)
│   │   │   ├── routes/
│   │   │   │   ├── index.ts      Route aggregator
│   │   │   │   ├── admin.ts      Admin back office (JWT auth)
│   │   │   │   ├── accounts.ts   Tradeline CRUD + process steps
│   │   │   │   ├── documents.ts  Document generation + download
│   │   │   │   └── credit-report.ts  Upload + AI analysis
│   │   │   └── lib/
│   │   │       ├── ai-analysis.ts         OpenAI extraction engine
│   │   │       ├── process-steps-engine.ts  13-step dispute generator
│   │   │       └── logger.ts
│   │   └── build.mjs             esbuild config (ESM bundle → dist/)
│   │
│   └── credit-analysis/          @workspace/credit-analysis
│       └── src/
│           ├── App.tsx            All routes (public + app + admin + report)
│           ├── pages/
│           │   ├── home.tsx               Public landing page
│           │   ├── pricing.tsx            Public pricing page
│           │   ├── dashboard.tsx
│           │   ├── upload.tsx
│           │   ├── accounts/index.tsx
│           │   ├── accounts/[id].tsx      Account detail + AI/Manual toggle
│           │   ├── accounts/report.tsx    Printable PDF report
│           │   ├── questionnaire/[id].tsx
│           │   └── documents/index.tsx
│           └── components/
│               ├── layout.tsx             Main nav sidebar
│               ├── public-nav.tsx         Public marketing nav
│               └── admin-layout.tsx       Admin sidebar
│
├── lib/
│   ├── db/src/schema/index.ts    Drizzle ORM schema (7 tables)
│   ├── api-zod/                  Shared Zod schemas
│   └── api-client-react/         Generated React Query hooks
│
└── handoff/                      This documentation
```

---

## Database Schema (7 tables)

| Table | Purpose |
|---|---|
| `accounts` | Credit tradelines extracted from reports |
| `violations` | Per-account legal violations (FCRA/FDCPA/TILA/UCC/MLA) |
| `process_steps` | 13-step dispute strategy steps per account |
| `questionnaire_answers` | Client fact-finding responses |
| `documents` | Generated legal documents (metadata + content) |
| `subscriptions` | Admin-managed client subscriptions |
| `usage_logs` | Admin audit trail |

---

## PDF Extraction Architecture

### The Problem
`pdf-parse` v1 exported a single callable function. v2 changed to a class-based export. There is no reliable way to call `pdf-parse` v2 as a function. Additionally, the esbuild bundle runs from `dist/` which has no local `node_modules`, so bare module specifiers fail at runtime.

### The Solution: Chained createRequire + pathToFileURL

```typescript
// Step 1: resolve pdf-parse from the api-server package root (where it is a direct dep)
const pkgReq = createRequire(new URL("../../package.json", import.meta.url).pathname);
const pdfParseDir = path.dirname(pkgReq.resolve("pdf-parse"));

// Step 2: from pdf-parse's CJS directory, resolve pdfjs-dist (pdf-parse's own dep)
const ppReq = createRequire(path.join(pdfParseDir, "package.json"));
const pdfjsRoot = path.dirname(ppReq.resolve("pdfjs-dist"));

// Step 3: import pdfjs-dist via absolute file URL — bypasses ESM bare-specifier resolution
const pdfjsUrl = pathToFileURL(path.join(pdfjsRoot, "legacy", "build", "pdf.mjs")).href;
const { getDocument } = await import(pdfjsUrl);
```

This was verified with a real 2.2MB TransUnion PDF → 98,806 chars extracted, 16 accounts created.

**File:** `artifacts/api-server/src/routes/credit-report.ts` — functions `getPdfjsGetDocument()` and `extractPdfText()`

---

## DOCX Generation Constraints

The `docx` npm package has undocumented runtime-fail behaviors. These must be followed exactly:

| Rule | Reason |
|---|---|
| **NEVER use `ShadingType.SOLID`** | Causes runtime crash — use `ShadingType.CLEAR` |
| **NEVER use `WidthType.PERCENTAGE`** | Causes DOCX corruption — use `WidthType.DXA` with explicit points |
| **Always use US Letter** | `pageSize: { width: 12240, height: 15840 }` — 8.5" × 11" in twips |
| **Margins in twips** | 1440 twips = 1 inch — use `{ top: 1440, bottom: 1440, left: 1800, right: 1800 }` |

**File:** `artifacts/api-server/src/routes/documents.ts`

---

## Step Classification System (Frontend Only)

The 13-step dispute process is classified front-end via the `getStepMeta(title: string)` function in `artifacts/credit-analysis/src/pages/accounts/[id].tsx`.

Classification is based on keyword matching against the step title string. No database changes are needed — this is purely a display layer concern.

| Executor | Badge color | Trigger keywords |
|---|---|---|
| AI | Blue | "forensic", "master account registry", "pull complete credit", "all three bureaus" |
| AI_PREPARE | Violet | "debt validation", "fdcpa", "qualified written", "cfpb", "notice of dispute", "arbitration", "promissory note", "dishonor", "round 1", "fcra bureau", "bureau dispute", "tila", "rescission" |
| HUMAN | Amber | "notary round 2", "round 2", "round 3", "non-response", "irs", "administrative remedy" |

AI mode state persists in `localStorage` under key `cs_dispute_mode`. Defaults to `"ai"`.

---

## Report URL Scheme

`/accounts/:id/report` accepts these query parameters:

| Param | Values | Effect |
|---|---|---|
| `mode` | `personal` or `agent` | Changes cover labels and UCC footer |
| `clientName` | string | Shown on cover |
| `caseRef` | string | Case reference number |
| `agent` | string | Credit Recovery Agent / attorney name (agent mode only) |
| `sections` | comma-separated list | Which sections to include: `cover,summary,profile,violations,steps,step_detail` |

---

## Security Architecture

| Control | Implementation |
|---|---|
| CORS | Allowlist of Replit deployment domains only — **never `origin: true`** |
| Headers | Helmet: X-Frame-Options DENY, HSTS, X-Content-Type-Options, Referrer-Policy |
| Rate limiting | 300 req/5min global; 5 login attempts/15min on admin login |
| Auth | JWT HS256 in httpOnly cookie, path `/api/admin`, 8h expiry |
| Password | Timing-safe comparison via `crypto.timingSafeEqual` |
| Body limits | 1MB JSON, 20MB file upload (multer) |
| Error sanitization | Global error handler never exposes stack traces |
| Hard-fail secrets | SESSION_SECRET + ADMIN_PASSWORD required at startup |
