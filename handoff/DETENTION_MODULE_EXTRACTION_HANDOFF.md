# Detention Response Module — Extraction Handoff
**Date: April 8, 2026**
**Task: Extract the Detention Response module from Credit Sentinel and deploy it as a standalone app at its own URL.**

---

## 1. WHAT YOU ARE DOING

The Detention Response module currently lives inside Credit Sentinel (a Clerk-authenticated attorney tool). The user wants it moved to its own standalone app — separate URL, separate codebase, accessible to non-attorneys and families.

This is NOT a redesign. The logic, templates, and data model are already built and working. You are extracting and re-scaffolding, not inventing.

---

## 2. WHAT THE MODULE IS

**App name to use:** (Ask the user — not yet defined. Suggested: "Detention Response" or "Justice Response")

**Purpose:** Helps people in jail, their families, and support people generate ready-to-mail legal letters instantly. Plain language. Low literacy. No attorney required.

**Key features:**
- 3-step intake wizard (Inside Path for detainees / Outside Path for family)
- 13 AI-generated letter types (plain language, auto-filled, ready to print)
- Mail tracking (log as sent, track status, USPS tracking number)
- Case timeline (auto-generated with every action)
- Next Action engine (always tells user what to do next)
- Pattern flag (detects prolonged detention with no trial date)
- Evidence Packet PDF generator (cover + timeline + mail log + exhibit list)

---

## 3. CODE TO EXTRACT — EXACT FILE LIST

### From `artifacts/api-server/` (backend)

| File | Purpose |
|---|---|
| `src/routes/detention.ts` | All API routes for the module |
| `src/lib/detention-document-generator.ts` | OpenAI letter generation (13 templates) |

### From `lib/db/src/schema/` (database schema)

| File | Table Name |
|---|---|
| `detentionCases.ts` | `detention_cases` |
| `detentionDocuments.ts` | `detention_documents` |
| `detentionMailLogs.ts` | `detention_mail_logs` |
| `detentionTimeline.ts` | `detention_timeline` |

### From `artifacts/credit-analysis/src/pages/detention/` (frontend)

| File | Page |
|---|---|
| `index.tsx` | Case list / module home |
| `new.tsx` | 3-step intake wizard |
| `[id].tsx` | Case detail (documents, mail log, timeline, next step) |

---

## 4. WHAT THE NEW APP NEEDS

### Stack (keep the same pattern as Credit Sentinel)
- **Frontend:** React + Vite + Tailwind + shadcn/ui + wouter + @tanstack/react-query
- **Backend:** Express + Drizzle ORM + PostgreSQL
- **AI:** OpenAI (gpt-4o) — import from `@workspace/integrations-openai-ai-server` if staying in monorepo, or use `openai` SDK directly if fully standalone
- **Auth:** NONE or minimal — this app is for non-attorneys, families, and people in jail. No Clerk. Consider public access or a simple email/PIN flow.
- **PDF export:** pdfkit (keep in esbuild `external` list — same as Credit Sentinel)

### Authentication decision — CONFIRM WITH USER
- Option A: No auth at all — fully public, anyone can use it (simplest for the use case)
- Option B: Simple email + verification link (no password)
- Option C: Clerk (same as Credit Sentinel) — probably overkill for this audience

### Design System (already established — use these)
| Token | Value |
|---|---|
| Navy primary | `#1F3864` |
| Red accent | `#C00000` |
| UI font | Inter |
| No emojis | Ever |
| Buttons | Large, simple, plain text labels |
| Language | 6th-grade reading level, no jargon |

---

## 5. DATABASE TABLES — COPY THESE EXACTLY

All four tables need to be recreated in the new app's database. The schemas are in `lib/db/src/schema/` — copy them verbatim. Run `drizzle-kit push` after setup.

**Critical: do not change `id: serial("id").primaryKey()`** — keep serial IDs as-is.

---

