# Credit Sentinel — Master Project Memory

**Last Updated:** April 7, 2026
**App:** Credit Sentinel — Full-stack legal operations platform
**Users:** Attorneys, Paralegals, Credit Recovery Agents
**Auth:** Clerk (provisioned — CLERK_SECRET_KEY, CLERK_PUBLISHABLE_KEY, VITE_CLERK_PUBLISHABLE_KEY set)
- `/home` and `/pricing` are public; all app routes require Clerk sign-in
- Sign-in: Google OAuth + email; sign-out button in sidebar footer with user name/email
- Admin routes use separate JWT auth (independent of Clerk)
**Agent Profile:** `/settings` page — stores senderName, firmName, barNumber, address, city, state, zip, phone, email in `agent_profiles` DB table. Documents route fetches profile on every generation and injects real values into AI prompt — no more [SENDER NAME] placeholders in generated docs.

---

## ACTIVE CASE CONTEXT — Lamont Houser Junior

| Field | Value |
|---|---|
| Full Legal Name | LAMONT HOUSER JUNIOR |
| Address | 492 Camelot Pkwy Unit 2, Jonesboro, GA 30236 |
| DOB | 04/26/1961 |
| SSN (partial) | XXX-XX-3444 |
| State | Georgia — SOL for written contracts: 6 years (O.C.G.A. § 9-3-24) |
| Role | Lead Attorney / Credit Recovery Agent — PRO-PROCESS stance |

### Documents Built (Volumes I–IV)
| Volume | File | Contents |
|---|---|---|
| Volume I | Master_Paralegal_Brief_Vol1.docx | Discharge process, UCC, admin process, Notary COD, Schauf CPA banking report, free resources |
| Volume II | TitleMax_Discharge_Process_Vol2.docx | TitleMax/TMX Finance specific — CFPB violations, arbitration, promissory note to trustee |
| Volume III | Universal_Discharge_Process_Vol3.docx | Universal process — all debt types, 19-step plan, templates |
| Volume IV | Lamont_CrossBureau_MasterPlan_Vol4.docx | Equifax + Experian cross-bureau analysis, 8 discrepancies, master action table |
| Volume V | Lamont_TransUnion_FinalPlan_Vol5.docx | **PENDING** — TransUnion not yet uploaded. Next priority. |

### Personal Action Plan — Account Summary

| Account | Bureau(s) | Balance | SOL | Priority | Status |
|---|---|---|---|---|---|
| Midland Credit *1358 | EFX+EXP | $581 | EXPIRED Mar 2026 | IMMEDIATE | FDCPA validation — SEND THIS WEEK |
| Midland Credit *4408 | EFX+EXP | $573 | Active to Jun 2028 | IMMEDIATE | FDCPA validation — SEND THIS WEEK |
| Diversified Adj *4216 | EFX+EXP | $51 | Active | IMMEDIATE | T-Mobile debt. FDCPA validation. Likely delete. |
| I.C. System Inc | EXP ONLY | $147 | Active | IMMEDIATE | Unknown creditor. Experian only. FDCPA validation NOW. |
| Albert Corporation | EXP ONLY | N/A | N/A | HIGH | 67 daily inquiries. Permissible purpose demand. Potential $67K FCRA claim. |
| Mariner Finance *3717 | EFX+EXP | $4,703 | EXPIRED Sept 2025 | URGENT | Balance growing after charge-off. FCRA dispute BOTH bureaus. |
| Credit Acceptance *6306 | EFX+EXP | $5,211+ | EXPIRED Mar 2026 | URGENT | Balance growing after voluntary surrender. FCRA dispute BOTH bureaus. |
| Capital One *9232 | EFX+EXP | $404 | Active to 2031 | HIGH | Charge-off. Arbitration clause. Admin process. |
| Credit One *1860 | EFX+EXP | $652 | Active to 2031 | HIGH | Charge-off. Arbitration clause. Admin process. |
| Avant/WebBank *4485 | EFX+EXP | $500 | Active to 2031 | HIGH | 90+ days late. Invoke arbitration NOW. |
| TitleMax/TMX Finance | TU EXPECTED | Unknown | Active | HIGH | Confirmed via Experian inquiries. Volume II applies. |
| Chime/Stride *5722 | EFX+EXP | $463 | N/A | PROTECT | Current. DO NOT DISTURB. |
| Current *96D7 | EFX+EXP | $0 | N/A | PROTECT | Current. Zero balance. DO NOT DISTURB. |
| Kikoff *LQKV | EFX+EXP | $420 | N/A | PROTECT | Current. Good ratio. DO NOT DISTURB. |

