# Credit Sentinel — Full Application Handoff
**Date: April 8, 2026**
**Hand this to the next AI agent to resume work exactly where we left off.**

---

## 1. WHAT THIS APP IS

**App name:** Credit Sentinel
**Live at:** This Replit project — deploy with "Publish" button
**Audience:** Licensed attorneys, paralegals, Credit Recovery Agents, and (via the Detention module) families and detainees
**Core purpose:** AI-powered legal operations platform — ingests credit reports, identifies legal violations, generates dispute workflows, produces ready-to-mail documents in Word and PDF. Also includes a Detention Response module for people held without a trial date.

**Companion book:** There is a separate companion book (not in this repo) that uses QR codes to send readers into the Detention module. The app supports those QR routes.

---

## 2. MONOREPO STRUCTURE

```
/
├── artifacts/
│   ├── api-server/          ← Express backend (port 8080)
│   └── credit-analysis/     ← React + Vite frontend
├── lib/
│   ├── db/                  ← Drizzle ORM + PostgreSQL schema
│   ├── api-spec/            ← Shared API type specs
│   ├── api-zod/             ← Zod validation schemas
│   ├── api-client-react/    ← React Query hooks
│   └── integrations-openai-ai-server/  ← OpenAI client wrapper
├── handoff/                 ← This file and others
└── pnpm-workspace.yaml
```

**Package manager:** pnpm workspaces
**DB push command:** `cd lib/db && pnpm run push`
**API server build:** esbuild via `artifacts/api-server/build.mjs`

---

## 3. WORKFLOWS

| Workflow | Command | Port |
|---|---|---|
| API Server | `pnpm --filter @workspace/api-server run dev` | 8080 |
| Frontend | `pnpm --filter @workspace/credit-analysis run dev` | auto (reads PORT env) |

Both must be running for the app to work.

---

## 4. ENVIRONMENT VARIABLES

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `OPENAI_API_KEY` | GPT-4o for document generation |
| `SESSION_SECRET` | Admin JWT signing |
| `ADMIN_PASSWORD` | Admin login password |
| `VITE_CLERK_PUBLISHABLE_KEY` | Clerk auth (frontend) |
| `VITE_CLERK_PROXY_URL` | Clerk proxy (frontend) |

**Never hardcode secrets. Use Replit environment secrets panel.**

---

## 5. AUTHENTICATION

- **User auth:** Clerk (OAuth) — dev keys active
- **Public routes:** `/home`, `/pricing`
- **All app routes** require Clerk login
- **Admin routes** (`/admin/*`) use separate JWT auth — password from `ADMIN_PASSWORD` env var
- **CORS:** Explicit allowlist only — NEVER `origin: true`

---

## 6. DATABASE — CURRENT TABLES

All schemas in `lib/db/src/schema/`. Export all via `lib/db/src/schema/index.ts`.

| Table | Purpose |
|---|---|
| `accounts` | Credit report tradelines / accounts |
| `violations` | Legal violations per account |
| `process_steps` | 13-step dispute workflow per account |
| `questionnaire_answers` | Per-account Q&A answers |
| `documents` | AI-generated legal documents (credit module) |
| `subscriptions` | User subscription records |
| `usage_logs` | API usage logging |
| `agent_profiles` | Agent identity (name, firm, bar number) |
| `business_profiles` | Business credit profile |
| `business_accounts` | Business credit tradelines |
| `business_violations` | Violations on business accounts |
| `business_process_steps` | Dispute workflow for business accounts |
| `business_documents` | AI docs for business credit module |
| `detention_cases` | Detention module — case records |
| `detention_documents` | Detention module — generated letters |
| `detention_mail_logs` | Detention module — mail tracking |
| `detention_timeline` | Detention module — auto event log |

**Current live data:** Lamont Houser Junior — 32 accounts (EFX:1 / EXP:14 / TU:17)

---

## 7. COMPLETE FEATURE MAP

### Credit / Reporting Module
- Upload credit report (PDF or DOCX) — AI extracts tradelines into `accounts` table
- Accounts page: bureau filter tabs (All / EXP / TU / EFX / Cross-Bureau View)
- Bureau badge column, status column, priority sorting (IMMEDIATE → URGENT → HIGH → PROTECT → MONITOR)
- Reporting Agency Dispute Targets panel (EXP, TU, EFX mailing addresses)
- Cross-Bureau View tab: side-by-side comparison, discrepancy flags (balance mismatch = red, missing bureau = amber)
- Data broker placeholder panel (LexisNexis, Acxiom, CoreLogic, Innovis, ChexSystems) — **NOT BUILT — WAITING for user prompt**

### Document Generation (Credit Module)
- Generate legal documents per account: FDCPA Validation, FCRA Bureau Dispute, CFPB Complaint, etc.
- Documents page: red cards per document, Download Word + Download PDF buttons
- Word export: US Letter, Arial, 1440 margins, ShadingType.CLEAR, WidthType.DXA (all protocol-compliant)
- PDF export: pdfkit, US Letter, Helvetica
- Every document opens with a styled **MAILING RECORD** block (light blue header, navy border, 3 fill rows: Tracking No. / Receipt No. / Date Mailed)
- AI-generated mailing block text is stripped and replaced with the styled version — never appears twice