## 6. API ROUTES — FULL LIST

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/detention/cases` | List all cases |
| POST | `/api/detention/cases` | Create case (auto-calcs daysHeld, patternFlag) |
| GET | `/api/detention/cases/:id` | Get single case |
| PUT | `/api/detention/cases/:id` | Update case |
| DELETE | `/api/detention/cases/:id` | Delete case |
| GET | `/api/detention/cases/:id/documents` | List documents for case |
| POST | `/api/detention/cases/:id/documents/generate` | Generate AI letter (body: `{ docType }`) |
| GET | `/api/detention/documents/:id/download/pdf` | Download letter as PDF |
| GET | `/api/detention/cases/:id/mail-logs` | List mail logs |
| POST | `/api/detention/cases/:id/mail-logs` | Log a letter as sent |
| PATCH | `/api/detention/mail-logs/:id/status` | Update status (no response, responded, etc.) |
| GET | `/api/detention/cases/:id/timeline` | Get case timeline |
| GET | `/api/detention/cases/:id/next-step` | Get recommended next actions |
| GET | `/api/detention/cases/:id/evidence-packet` | Download evidence packet PDF (`?type=detention\|complaint\|full`) |

---

## 7. DOCUMENT TYPES — ALL 13

The `docType` field is used when calling the generate endpoint. These must match exactly.

**Inside (person in jail):**
- `detention_notice` — Notice I Am Being Held
- `case_info_request` — Request for Case Information
- `habeas_simple` — Simple Habeas Request
- `detention_followup` — Follow-Up Notice

**Outside (family / support):**
- `family_case_info_request` — Family Request for Case Info
- `family_detention_notice` — Family Notice of Continued Detention
- `family_records_request_jail` — Jail Records Request
- `family_records_request_court` — Court Records Request
- `family_state_complaint` — State Complaint Letter
- `family_federal_complaint` — Federal Complaint Letter

**Post-release:**
- `records_request_jail` — Post-Release Jail Records
- `records_request_court` — Post-Release Court Records
- `discrepancy_report` — Detention Discrepancy Report

---

## 8. QR DEEP LINK ROUTES (BOOK INTEGRATION)

The companion book uses QR codes that send readers directly into specific document flows. The new app must support these URL patterns:

| QR Route | Behavior |
|---|---|
| `/detention` | Module home / case list |
| `/detention/inside` | Start Inside Path intake |
| `/detention/outside` | Start Outside Path intake |
| `/detention/generate?doc=DETENTION_NOTICE` | Start case + go directly to that doc type |
| `/detention/generate?doc=CASE_REQUEST` | Same for case info request |
| `/detention/generate?doc=HABEAS_SIMPLE` | Same for habeas |
| `/detention/generate?doc=DETENTION_FOLLOWUP` | Same for follow-up |
| `/detention/generate?doc=FAMILY_CASE_REQUEST` | Same for family case info |
| `/detention/generate?doc=FAMILY_DETENTION_NOTICE` | Same for family notice |
| `/detention/generate?doc=FAMILY_RECORDS_JAIL` | Same for jail records |
| `/detention/generate?doc=FAMILY_RECORDS_COURT` | Same for court records |
| `/detention/generate?doc=FAMILY_STATE_COMPLAINT` | Same for state complaint |
| `/detention/generate?doc=FAMILY_FEDERAL_COMPLAINT` | Same for federal complaint |
| `/detention/packet` | Evidence packet page |
| `/detention/next-step` | Next action page |

**QR route behavior:** When a QR code lands on `/detention/generate?doc=DETENTION_NOTICE`, the app should:
1. Check if a case already exists in local storage / session
2. If yes — go directly to document generation for that type
3. If no — start the intake wizard, then auto-generate that document type after completion

---

## 9. ENVIRONMENT VARIABLES NEEDED

```
DATABASE_URL=             # PostgreSQL connection string
OPENAI_API_KEY=           # For AI letter generation
PORT=                     # Server port (reads from env)
SESSION_SECRET=           # If using any session-based auth
```

---

## 10. PDFKIT ESBUILD FIX — CRITICAL

When building with esbuild, `pdfkit` and `fontkit` **must** be in the `external` list in `build.mjs`. If they are not, the build will fail or produce a broken bundle.

```javascript
external: [
  "*.node",
  "pdfkit",
  "pdfkit/*",
  "fontkit",
  "fontkit/*",
  // ... other externals
]
```

---

## 11. PATTERN FLAG LOGIC

When creating or updating a case, the server auto-calculates:
```
daysHeld = days since bookingDate (if provided)
patternFlag = daysHeld > 30 AND caseNumber is empty
```

If `patternFlag = true`:
- Show a red alert banner on the case detail page
- Next Step engine recommends habeas, state complaint, federal complaint
- Evidence packet includes a "Pattern Detected" note in the cover

---

## 12. NEXT ACTION ENGINE LOGIC

The `/next-step` endpoint looks at the case state and returns up to 3 recommended actions. Rules:

- If released: recommend post-release records requests + discrepancy report
- If detained: check what letters have been sent, recommend what's missing
- If pattern_flag = true: escalate to habeas + complaints
- If no-responses exist: recommend follow-up letter
- If 3+ documents generated: recommend evidence packet

UI: Always show "Next Step" panel at the top of the case detail page.

---

## 13. QUESTIONS TO ASK THE USER BEFORE BUILDING

1. **App name?** ("Detention Response", "Justice Response", something else)
2. **Auth?** No auth (public) / Email only / Clerk
3. **Domain/URL?** Where will this be deployed?
4. **Should cases persist across devices?** (Yes = account system needed; No = session/local storage OK)
5. **Branding?** Same navy/red as Credit Sentinel or different?
6. **Does the book already exist or is it still being written?** (Affects urgency of QR routes)

---

## 14. WHAT IS ALREADY WORKING IN CREDIT SENTINEL (FOR REFERENCE)

You can test the current implementation by:
1. Opening Credit Sentinel (this Replit project)
2. Signing in with Clerk
3. Clicking "Detention Response" in the left sidebar
4. Opening a new case → generate any letter → download PDF → log as sent

The full flow is functional. You are copying it, not rebuilding it.

---

*Detention Response Module — Extraction Handoff — April 8, 2026*
*Prepared at end of module build session in Credit Sentinel monorepo*