### Next Steps
1. Upload TransUnion credit report → produce Volume V (Final Three-Bureau Master Plan)
2. Cross-reference every TransUnion account against Equifax and Experian
3. Locate TitleMax tradeline on TransUnion — apply Volume II discharge process
4. After TransUnion: ARBITRATION NAVIGATION using USC codes (attorney has USC context to provide)

---

## Architecture

### Monorepo Structure (pnpm workspaces)
```
/workspace
├── artifacts/
│   ├── api-server/           @workspace/api-server — Express.js API (ESM, esbuild → dist/)
│   └── credit-analysis/      @workspace/credit-analysis — React + Vite frontend
├── lib/
│   ├── db/                   Drizzle ORM schema + PostgreSQL
│   ├── api-zod/              Shared Zod schemas
│   └── api-client-react/     Orval-generated React Query hooks
└── handoff/                  Project documentation (README, ARCHITECTURE, BUILD_DEBUGGING, etc.)
```

### Tech Stack
- **Frontend:** React + Vite, shadcn/ui, TanStack Query, wouter routing, Tailwind CSS
- **Backend:** Express.js v5, TypeScript ESM, Drizzle ORM, pino logging
- **Database:** PostgreSQL (Replit managed — DATABASE_URL)
- **AI:** OpenAI GPT-4o (OPENAI_API_KEY)
- **Documents:** `docx` npm package — DOCX generation with strict rules (see below)

### Database Tables (7)
| Table | Purpose |
|---|---|
| accounts | Credit tradelines extracted from reports |
| violations | Per-account legal violations (FCRA/FDCPA/TILA/UCC/MLA) |
| process_steps | 13-step sequential dispute workflow per account |
| questionnaire_answers | Account-specific fact-finding answers |
| documents | Generated legal documents (metadata + content) |
| subscriptions | Admin client subscription management |
| usage_logs | Admin audit trail |

### Environment Variables (required)
| Var | Purpose | Behavior if missing |
|---|---|---|
| SESSION_SECRET | Admin JWT signing | Hard-fail at startup |
| ADMIN_PASSWORD | Admin login | Hard-fail at startup |
| DATABASE_URL | PostgreSQL | Auto-set by Replit |
| OPENAI_API_KEY | AI analysis | Silent fail on upload |
| PORT | Dev server port | Auto-set by Replit per artifact |

---

## Application Routes

### Public (no auth, no sidebar)
| Route | Page |
|---|---|
| /home | Public landing page |
| /pricing | Pricing — Free $0 / Pro $49.99/mo / Enterprise custom |

### App (sidebar layout)
| Route | Page |
|---|---|
| / | Dashboard — Command Center |
| /upload | Upload credit report (PDF/DOCX/TXT — max 20MB) |
| /accounts | Account Registry — all tradelines |
| /accounts/:id | Account Detail — AI/Manual dispute process |
| /accounts/:id/report | Printable PDF report (print-only, no sidebar) |
| /questionnaire/:id | Fact-finding questionnaire |
| /documents | Generated documents library |

### Admin (JWT cookie required)
| Route | Page |
|---|---|
| /admin/login | Admin login (rate limited: 5/15min) |
| /admin | Admin dashboard — MRR, subscribers |
| /admin/subscriptions | Subscription CRUD |
| /admin/activity | Full audit log |

---

## DESIGN SYSTEM — Global Build Protocols

