# Credit Sentinel — Project Handoff

**Last Updated:** April 7, 2026
**App Name:** Credit Sentinel
**Type:** Full-stack legal operations platform for attorneys, paralegals, and Credit Recovery Agents

---

## What This App Does

Credit Sentinel ingests credit reports (PDF, DOCX, or pasted text), uses OpenAI to extract every tradeline and identify legal violations (FCRA, FDCPA, TILA, UCC, MLA), then generates a sequential 13-step dispute workflow per creditor and produces ready-to-send legal documents as downloadable DOCX files. A secure admin back office handles subscription/client management and audit logging.

**Primary user roles:**
- **Credit Recovery Agent** — a professional who cleans credit accounts as a paid service for clients
- **Attorney / Paralegal** — licensed legal professional using the platform for legal dispute work
- **Personal user** — individual disputing their own credit

---

## Quick Start

```bash
# Install dependencies
pnpm install

# Start API server (port from $PORT env var)
pnpm --filter @workspace/api-server run dev

# Start frontend (Vite, port from $PORT env var)
pnpm --filter @workspace/credit-analysis run dev
```

---

## Environment Variables Required

| Variable | Purpose | Where Set |
|---|---|---|
| `SESSION_SECRET` | Signs admin JWT tokens — **hard-fail if missing** | Replit Secrets |
| `ADMIN_PASSWORD` | Admin back office login — **hard-fail if missing** | Replit Secrets |
| `DATABASE_URL` | PostgreSQL connection string | Auto-set by Replit |
| `OPENAI_API_KEY` | AI credit report analysis | Replit Secrets |
| `PORT` | Dev server port (auto-assigned by Replit per artifact) | Auto-set by Replit |

The API server will not start if `SESSION_SECRET` or `ADMIN_PASSWORD` are absent — this is intentional.

---

## Application URLs

### Public Routes (no sidebar layout)
| Route | Description |
|---|---|
| `/home` | Public landing page — hero, features, how-it-works, stats |
| `/pricing` | Public pricing page — Free $0 / Pro $49.99/mo / Enterprise custom |

### App Routes (authenticated sidebar layout)
| Route | Description |
|---|---|
| `/` | Dashboard — Command Center overview |
| `/upload` | Upload credit report (PDF/DOCX/TXT or paste text) |
| `/accounts` | Account Registry — all extracted tradelines |
| `/accounts/:id` | Account Detail — profile + violations + AI/Manual dispute process |
| `/accounts/:id/report` | Printable PDF report (print-only page, no nav) |
| `/questionnaire/:id` | Fact-finding questionnaire per account |
| `/documents` | Generated legal documents library |

### Admin Routes (JWT auth required)
| Route | Description |
|---|---|
| `/admin/login` | Admin back office login |
| `/admin` | Admin dashboard — MRR, subscriber stats, recent activity |
| `/admin/subscriptions` | Subscription CRUD |
| `/admin/activity` | Full audit log |

---

## Key Features

### Dispute Process Strategy — AI Auto / Manual Toggle
Each account has a 13-step sequential dispute workflow. Steps are classified into three types:

| Type | Badge | Who executes | Example |
|---|---|---|---|
| AI Auto | Blue | App already completed this automatically | Forensic analysis, account registry |
| AI Prepares · You Send/File | Violet | AI generates the document; human mails/files it | FDCPA Demand, CFPB Complaint |
| Notary Required / You Act | Amber | Requires physical human action | Notary visits, IRS remedy |

Toggle between **AI Auto** (default) and **Manual** modes. Selection persists in `localStorage` under key `cs_dispute_mode`.

### Printable PDF Report
- Route: `/accounts/:id/report?sections=cover,summary,profile,violations,steps&mode=personal&clientName=...`
- Two modes: `personal` (user disputing own credit) and `agent` (Credit Recovery Agent preparing for client)
- URL params: `mode`, `clientName`, `caseRef`, `agent`, `sections` (comma-separated)
- Print dialog auto-triggers on load; "Print / Save as PDF" button in fixed header

### Document Generation
AI generates DOCX files for all standard legal document types. Documents are stored in the database and available for download via the Documents tab.

**Supported document types:**
- FDCPA Validation Demand
- FCRA Bureau Dispute
- TILA Rescission Notice
- Arbitration Demand
- CFPB Complaint
- Notice of Dispute
- Qualified Written Request
- Private Promissory Note
- Notice of Dishonor

---

## Design System

| Element | Value |
|---|---|
| Primary Navy | `#1F3864` |
| Accent Red | `#C00000` |
| Slate | `#2E4057` |
| UI Font | Inter |
| Document Font | Arial |
| Footer text | "Without Prejudice — UCC 1-308" |
| SOL reference | Georgia: 6 years — O.C.G.A. § 9-3-24 |
| Emojis | Never — banned from all UI |

---

## Pricing (canonical — sync admin if needed)

| Plan | Price | Description |
|---|---|---|
| Free | $0 | Basic access |
| Pro | $49.99/mo | Solo attorneys, paralegals, Credit Recovery Agents |
| Enterprise | Custom B2B | Law firms, credit repair organizations, volume needs |

**Note:** The admin backend subscription panel may still reference old tiers ($149 / $499). These must be synced to the canonical values above.

---

## Handoff Documents

| File | Contents |
|---|---|
| `GLOBAL_BUILD_PROTOCOLS.md` | **Start here** — active case briefing, full design system, component library, statute reference, build validation checklist |
| `ARCHITECTURE.md` | System diagram, file structure, database schema, module resolution |
| `KNOWN_ISSUES.md` | All documented bugs with root causes and fixes |
| `BUILD_DEBUGGING.md` | All debugging findings that future builds must not repeat |
| `API_REFERENCE.md` | All API endpoints with request/response shapes |
| `SECURITY_AUDIT.md` | Security controls implemented and test results |
