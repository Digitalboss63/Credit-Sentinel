# Credit Sentinel — Project Handoff

**Date:** April 7, 2026  
**App Name:** Credit Sentinel  
**Type:** Full-stack legal operations platform for licensed attorneys / paralegals

---

## What This App Does

Credit Sentinel ingests credit reports (PDF, DOCX, or pasted text), uses OpenAI to extract every tradeline and identify legal violations (FCRA, FDCPA, TILA, UCC, MLA), then generates a 12-phase dispute workflow per creditor and produces ready-to-send legal documents. A secure admin back office handles client/subscription management and audit logging.

---

## Quick Start

```bash
# Install dependencies
pnpm install

# Start API server (port 8080)
pnpm --filter @workspace/api-server run dev

# Start frontend (Vite, auto-port)
pnpm --filter @workspace/credit-analysis run dev
```

---

## Environment Variables Required

| Variable | Purpose | Where Set |
|---|---|---|
| `SESSION_SECRET` | Signs admin JWT tokens | Replit Secrets |
| `ADMIN_PASSWORD` | Admin back office login | Replit Secrets |
| `DATABASE_URL` | PostgreSQL connection string | Auto-set by Replit |
| `OPENAI_API_KEY` | AI credit report analysis | Replit Secrets |

The API server **hard-fails at startup** if `SESSION_SECRET` or `ADMIN_PASSWORD` are missing.

---

## Application URLs

| Route | Description |
|---|---|
| `/` | Dashboard — Command Center |
| `/upload` | Upload credit report (PDF/DOCX/TXT or paste text) |
| `/accounts` | Account Registry — all extracted tradelines |
| `/accounts/:id` | Account Detail — violations + 12-phase process steps |
| `/questionnaire/:id` | Fact-finding questionnaire per account |
| `/documents` | Generated legal documents |
| `/admin/login` | Admin back office login |
| `/admin` | Admin dashboard (MRR, subscribers, activity) |
| `/admin/subscriptions` | Subscription CRUD |
| `/admin/activity` | Full audit log |

---

## Architecture

See `ARCHITECTURE.md` for full system diagram.

---

## Known Issues

See `KNOWN_ISSUES.md` for all documented bugs, root causes, and fixes applied.

---

## API Reference

See `API_REFERENCE.md` for all endpoints.
