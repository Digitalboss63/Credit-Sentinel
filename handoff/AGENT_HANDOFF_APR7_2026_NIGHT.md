# Credit Sentinel — Agent Handoff Document
**Last Updated: April 7, 2026 (Night Session)**
**Hand this to the next AI agent exactly as-is. Do not summarize.**

---

## 1. WHAT THIS PROJECT IS

**App name:** Credit Sentinel
**Purpose:** A full-stack legal operations platform for licensed attorneys, paralegals, and Credit Recovery Agents. Ingests credit reports via AI, identifies per-creditor legal violations (FCRA, FDCPA, TILA, UCC, MLA), generates 13-step dispute workflows, produces ready-to-send legal documents in Word (.docx) and PDF.

**Active client:** LAMONT HOUSER JUNIOR · 492 Camelot Pkwy Unit 2, Jonesboro, GA 30236 · DOB 04/26/1961 · SSN last 4: 3444

**Monorepo layout:**
- `artifacts/credit-analysis/` — React + Vite frontend (Clerk auth)
- `artifacts/api-server/` — Express + Drizzle ORM backend (PostgreSQL)
- `handoff/` — This file and GLOBAL_BUILD_PROTOCOLS.md (master legal reference)

---

## 2. WHAT IS FULLY BUILT AND WORKING

### Authentication
- Clerk OAuth — dev keys active
- `/home` and `/pricing` are public
- All app routes (`/dashboard`, `/accounts`, `/documents`, `/settings`, etc.) require Clerk login

### Settings Page (`/settings`)
- Route: `GET/PUT /api/settings/profile` → `agent_profiles` table
- Firm name and bar number are labeled `(optional)` — non-attorneys can leave blank
- Card title: "Identity & Credentials"
- Agent profile values auto-inject into every generated document (no more `[SENDER NAME]` placeholders)

### Database — Clean State
- 32 accounts total: EFX: 1, EXP: 14, TU: 17
- Duplicate TU accounts removed (old IDs 4–16, 18–19 deleted)
- TitleMax split correctly: ID 1 = EFX, ID 2 = EXP, ID 3 = TU

### Accounts Page (`/accounts`)
- Bureau filter tabs: All / Experian / TransUnion / Equifax / Cross-Bureau View
- Bureau badge column on every row (EXP=blue, TU=purple, EFX=red)
- Status column (Charged Off, Collection, Delinquent, Current, Closed)
- Rows sorted by priority: IMMEDIATE → URGENT → HIGH → PROTECT → MONITOR
- Red left border on IMMEDIATE rows, amber on URGENT, blue on PROTECT
- Reporting Agency Dispute Targets panel at top — EXP, TU, EFX with mailing addresses and dispute contacts
- Cross-Bureau View tab — side-by-side comparison with discrepancy flags (balance mismatch = red row, bureau missing = amber row)
- Data broker amber placeholder panel (LexisNexis, Acxiom, CoreLogic, Innovis, ChexSystems) — **DO NOT BUILD — WAITING for user prompt and context**

### Documents Page (`/documents`)
- Red document cards for each generated document
- "Download Word" and "Download PDF" buttons on every card and in the view dialog
- API routes: `GET /api/documents/:id/download/docx` and `/pdf`

### Document Export Engine (`artifacts/api-server/src/lib/document-exporter.ts`)
- **DOCX:** US Letter (12240×15840), Arial, 1440 margins, ShadingType.CLEAR, WidthType.DXA — all protocol-compliant
- **PDF:** pdfkit, US Letter, Helvetica
- **MAILING RECORD block — COMPLETE and STYLED:**
  - Both Word and PDF now render a bordered fill-in box at the top of every document
  - Header band: light blue `#E8F0FE`, text "MAILING RECORD — [ ] Certified Mail  [ ] Registered Mail  [ ] First Class Mail"
  - Navy outer border `#1F3864`
  - Three hand-write rows: Tracking No. / Receipt No. / Date Mailed (underline fields, ghost placeholder text)
  - `stripMailingBlock()` removes the AI's raw text version so the block never appears twice
  - **This is DONE. Do not redo it.**