### Colors
| Name | Hex | Usage |
|---|---|---|
| Navy Primary | #1F3864 | H1, table headers, sidebar, primary buttons, borders |
| Slate Secondary | #2E4057 | H2, secondary elements |
| Accent Red | #C00000 | H3, alerts, violations, IMMEDIATE badges, step numbers |
| Light Blue Info | #E8F0FE | Info box backgrounds |
| Light Yellow Alert | #FFF3CD | Warning alert backgrounds |
| Light Red Critical | #FFECEC | Critical alert backgrounds, Priority 1 cards |
| Light Green Success | #E8F5E9 | Success/positive alert backgrounds |
| Light Purple | #F3E5F5 | Priority 4 (low) cards |
| Row Stripe | #EEF2F7 | Alternating table row backgrounds |
| Body Text | #222222 | Standard body text |
| Subtle Text | #444444 | Secondary body text |
| Muted Text | #777777 | Footer, confidentiality notices |
| Light Border | #CCCCCC | Standard table cell borders |

### Typography
| Element | Font | Size | Style | Color |
|---|---|---|---|---|
| Cover Title | Arial | 22pt (44 half-pt) | Bold | #1F3864 |
| Cover Subtitle | Arial | 18pt (36 half-pt) | Bold | #C00000 |
| H1 Section | Arial | 17pt (34 half-pt) | Bold | #1F3864 |
| H2 Subsection | Arial | 13pt (26 half-pt) | Bold | #2E4057 |
| H3 Sub-subsection | Arial | 12pt (24 half-pt) | Bold | #C00000 |
| Body Text | Arial | 11pt (22 half-pt) | Regular | #222222 |
| Table Header | Arial | 10pt (19-20 half-pt) | Bold White | White on #1F3864 |
| Table Cell | Arial | 10pt (19-20 half-pt) | Regular | #222222 |
| Footer | Arial | 9pt (17-18 half-pt) | Italic | #777777 |
| Code/Notice | Arial or Courier New | 10pt | Regular | #222222 |

### UI Font (web app only)
- Inter for all UI components
- Arial for all generated documents (DOCX output)

---

## DOCX GENERATION — CRITICAL RULES (NEVER VIOLATE)

These rules are locked in from hard failures during this build:

### Page Setup — Always Explicit
```
Paper size:   width: 12240, height: 15840  (US Letter in DXA — docx defaults to A4, WRONG)
Margins:      top: 1440, right: 1440, bottom: 1440, left: 1440  (1 inch all sides)
Content width: 9360 DXA  (12240 − 1440 − 1440 = 9360)
All table column widths must sum to 9360 DXA or less.
```

### Forbidden Patterns — These Cause Silent Crashes or Corrupt Files
| NEVER DO THIS | DO THIS INSTEAD | Reason |
|---|---|---|
| ShadingType.SOLID | ShadingType.CLEAR + fill color | Causes black backgrounds / crash |
| WidthType.PERCENTAGE | WidthType.DXA with explicit points | Corrupts DOCX file |
| `\n` inside TextRun | Create separate Paragraph elements | TextRun doesn't parse newlines |
| Unicode bullet chars in TextRun | LevelFormat.BULLET with numbering config | Corrupted bullets |
| Standalone PageBreak | new Paragraph({ children: [new PageBreak()] }) | Must be inside Paragraph |

### Required Imports (DOCX)
```javascript
const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
        HeadingLevel, AlignmentType, BorderStyle, WidthType, ShadingType,
        LevelFormat, PageBreak } = require('docx');
```

### Required Numbering Config (if using bullet() or numbered())
```javascript
numbering: { config: [
  { reference: 'bullets', levels: [{ level: 0, format: LevelFormat.BULLET, text: '\u2022',
      alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] },
  { reference: 'numbers', levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.',
      alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] }
]}
```

### Build Validation Checklist (before presenting any document)
- [ ] Page size set to `{ width: 12240, height: 15840 }`
- [ ] Margins set to `{ top: 1440, right: 1440, bottom: 1440, left: 1440 }`
- [ ] All tables use `WidthType.DXA` — never PERCENTAGE
- [ ] Column widths sum correctly (max 9360)
- [ ] Cell margins added: `{ top: 70-80, bottom: 70-80, left: 100-120, right: 100-120 }`
- [ ] `ShadingType.CLEAR` used everywhere — never SOLID
- [ ] Bullets use numbering config — never raw unicode in TextRun
- [ ] No `\n` inside any TextRun
- [ ] PageBreaks wrapped in Paragraph
- [ ] Cover page included on every document
- [ ] Footer confidentiality notice on every document
- [ ] Source citation on every document

