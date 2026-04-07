# Credit Sentinel — Architecture

## System Overview

```
Browser (React + Vite)
    ↓ HTTPS (Replit proxy)
Express API Server (port 8080)
    ↓
PostgreSQL (Replit managed DB)
    ↓
OpenAI API (GPT-4o)
```

## Monorepo Structure (pnpm workspaces)

```
/workspace
├── artifacts/
│   ├── api-server/          @workspace/api-server
│   │   ├── src/
│   │   │   ├── app.ts           Express app + middleware
│   │   │   ├── index.ts         Server entry point
│   │   │   ├── routes/
│   │   │   │   ├── index.ts     Route aggregator
│   │   │   │   ├── admin.ts     Admin back office (JWT auth)
│   │   │   │   ├── accounts.ts  Tradeline CRUD
│   │   │   │   ├── documents.ts Document generation
│   │   │   │   └── credit-report.ts  Upload + AI analysis
│   │   │   └── lib/
│   │   │       ├── ai-analysis.ts       OpenAI extraction
│   │   │       ├── process-steps-engine.ts  12-phase generator
│   │   │       └── logger.ts
│   │   └── build.mjs        esbuild config (ESM output)
│   │
│   └── credit-analysis/     @workspace/credit-analysis
│       └── src/
│           ├── App.tsx
│           ├── pages/
│           │   ├── dashboard.tsx
│           │   ├── upload.tsx
│           │   ├── accounts/index.tsx
│           │   ├── accounts/[id].tsx
│           │   ├── questionnaire/[id].tsx
│           │   └── documents/index.tsx
│           └── components/
│               ├── layout.tsx       Main nav sidebar
│               └── admin-layout.tsx Admin sidebar
│
├── lib/
│   ├── db/src/schema/index.ts    Drizzle ORM schema (7 tables)
│   ├── api-zod/                  Shared Zod schemas
│   └── api-client-react/         Generated React Query hooks
│
└── handoff/                      This documentation
```

## Database Schema (7 tables)

| Table | Purpose |
|---|---|
| `accounts` | Credit tradelines extracted from reports |
| `violations` | Per-account legal violations (FCRA/FDCPA/TILA/UCC/MLA) |
| `process_steps` | 12-phase dispute strategy steps per account |
| `questionnaire_answers` | Client fact-finding responses |
| `documents` | Generated legal documents (metadata) |
| `subscriptions` | Admin-managed client subscriptions |
| `usage_logs` | Admin audit trail |

## PDF Extraction Architecture

**Problem solved (critical):** `pdf-parse` was upgraded to v2 (class-based API), breaking all existing code that called it as a function.

**Solution:** Use `pdfjs-dist` directly. Since the bundle runs from `dist/` with no local `node_modules`, the import chain is:

```
dist/index.mjs
  → createRequire(import.meta.url) → resolve "pdf-parse" from pkgRoot
  → createRequire from pdf-parse's CJS dir → resolve "pdfjs-dist"
  → pathToFileURL(pdfjsRoot + "legacy/build/pdf.mjs")
  → import(fileURL) → getDocument function
```

This bypasses Node's bare-specifier ESM resolution (which fails from `dist/`) by using absolute filesystem URLs.

## Security Architecture

- **CORS**: Allowlist of Replit deployment domains only — never `origin: true`
- **Helmet**: X-Frame-Options: DENY, HSTS, X-Content-Type-Options, Referrer-Policy
- **Rate limiting**: 300 req/5min global; 5 login attempts/15min on admin login
- **Auth**: JWT (HS256) in httpOnly cookie, path scoped to `/api/admin`
- **Password**: Timing-safe comparison via `crypto.timingSafeEqual`
- **Body limits**: 1MB JSON, 20MB file upload (multer)
- **Error sanitization**: Global error handler never exposes stack traces

## Design System

- Primary Navy: `#1F3864`
- Accent Red: `#C00000`
- Slate: `#2E4057`
- Fonts: Inter (UI), Arial (documents)
- Footer: "Without Prejudice — UCC 1-308"
- No emojis in UI
