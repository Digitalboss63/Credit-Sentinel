# Claytara Credit Analysis — Project Documentation

## Overview
Claytara Credit Analysis is a professional full-stack legal operations platform for licensed attorneys and paralegals specializing in credit dispute, debt discharge, and recovery processes. It ingests credit reports via AI (GPT-based analysis), identifies per-creditor legal violations (FCRA, FDCPA, TILA, UCC, MLA), generates 11-phase dispute process steps, serves dynamic questionnaires, and produces ready-to-send legal documents.

## Architecture

### Monorepo Structure (pnpm workspaces)
```
/
├── artifacts/
│   ├── api-server/          # Express.js API backend (port 8080)
│   └── credit-analysis/     # React + Vite frontend (previewPath: "/")
├── lib/
│   ├── api-client-react/    # Orval-generated React hooks
│   ├── api-spec/            # OpenAPI spec (openapi.yaml) + orval config
│   ├── api-zod/             # Orval-generated Zod schemas
│   ├── db/                  # Drizzle ORM schema + PostgreSQL migrations
│   └── integrations-openai-ai-server/  # OpenAI AI integration
```

### Tech Stack
- **Frontend**: React + Vite, shadcn/ui, TanStack Query, wouter routing, Tailwind CSS
- **Backend**: Express.js (v5), TypeScript ESM, pino logging, Drizzle ORM
- **Database**: PostgreSQL (Drizzle Kit push migrations)
- **AI**: OpenAI GPT via `@workspace/integrations-openai-ai-server` (model: gpt-5.2)
- **API**: OpenAPI 3.1, code-generated hooks (Orval), Zod validation

## Database Schema

### Tables
1. **accounts** — Master credit account/tradeline registry
   - Fields: id, creditorName, accountNumber, balance (numeric), debtType, secured, currentHolder, arbitrationClause, solStatus, solExpiry, sevenYearDelete, bureaus, priority, status, tilaViolation, fcraViolation, fdcpaViolation, mlaNotes, notes, createdAt, updatedAt
   
2. **violations** — Per-account legal violations
   - Fields: id, accountId, statute, violationType, description, severity, actionRequired, createdAt

3. **process_steps** — 12-phase dispute process steps per account
   - Fields: id, accountId, phaseNumber, phaseName, stepNumber, title, description, legalAuthority, deadline, completed, completedAt, createdAt

4. **questionnaire_answers** — Account-specific fact-finding answers
   - Fields: id, accountId, questionId, questionText, answer, createdAt, updatedAt

5. **documents** — Generated legal documents
   - Fields: id, accountId, documentType, documentName, content, status, createdAt

## Frontend Pages

| Route | Page | Description |
|-------|------|-------------|
| `/` | Dashboard | Command Center with summary stats, priority accounts |
| `/upload` | Upload Report | Paste credit report text for AI analysis |
| `/accounts` | Account Registry | Master table with all tradelines, color-coded priority |
| `/accounts/:id` | Account Detail | Profile + violations + 12-phase dispute process |
| `/questionnaire/:id` | Questionnaire | Dynamic fact-finding questions by account type |
| `/documents` | Document Library | Generated legal documents with view/copy/download |

## Backend API Routes

### Accounts
- `GET /api/accounts` — List all accounts
- `POST /api/accounts` — Create account (auto-generates process steps)
- `GET /api/accounts/summary` — Dashboard summary statistics
- `GET /api/accounts/:id` — Get single account
- `PATCH /api/accounts/:id` — Update account
- `DELETE /api/accounts/:id` — Delete account + cascade
- `GET /api/accounts/:id/violations` — Get violations for account
- `GET /api/accounts/:id/process-steps` — Get dispute process steps
- `PATCH /api/accounts/:id/process-steps/:stepId/complete` — Mark step complete

### Credit Report
- `POST /api/credit-report/analyze` — AI analysis of raw credit report text

### Questionnaire
- `GET /api/questionnaire/:accountId` — Get questionnaire with saved answers
- `POST /api/questionnaire/:accountId` — Submit/save questionnaire answers