---

## DOCUMENT COMPONENT LIBRARY

### Core Layout Functions
| Function | Output | Purpose |
|---|---|---|
| h1(text) | Paragraph | Section header. Navy #1F3864. Bold 17pt. Bottom border. outlineLevel 0. |
| h2(text) | Paragraph | Subsection. Slate #2E4057. Bold 13pt. outlineLevel 1. |
| h3(text, color='C00000') | Paragraph | Sub-section. Left thick border. Default red. Bold 12pt. outlineLevel 2. |
| body(text, {bold,italic,color}) | Paragraph | Standard body. Arial 11pt. |
| bullet(text, {bold,color}) | Paragraph | Bullet list item. Uses 'bullets' numbering reference. |
| spacer(n=1) | Paragraph | Empty spacing paragraph. |
| code(text) | Paragraph | Courier New 10pt. For notice text or code. |

### Box Components
| Function | Output | Purpose |
|---|---|---|
| alertBox(text, fill, textColor, borderColor) | Table | Full-width colored alert box with thick left border. Default: yellow FFF3CD, dark red text, red border. |
| infoBox(text, fill, color) | Table | Info callout box. Default: blue E8F0FE, navy text/border. |
| makeTable(headers, rows, widths) | Table | Standard data table. Navy header row. Alternating EEF2F7/FFFFFF rows. |

### Specialized Cards
| Function | Purpose |
|---|---|
| priorityCard(priority, creditor, acctNo, balance, type, strategy, violations, action, deadline) | Color-coded two-row priority card. Colors: IMMEDIATE=red, URGENT=orange, HIGH=green, MONITOR=purple. |
| discrepancyCard(account, issue, equifax, experian, action, law) | Two-row red card for cross-bureau discrepancies. |
| stepBox(num, title, content) | Step card with red numbered box left, content right. |
| noticeBlock(lines) | Double-bordered notice/letter template box. lines = array of [text, opts] tuples. |

---

## SUBJECT MATTER FRAMEWORK — THE DISCHARGE PROCESS

### The 11-Phase Administrative Process
| Phase | Steps | Authority |
|---|---|---|
| 1 — Foundation | Pull credit reports. Forensic analysis. Build account registry. File UCC-1. | FCRA § 1681j, UCC Article 9 |
| 2 — FDCPA | Send Debt Validation Demands to all collectors within 30 days. | 15 U.S.C. § 1692g |
| 3 — QWR | Send Qualified Written Request to mortgage/secured loan servicers. | RESPA 12 U.S.C. § 2605 |
| 4 — Notice | Notice of Dispute & Conditional Acceptance (Schauf Method). Demand GAAP disclosure. | UCC 2-609 |
| 5 — Instrument | Tender Private Promissory Note to creditor trustee/CFO via Registered Mail. | UCC 3-104, 3-311, 3-603, HJR-192 |
| 6 — Arbitration | Invoke arbitration clause. File Demand. Stay adverse action. | 9 U.S.C. § 1 (FAA) |
| 7 — Notary Round 1 | Notice of Dishonor. 11-day window. | UCC 3-505, FRE 802 |
| 8 — Notary Round 2 | Notice of Protest. 11-day window. | UCC 3-505 |
| 9 — Notary Round 3 | Certificate of Non-Response and Dishonor. Administrative judgment complete. | UCC 3-505 |
| 10 — FCRA | File bureau disputes with Certificate of Dishonor. Demand deletion. | FCRA § 1681i, § 1681s-2(b) |
| 11 — IRS | Issue 1099-C. Bad debt deduction. IRS Topic 453. | IRS Topic 453, IRB 2016-48 |

### Schauf CPA Banking Report — Core Theory
- When you sign a promissory note, the bank records it as a bank asset under GAAP
- The bank creates a new liability (your checking account) — this is your money coming back to you
- Per Federal Reserve Bank of Chicago "Modern Money Mechanics" p.6: the bank deposited your note and created new money
- Per GAAP Matching Principle: two loans were exchanged — you loaned them your note, they loaned you the proceeds
- Returning an equivalent instrument (Promissory Note / Bill of Exchange) is the commercial accounting remedy