### Build Configuration
- `artifacts/api-server/build.mjs` — `pdfkit` and `fontkit` are in the esbuild `external` list — this is mandatory, do not remove them
- CORS: explicit allowlist only — NEVER use `origin: true`

### AI Document Generation
- System prompt in `artifacts/api-server/src/lib/document-generator.ts` instructs GPT to include a `---MAILING RECORD---` block in generated content — the exporter strips and replaces it with the styled version

---

## 2b. DETENTION RESPONSE MODULE (COMPLETE — April 8, 2026)

### Module Location
- Sidebar: "Detention Response" (Shield icon) → `/detention`
- All routes: `/detention`, `/detention/new`, `/detention/:id`
- QR deep links: `/detention/generate?doc=DETENTION_NOTICE` etc. (book integration — route in place)

### Database Tables (pushed to production DB)
- `detention_cases` — full case record with all intake fields + `pattern_flag` + `days_held` auto-calc
- `detention_documents` — generated documents per case
- `detention_mail_logs` — mail tracking per letter
- `detention_timeline` — auto-created event log per case

### API Routes (`/api/detention/...`)
- `GET/POST /detention/cases` — list / create
- `GET/PUT/DELETE /detention/cases/:id` — single case
- `GET /detention/cases/:id/documents` — list documents
- `POST /detention/cases/:id/documents/generate` — AI letter generation (OpenAI)
- `GET /detention/documents/:id/download/pdf` — PDF download
- `GET/POST /detention/cases/:id/mail-logs` — log letters as sent
- `PATCH /detention/mail-logs/:id/status` — update response status
- `GET /detention/cases/:id/timeline` — case timeline
- `GET /detention/cases/:id/next-step` — intelligent next action
- `GET /detention/cases/:id/evidence-packet?type=` — PDF evidence packet

### Document Templates (13 total — all AI-generated, plain language)
Inside path: `detention_notice`, `case_info_request`, `habeas_simple`, `detention_followup`
Outside path: `family_case_info_request`, `family_detention_notice`, `family_records_request_jail`, `family_records_request_court`, `family_state_complaint`, `family_federal_complaint`
Post-release: `records_request_jail`, `records_request_court`, `discrepancy_report`

### Key Features Built
- 3-step intake wizard (inside/outside path selector → detainee info → sender info)
- Pattern flag auto-detection (held 30+ days, no case number = pattern_flag = true)
- Next Action engine — always tells user what to do next based on case state
- Mail tracking with status updates (sent / delivered / no response / responded)
- Auto timeline for every action (booking, doc generated, letter sent, response received)
- Evidence Packet PDF (detention / complaint / full) — cover + timeline + mail log + exhibit list
- All letters auto-fill from case data, include Mailing Record block for certified mail
- "Log as Sent" button on every generated document

### File Locations
- `artifacts/api-server/src/routes/detention.ts` — all API routes
- `artifacts/api-server/src/lib/detention-document-generator.ts` — OpenAI doc generator
- `artifacts/credit-analysis/src/pages/detention/index.tsx` — case list
- `artifacts/credit-analysis/src/pages/detention/new.tsx` — intake wizard
- `artifacts/credit-analysis/src/pages/detention/[id].tsx` — case detail (docs/mail/timeline)
- `lib/db/src/schema/detentionCases.ts` etc. — 4 new schema files

---

## 3. WHAT IS PENDING — NEXT PHASES

### A. QWR Draft vs Final — NOT YET IMPLEMENTED
- User direction: Qualified Written Requests (QWRs) should export as **Word if draft**, **PDF if final**
- Current behavior: both formats always available on every document
- Needs: logic to detect document type, show only the appropriate format button, or add a Draft/Final toggle to the document record

### B. Arbitration Navigation — NEXT DECLARED PHASE
- User said: "next phase is arbitration navigation using USC codes"
- Attorney will provide the specific USC code context before this is built
- Accounts with arbitration clauses: Capital One *9232, Credit One *1860, WebBank/Avant *4485, TitleMax, Midland Credit (via original creditor agreements)
- **WAIT for attorney to provide USC codes before building**