### Settings Page
- Route: `GET/PUT /api/settings/profile` → `agent_profiles` table
- Fields: name, firm (optional), bar number (optional), address, phone, email
- Card title: "Identity & Credentials"
- Agent profile values auto-inject into every generated document

### Questionnaire Module
- Per-account fact-finding questionnaires
- Routes: `/questionnaire/:id`

### Detention Response Module
- **Sidebar link:** "Detention Response" (Shield icon) → `/detention`
- Full documentation below in Section 8

### Admin Back Office
- Routes: `/admin`, `/admin/subscriptions`, `/admin/activity`
- Separate JWT auth — not Clerk
- Admin login at `/admin/login` with `ADMIN_PASSWORD`

---

## 8. DETENTION RESPONSE MODULE — COMPLETE SPEC

### What It Does
Helps people in jail, their families, and support people generate ready-to-mail legal letters. Plain language. 6th-grade reading level. No attorney required.

### Routes (Frontend)
| Route | Page |
|---|---|
| `/detention` | Case list |
| `/detention/new` | 3-step intake wizard |
| `/detention/:id` | Case detail — Documents / Mail / Timeline tabs |

### QR Deep Link Routes (for companion book)
| Route | Behavior |
|---|---|
| `/detention/inside` | Start Inside Path |
| `/detention/outside` | Start Outside Path |
| `/detention/generate?doc=DETENTION_NOTICE` | Direct to that doc type |
| `/detention/generate?doc=CASE_REQUEST` | etc. |
| `/detention/packet` | Evidence packet page |

### API Routes
| Method | Path | Purpose |
|---|---|---|
| GET/POST | `/api/detention/cases` | List / create cases |
| GET/PUT/DELETE | `/api/detention/cases/:id` | Single case CRUD |
| GET | `/api/detention/cases/:id/documents` | List documents |
| POST | `/api/detention/cases/:id/documents/generate` | Generate AI letter |
| GET | `/api/detention/documents/:id/download/pdf` | Download PDF |
| GET/POST | `/api/detention/cases/:id/mail-logs` | Mail tracking |
| PATCH | `/api/detention/mail-logs/:id/status` | Update mail status |
| GET | `/api/detention/cases/:id/timeline` | Case timeline |
| GET | `/api/detention/cases/:id/next-step` | Next action engine |
| GET | `/api/detention/cases/:id/evidence-packet` | PDF evidence packet (`?type=detention\|complaint\|full`) |

### 13 Document Types
**Inside:** `detention_notice`, `case_info_request`, `habeas_simple`, `detention_followup`
**Outside:** `family_case_info_request`, `family_detention_notice`, `family_records_request_jail`, `family_records_request_court`, `family_state_complaint`, `family_federal_complaint`
**Post-release:** `records_request_jail`, `records_request_court`, `discrepancy_report`

### Smart Features
- Pattern flag: auto-triggers when held 30+ days with no case number → red alert + escalation recommendations
- Next Action engine: reads case state, always returns up to 3 recommended next steps
- Evidence Packet PDF: cover + case summary + timeline + mail log + exhibit list (A, B, C...)
- Timeline: every action auto-logged (booking, doc generated, letter sent, response received)

### Key Files
| File | Purpose |
|---|---|
| `artifacts/api-server/src/routes/detention.ts` | All API routes |
| `artifacts/api-server/src/lib/detention-document-generator.ts` | OpenAI letter generation |
| `artifacts/credit-analysis/src/pages/detention/index.tsx` | Case list page |
| `artifacts/credit-analysis/src/pages/detention/new.tsx` | Intake wizard |
| `artifacts/credit-analysis/src/pages/detention/[id].tsx` | Case detail |
| `lib/db/src/schema/detentionCases.ts` | DB schema |
| `lib/db/src/schema/detentionDocuments.ts` | DB schema |
| `lib/db/src/schema/detentionMailLogs.ts` | DB schema |
| `lib/db/src/schema/detentionTimeline.ts` | DB schema |

---

## 9. DOCUMENT EXPORT ENGINE — CRITICAL RULES

**File:** `artifacts/api-server/src/lib/document-exporter.ts`

### DOCX Rules — NEVER VIOLATE
| Rule | Value |
|---|---|
| Paper size | `{ width: 12240, height: 15840 }` — US Letter always |
| Margins | `{ top: 1440, right: 1440, bottom: 1440, left: 1440 }` |
| Table width unit | `WidthType.DXA` only — NEVER WidthType.PERCENTAGE |
| Table shading | `ShadingType.CLEAR` only — NEVER ShadingType.SOLID (causes black backgrounds) |
| Bullets | `LevelFormat.BULLET` via numbering config — NEVER unicode in TextRun |
| Line breaks | Separate `Paragraph` elements — NEVER `\n` inside TextRun |
| Page breaks | `new Paragraph({ children: [new PageBreak()] })` |
| Font | Arial for all documents |