### Key Statutes Quick Reference
| Statute | What It Does |
|---|---|
| UCC 3-104 | Defines negotiable instrument — requirements for valid promissory note |
| UCC 3-302 | Holder in Due Course — only holder can enforce. Demand proof. |
| UCC 3-311 | Accord and Satisfaction — accepted instrument = claim discharged |
| UCC 3-505 | Evidence of Dishonor — Notary protest. Admissible public record. FRE 802 exempt. |
| UCC 3-603 | Tender of Payment — proper tender in good faith discharges obligation |
| UCC 1-308 | Without Prejudice — reservation of rights. Sign ALL documents with this. |
| UCC 2-609 | Adequate Assurance — demand within 30 days or agreement is off |
| 15 U.S.C. § 1692g (FDCPA) | 30-day debt validation demand. Cease collection until validated. |
| 15 U.S.C. § 1681i (FCRA) | Bureau must investigate disputes within 30 days |
| 15 U.S.C. § 1681s-2(b) (FCRA) | Furnisher must investigate and correct upon notice of dispute |
| 15 U.S.C. § 1635 (TILA) | Right of rescission up to 3 years for material TILA violations |
| 12 U.S.C. § 2605 (RESPA) | QWR — servicer must respond within 30-45 days |
| 9 U.S.C. § 1 (FAA) | Federal Arbitration Act — compels arbitration, stays adverse action |
| HJR-192 / PL 73-10 | Cannot demand specific currency. Negotiable instruments are lawful tender. |
| O.C.G.A. § 9-3-24 | Georgia: 6-year SOL for written contracts — starts from date of first default |
| 10 U.S.C. § 987 (MLA) | 36% MAPR cap for military. TitleMax violated this. Loans void from inception. |
| IRS Topic 453 | Administratively cancelled debt = bad debt deduction / 1099-C |
| FRE 802 | Notary public records are admissible public records (hearsay exception) |

---

## KEY BUILD RULES (LOCKED IN — NEVER VIOLATE)

| Rule | Value |
|---|---|
| DOCX shading | ShadingType.CLEAR only — never SOLID |
| DOCX widths | WidthType.DXA only — never PERCENTAGE |
| Page size | US Letter always: `{ width: 12240, height: 15840 }` |
| CORS | Explicit allowlist always — never `origin: true` |
| Secrets | SESSION_SECRET + ADMIN_PASSWORD hard-fail on startup |
| PDF extraction | Chained createRequire → pdfjs-dist → pathToFileURL (never pdf-parse v2) |
| mammoth | `createRequire(import.meta.url)("mammoth")` — never `import()` |
| Upload timeout | 5-minute AbortController on frontend fetch |
| Footer | "Without Prejudice — UCC 1-308" on every document and report |
| Emojis | Banned from all UI and documents |
| UI font | Inter (web) / Arial (documents) |
| Role name | "Credit Recovery Agent" — not "credit repair agent" |
| Pricing | Free $0 / Pro $49.99/mo / Enterprise custom |
| Step classification | Front-end only via getStepMeta() — no DB column |
| AI mode storage | localStorage key: cs_dispute_mode — "ai" or "manual" |
| Pricing sync note | Admin backend may still show old $149/$499 — must update to canonical values |

---

## PENDING FEATURES (NOT YET BUILT)

1. **Volume V** — TransUnion upload + three-bureau cross-reference → awaiting PDF upload
2. **Async upload flow** — POST returns jobId, frontend polls status — eliminates proxy timeout
3. **QR code eBook integration** — QR codes linking eBook sections to app at `/guide/:slug` public pages
4. **Arbitration navigation module** — USC code context to be provided by attorney
5. **Admin pricing sync** — Update $149/$499 to $49.99/custom in admin backend
6. **OpenAI key startup validation** — Hard-fail if OPENAI_API_KEY is missing
7. **Upload rate limiting** — 5 uploads/hour per IP to prevent AI cost abuse