### Documents
- `GET /api/documents` — List all generated documents
- `POST /api/documents/generate` — Generate legal document via AI
- `GET /api/documents/:id` — Get single document
- `DELETE /api/documents/:id` — Delete document

## AI Service Library Files

### `artifacts/api-server/src/lib/`
1. **ai-analysis.ts** — Credit report AI extraction via OpenAI
   - Function: `analyzeCreditReport(reportText, clientName, state)`
   - Returns structured accounts with violations per FCRA/FDCPA/TILA/UCC analysis

2. **document-generator.ts** — 9 legal document types via OpenAI
   - Function: `generateLegalDocument(documentType, account, answers, additionalContext)`
   - Types: FDCPA Validation Demand, FCRA Bureau Dispute, TILA Rescission Notice, Arbitration Demand, CFPB Complaint, Notice of Dispute, Qualified Written Request, Private Promissory Note, Notice of Dishonor

3. **process-steps-engine.ts** — 12-phase dispute workflow generator
   - Function: `generateProcessSteps(accountContext)`
   - Phases: Intelligence, FDCPA, QWR (secured), CFPB, Notice of Dispute, Arbitration (if clause), Promissory Note, Notary Rounds 1-3, FCRA Disputes, IRS Remedy

4. **questionnaire-engine.ts** — Account-type-adaptive questions
   - Function: `generateQuestionnaire(accountContext)`
   - Adapts to: title loans, credit cards, secured debts, collections/debt buyers, SOL-expired accounts

## Design System (Global Build Protocols)
- **Primary Navy**: #1F3864 — sidebar, headers, primary buttons
- **Slate Secondary**: #2E4057 — secondary elements
- **Accent Red**: #C00000 — alerts, violations, IMMEDIATE priority badges
- **Font**: Inter (UI), Arial (documents)
- **Footer**: "Without Prejudice — UCC 1-308" on dashboard

## Legal Framework
- **11-12 Phase Dispute Process**: Foundation → FDCPA → QWR → CFPB → Notice of Dispute → Arbitration → Promissory Note → Notary Rounds 1-3 → FCRA → IRS
- **Key Statutes**: FCRA §1681i/§1681s-2(b)/§1681e(b), FDCPA §1692g, TILA §1635/§1638, UCC 3-104/3-302/3-311/3-505/3-603/1-308, FAA 9 U.S.C. §1, RESPA 12 U.S.C. §2605
- **Georgia SOL**: 6 years for written contracts (O.C.G.A. § 9-3-24)

## Environment Variables
- `DATABASE_URL` — PostgreSQL connection string (auto-configured)
- `SESSION_SECRET` — Session secret (set via secrets)
- OpenAI integration is via Replit's built-in AI integration proxy

## Development Commands
```bash
# Install packages
pnpm install --no-frozen-lockfile

# Push DB schema migrations
pnpm --filter @workspace/db run push

# Regenerate API client from OpenAPI spec
pnpm --filter @workspace/api-spec run codegen

# Start API server
pnpm --filter @workspace/api-server run dev

# Start frontend
pnpm --filter @workspace/credit-analysis run dev
```

## Known Architecture Notes
- Question types from the questionnaire engine are normalized to uppercase in the route handler (yes_no → YES_NO, select → MULTIPLE_CHOICE)
- Options arrays are joined with "," separator in the API response
- The completeProcessStep mutation takes `{ id: accountId, stepId }` as vars
- The submitQuestionnaire mutation takes `{ accountId, data: { answers } }` as vars
- Document types use full strings with spaces (e.g., "FDCPA Validation Demand") not underscores
- Balance field is stored as numeric in PostgreSQL but returned as JS number (parseFloat)
- Cascade delete: deleting account also deletes violations and process steps

## User Preferences
- No emojis anywhere in the UI
- Dense, professional law-firm aesthetic
- "Without Prejudice — UCC 1-308" footer on dashboard
- Attorney work product — all generated documents include proper legal notices