### pdfkit / fontkit — CRITICAL BUILD FIX
Both must stay in `externals` in `artifacts/api-server/build.mjs`.
esbuild cannot bundle these CJS packages — removing them breaks PDF export.

```javascript
external: ["*.node", "pdfkit", "pdfkit/*", "fontkit", "fontkit/*", ...]
```

### Mailing Record Block
Every exported document (both credit module and detention module) opens with a styled fill-in block:
- Word: bordered `Table` with light blue header band, 3 underline rows
- PDF: `doc.rect()` drawn box, same layout
- `stripMailingBlock()` removes the AI's raw text version from content before rendering

---

## 10. DESIGN SYSTEM

| Token | Value |
|---|---|
| Navy primary | `#1F3864` |
| Red accent | `#C00000` |
| UI font | Inter |
| Document font | Arial |
| No emojis | Ever |
| Sidebar | Shadcn Sidebar component |

---

## 11. ACTIVE CASE DATA — LAMONT HOUSER JUNIOR

| Field | Value |
|---|---|
| Full Name | LAMONT HOUSER JUNIOR |
| Address | 492 Camelot Pkwy Unit 2, Jonesboro, GA 30236 |
| DOB | 04/26/1961 |
| SSN (partial) | XXX-XX-3444 |
| State SOL | Georgia — 6 years (O.C.G.A. § 9-3-24) |
| DB accounts | 32 total: EFX:1 / EXP:14 / TU:17 |
| Volumes generated | I, II, III, IV, V (all downloadable from Documents page) |

See `handoff/GLOBAL_BUILD_PROTOCOLS.md` for full legal research, statute reference, volume contents, DOCX component library, and complete priority action table for all 32 accounts.

---

## 12. WHAT IS NOT BUILT — DO NOT BUILD WITHOUT USER GO-AHEAD

| Feature | Status | Notes |
|---|---|---|
| Data broker targeting | Blocked — amber placeholder on Accounts page | LexisNexis, Acxiom, CoreLogic, Innovis, ChexSystems. Wait for user prompt. |
| QWR draft vs final | Not built | User said: QWR = Word if draft, PDF if final. Logic not yet implemented. |
| Arbitration Navigation | Blocked | Attorney will provide USC codes before this is built. |
| D&B Business Credit module | Blocked | Schema exists, no routes or frontend. Wait for user go-ahead. |
| Async upload improvements | Low priority | Current upload works; async UX improvement pending. |
| Admin pricing sync | Low priority | $149 → $49.99 display sync pending. |
| Upload rate limiting | Low priority | Not yet implemented. |

---

## 13. KEY FILE REFERENCE

| File | What It Does |
|---|---|
| `artifacts/api-server/src/routes/index.ts` | Route registration — add new routers here |
| `artifacts/api-server/src/app.ts` | Express app setup, CORS config |
| `artifacts/api-server/src/lib/document-exporter.ts` | Word + PDF export engine |
| `artifacts/api-server/src/lib/document-generator.ts` | OpenAI system prompt for credit docs |
| `artifacts/api-server/src/lib/detention-document-generator.ts` | OpenAI system prompt for detention letters |
| `artifacts/api-server/build.mjs` | esbuild config — pdfkit + fontkit externals |
| `artifacts/credit-analysis/src/App.tsx` | React router — add new pages here |
| `artifacts/credit-analysis/src/components/layout.tsx` | Sidebar navigation — add new links here |
| `lib/db/src/schema/index.ts` | DB schema export — add new tables here |
| `lib/db/drizzle.config.ts` | Drizzle config |
| `handoff/GLOBAL_BUILD_PROTOCOLS.md` | Master legal reference — statutes, volumes, component library |

---

## 14. HOW TO ADD A NEW FEATURE (PATTERN TO FOLLOW)

1. Add schema to `lib/db/src/schema/newThing.ts`
2. Export from `lib/db/src/schema/index.ts`
3. Run `cd lib/db && pnpm run push` to create the table
4. Add routes to `artifacts/api-server/src/routes/newThing.ts`
5. Register router in `artifacts/api-server/src/routes/index.ts`
6. Add page to `artifacts/credit-analysis/src/pages/newThing/index.tsx`
7. Import and add route in `artifacts/credit-analysis/src/App.tsx`
8. Add sidebar link in `artifacts/credit-analysis/src/components/layout.tsx`
9. Restart both workflows

---

## 15. WHAT TO ASK THE USER BEFORE STARTING ANY SESSION

1. What do you want to work on today?
2. Is there any new context, documents, or USC codes to provide? (Especially for Arbitration Navigation)
3. Are you ready to move forward on the data broker module? (It's been waiting for your prompt)
4. Do you want to implement the QWR draft/final logic?

**Do not assume tasks from old scratchpad notes are the priority. Ask first.**

---

*Credit Sentinel — Full Application Handoff — April 8, 2026*