### C. Data Broker Module — BLOCKED — DO NOT BUILD
- User asked about LexisNexis, Acxiom, CoreLogic, Innovis, ChexSystems
- Legal basis: FCRA § 1681b permissible purpose challenge
- Amber placeholder panel exists on Accounts page
- **DO NOT BUILD until user provides explicit prompt and context**

### D. D&B Business Credit Module — BLOCKED
- DB schema exists, no routes or frontend built
- **DO NOT BUILD until user gives go-ahead**

### E. Pending App Features (lower priority)
- Async upload flow improvements
- Admin pricing sync ($149 → $49.99 display)
- Upload rate limiting

---

## 4. CRITICAL PROTOCOLS — NEVER VIOLATE

### DOCX Rules (locked — do not change)
| Rule | Value |
|---|---|
| Paper size | `{ width: 12240, height: 15840 }` — US Letter always |
| Margins | `{ top: 1440, right: 1440, bottom: 1440, left: 1440 }` |
| Table width unit | `WidthType.DXA` only — NEVER WidthType.PERCENTAGE |
| Table shading | `ShadingType.CLEAR` only — NEVER ShadingType.SOLID (causes black backgrounds) |
| Bullets | `LevelFormat.BULLET` via numbering config — NEVER unicode chars in TextRun |
| Line breaks | Separate `Paragraph` elements — NEVER `\n` inside TextRun |
| Page breaks | `new Paragraph({ children: [new PageBreak()] })` — never standalone |
| Font | Arial for all documents |

### CORS
- NEVER `origin: true` — explicit allowlist only in CORS config

### pdfkit / fontkit
- Both must stay in `externals` in `artifacts/api-server/build.mjs`
- esbuild cannot bundle these CJS packages — removing them breaks the PDF export

### Design System
| Token | Value |
|---|---|
| Navy primary | `#1F3864` |
| Red accent | `#C00000` |
| UI font | Inter |
| Document font | Arial |
| No emojis | Ever |

### Auth
- Clerk dev keys
- Never use Replit Auth — Clerk only

---

## 5. KEY FILES — KNOW THESE BEFORE TOUCHING ANYTHING

| File | What It Does |
|---|---|
| `artifacts/api-server/src/lib/document-exporter.ts` | Word + PDF export engine. Mailing block is here. |
| `artifacts/api-server/src/lib/document-generator.ts` | OpenAI system prompt for AI document generation |
| `artifacts/api-server/src/routes/documents.ts` | Download routes `/docx` and `/pdf` |
| `artifacts/api-server/build.mjs` | esbuild config — pdfkit + fontkit externals |
| `artifacts/credit-analysis/src/pages/accounts/index.tsx` | Accounts page — bureau tabs, cross-bureau view |
| `artifacts/credit-analysis/src/pages/documents/index.tsx` | Documents page — Word/PDF download buttons |
| `artifacts/credit-analysis/src/pages/settings.tsx` | Agent profile settings |
| `handoff/GLOBAL_BUILD_PROTOCOLS.md` | Master legal reference — volumes, statutes, component library |

---

## 6. MASTER LEGAL REFERENCE

The full statute reference, DOCX component library, volume architecture, case briefing, and session change logs are all in:

**`handoff/GLOBAL_BUILD_PROTOCOLS.md`**

Read that document for:
- All 11 phases of the Administrative Process
- Every UCC, FCRA, FDCPA, TILA, RESPA, MLA statute reference
- The reusable DOCX component functions (h1, h2, h3, body, bullet, alertBox, noticeBlock, priorityCard, etc.)
- Volume I–V contents and naming conventions
- Full client account priority table (IMMEDIATE, URGENT, HIGH, PROTECT, MONITOR)

---

## 7. WHAT THE NEXT AGENT SHOULD ASK THE USER FIRST

Before touching any code, confirm:
1. Is this an Arbitration Navigation build session? (Attorney said they'd provide USC codes next)
2. Is this about the Data Broker module? (WAIT for user prompt — do not assume)
3. Is this about the QWR draft/final document type logic?
4. Something else entirely?

Do not assume the previous scratchpad tasks are the priority. Ask the user what they want to do next.

---

*Credit Sentinel — Agent Handoff — April 7, 2026 — Night Session*
*Generated by main agent at end of certified mail block implementation session*
