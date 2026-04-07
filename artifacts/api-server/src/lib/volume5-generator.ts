import {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
  AlignmentType, BorderStyle, WidthType, ShadingType,
  LevelFormat, PageBreak, HeadingLevel,
} from "docx";
import { db, accountsTable } from "@workspace/db";
import { eq } from "drizzle-orm";

// ─── COLORS ──────────────────────────────────────────────────────────────────
const NAVY   = "1F3864";
const SLATE  = "2E4057";
const RED    = "C00000";
const WHITE  = "FFFFFF";
const STRIPE = "EEF2F7";
const YELLOW_BG = "FFF3CD";
const RED_BG    = "FFECEC";
const BLUE_BG   = "E8F0FE";
const GREEN_BG  = "E8F5E9";

// ─── HELPERS ─────────────────────────────────────────────────────────────────
function spacer(): Paragraph {
  return new Paragraph({ text: "", spacing: { after: 80 } });
}

function h1(text: string): Paragraph {
  return new Paragraph({
    children: [new TextRun({ text, bold: true, size: 34, color: NAVY, font: "Arial" })],
    spacing: { before: 320, after: 120 },
    border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: NAVY } },
    outlineLevel: 0,
  });
}

function h2(text: string): Paragraph {
  return new Paragraph({
    children: [new TextRun({ text, bold: true, size: 26, color: SLATE, font: "Arial" })],
    spacing: { before: 200, after: 80 },
    outlineLevel: 1,
  });
}

function h3(text: string): Paragraph {
  return new Paragraph({
    children: [new TextRun({ text, bold: true, size: 24, color: RED, font: "Arial" })],
    spacing: { before: 160, after: 60 },
    border: { left: { style: BorderStyle.THICK, size: 12, color: RED } },
    indent: { left: 200 },
    outlineLevel: 2,
  });
}

function body(text: string, opts: { bold?: boolean; italic?: boolean; color?: string } = {}): Paragraph {
  return new Paragraph({
    children: [new TextRun({ text, bold: opts.bold, italic: opts.italic, size: 22, color: opts.color ?? "222222", font: "Arial" })],
    spacing: { after: 80 },
  });
}

function bullet(text: string, opts: { bold?: boolean } = {}): Paragraph {
  return new Paragraph({
    children: [new TextRun({ text, bold: opts.bold, size: 22, color: "222222", font: "Arial" })],
    numbering: { reference: "bullets", level: 0 },
    spacing: { after: 60 },
  });
}

function alertBox(text: string, fill = YELLOW_BG, textColor = "7B0000", borderColor = RED): Table {
  return new Table({
    width: { size: 9360, type: WidthType.DXA },
    rows: [new TableRow({ children: [new TableCell({
      width: { size: 9360, type: WidthType.DXA },
      shading: { type: ShadingType.CLEAR, color: fill, fill },
      borders: { left: { style: BorderStyle.THICK, size: 18, color: borderColor }, top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" }, bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" }, right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" } },
      margins: { top: 120, bottom: 120, left: 200, right: 120 },
      children: [new Paragraph({ children: [new TextRun({ text, bold: true, size: 22, color: textColor, font: "Arial" })] })],
    })] })],
  });
}

function makeTable(headers: string[], rows: string[][], widths: number[]): Table {
  const headerRow = new TableRow({
    tableHeader: true,
    children: headers.map((h, i) => new TableCell({
      width: { size: widths[i], type: WidthType.DXA },
      shading: { type: ShadingType.CLEAR, color: NAVY, fill: NAVY },
      margins: { top: 70, bottom: 70, left: 110, right: 110 },
      children: [new Paragraph({ children: [new TextRun({ text: h, bold: true, size: 19, color: WHITE, font: "Arial" })] })],
    })),
  });
  const dataRows = rows.map((row, ri) => new TableRow({
    children: row.map((cell, ci) => new TableCell({
      width: { size: widths[ci], type: WidthType.DXA },
      shading: { type: ShadingType.CLEAR, color: ri % 2 === 0 ? STRIPE : WHITE, fill: ri % 2 === 0 ? STRIPE : WHITE },
      margins: { top: 70, bottom: 70, left: 110, right: 110 },
      children: [new Paragraph({ children: [new TextRun({ text: cell ?? "", size: 19, font: "Arial", color: "222222" })] })],
    })),
  }));
  return new Table({ width: { size: 9360, type: WidthType.DXA }, rows: [headerRow, ...dataRows] });
}

function priorityColor(p: string): string {
  if (p === "IMMEDIATE") return "FFECEC";
  if (p === "URGENT") return "FFF0E0";
  if (p === "HIGH") return "E8F5E9";
  if (p === "PROTECT") return "E3F2FD";
  return "F5F5F5";
}

function priorityBorder(p: string): string {
  if (p === "IMMEDIATE") return RED;
  if (p === "URGENT") return "E65100";
  if (p === "HIGH") return "2E7D32";
  if (p === "PROTECT") return "1565C0";
  return "777777";
}

// ─── MAIN EXPORT ─────────────────────────────────────────────────────────────
export async function generateVolume5(): Promise<Buffer> {
  // Fetch all accounts
  const allAccounts = await db.select().from(accountsTable).orderBy(accountsTable.id);
  const tuAccounts  = allAccounts.filter(a => a.bureaus === "TU");
  const expAccounts = allAccounts.filter(a => a.bureaus === "EXP");

  const today = "April 7, 2026";

  // ── Deduplicate TU accounts (the DB has some dupes from multiple upload sessions)
  // Keep latest by creditor name
  const seen = new Set<string>();
  const dedupedTU: typeof tuAccounts = [];
  // Sort by id descending (latest first), then dedupe
  for (const a of [...tuAccounts].sort((x,y) => y.id - x.id)) {
    const key = `${a.creditorName}-${a.bureaus}`;
    if (!seen.has(key)) { seen.add(key); dedupedTU.push(a); }
  }
  dedupedTU.sort((a,b) => a.id - b.id);

  // Group by priority for action table
  const priorityOrder = ["IMMEDIATE","URGENT","HIGH","PROTECT","MONITOR"];
  const byPriority = (arr: typeof dedupedTU) =>
    [...arr].sort((a,b) => priorityOrder.indexOf(a.priority ?? "MONITOR") - priorityOrder.indexOf(b.priority ?? "MONITOR"));

  // Cross-reference helper: find matching EXP account
  const findExp = (creditor: string) =>
    expAccounts.find(e => e.creditorName.toLowerCase().includes(creditor.split(" ")[0].toLowerCase()));

  const children: (Paragraph | Table)[] = [];

  // ── COVER PAGE ────────────────────────────────────────────────────────────
  children.push(
    new Paragraph({ children: [new TextRun({ text: "CREDIT SENTINEL", bold: true, size: 52, color: NAVY, font: "Arial" })], alignment: AlignmentType.CENTER, spacing: { after: 120 } }),
    new Paragraph({ children: [new TextRun({ text: "MASTER PARALEGAL RESEARCH SESSION", bold: true, size: 36, color: RED, font: "Arial" })], alignment: AlignmentType.CENTER, spacing: { after: 80 } }),
    spacer(),
    new Paragraph({ children: [new TextRun({ text: "Volume V — Final Three-Bureau Master Plan", bold: true, size: 44, color: NAVY, font: "Arial" })], alignment: AlignmentType.CENTER, spacing: { after: 120 } }),
    new Paragraph({ children: [new TextRun({ text: "TransUnion Analysis + Complete Cross-Bureau Action Strategy", bold: true, size: 28, color: RED, font: "Arial" })], alignment: AlignmentType.CENTER, spacing: { after: 200 } }),
    new Paragraph({ border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: NAVY } }, text: "", spacing: { after: 200 } }),
    new Paragraph({ children: [new TextRun({ text: "CLIENT: LAMONT HOUSER JUNIOR", bold: true, size: 28, color: NAVY, font: "Arial" })], alignment: AlignmentType.CENTER, spacing: { after: 80 } }),
    new Paragraph({ children: [new TextRun({ text: "492 Camelot Pkwy Unit 2, Jonesboro, GA 30236", size: 22, color: "444444", font: "Arial" })], alignment: AlignmentType.CENTER, spacing: { after: 80 } }),
    new Paragraph({ children: [new TextRun({ text: "DOB: 04/26/1961  |  SSN: XXX-XX-3444", size: 22, color: "444444", font: "Arial" })], alignment: AlignmentType.CENTER, spacing: { after: 200 } }),
    new Paragraph({ border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: NAVY } }, text: "", spacing: { after: 200 } }),
    new Paragraph({ children: [new TextRun({ text: `Session Date: ${today}`, size: 22, color: "777777", font: "Arial" })], alignment: AlignmentType.CENTER, spacing: { after: 80 } }),
    new Paragraph({ children: [new TextRun({ text: "Bureaus Covered: TransUnion  |  Experian  |  Equifax (prior volumes)", size: 22, color: "777777", font: "Arial" })], alignment: AlignmentType.CENTER, spacing: { after: 80 } }),
    new Paragraph({ children: [new TextRun({ text: "Report Prepared By: Credit Sentinel  |  Without Prejudice — UCC 1-308", size: 20, italic: true, color: "777777", font: "Arial" })], alignment: AlignmentType.CENTER, spacing: { after: 200 } }),
    spacer(),
    new Paragraph({ children: [new TextRun({ text: "CONFIDENTIAL — ATTORNEY-CLIENT PRIVILEGED — FOR AUTHORIZED USE ONLY", bold: true, size: 18, color: "888888", font: "Arial" })], alignment: AlignmentType.CENTER }),
    new Paragraph({ children: [new PageBreak()] }),
  );

  // ── SECTION I: TRANSUNION ACCOUNT SUMMARY ────────────────────────────────
  children.push(h1("SECTION I: TRANSUNION ACCOUNT SUMMARY"));
  children.push(body(`TransUnion credit report analyzed ${today}. ${dedupedTU.length} unique tradelines identified. Accounts are presented below organized by priority with full legal analysis.`));
  children.push(spacer());

  children.push(makeTable(
    ["Creditor", "Acct #", "Balance", "Type", "Status", "Priority", "SOL", "7-Yr Delete", "FCRA", "FDCPA"],
    byPriority(dedupedTU).map(a => [
      a.creditorName,
      a.accountNumber ?? "Unknown",
      a.balance ? `$${a.balance.toLocaleString()}` : "$0",
      a.debtType ?? "—",
      a.status ?? "—",
      a.priority ?? "—",
      a.solExpiry ?? "—",
      a.sevenYearDelete ?? "—",
      a.fcraViolation ? "YES" : "No",
      a.fdcpaViolation ? "YES" : "No",
    ]),
    [2000, 800, 700, 900, 900, 900, 700, 700, 600, 600],
  ));
  children.push(spacer());

  // Per-account detail cards
  for (const acct of byPriority(dedupedTU)) {
    const fill  = priorityColor(acct.priority ?? "MONITOR");
    const border = priorityBorder(acct.priority ?? "MONITOR");
    children.push(new Table({
      width: { size: 9360, type: WidthType.DXA },
      rows: [
        new TableRow({ children: [
          new TableCell({
            columnSpan: 2,
            shading: { type: ShadingType.CLEAR, color: fill, fill },
            borders: { left: { style: BorderStyle.THICK, size: 18, color: border }, top: { style: BorderStyle.SINGLE, size: 4, color: border }, bottom: { style: BorderStyle.NONE, size: 0, color: WHITE }, right: { style: BorderStyle.NONE, size: 0, color: WHITE } },
            margins: { top: 100, bottom: 60, left: 160, right: 120 },
            width: { size: 9360, type: WidthType.DXA },
            children: [new Paragraph({ children: [
              new TextRun({ text: `${acct.priority ?? "MONITOR"} — ${acct.creditorName}  `, bold: true, size: 22, color: "222222", font: "Arial" }),
              new TextRun({ text: `Acct: ${acct.accountNumber ?? "Unknown"}  |  Balance: $${acct.balance ?? 0}  |  Type: ${acct.debtType ?? "—"}`, size: 20, color: "444444", font: "Arial" }),
            ] })],
          }),
        ]}),
        new TableRow({ children: [
          new TableCell({
            width: { size: 4680, type: WidthType.DXA },
            shading: { type: ShadingType.CLEAR, color: WHITE, fill: WHITE },
            margins: { top: 80, bottom: 80, left: 160, right: 120 },
            children: [
              new Paragraph({ children: [new TextRun({ text: `Status: ${acct.status ?? "—"}  |  SOL: ${acct.solStatus ?? "—"}`, size: 19, font: "Arial", color: "222222" })] }),
              new Paragraph({ children: [new TextRun({ text: `SOL Expiry: ${acct.solExpiry ?? "N/A"}  |  7-Yr Delete: ${acct.sevenYearDelete ?? "N/A"}`, size: 19, font: "Arial", color: "222222" })] }),
              new Paragraph({ children: [new TextRun({ text: `FCRA Violation: ${acct.fcraViolation ? "YES — Dispute Required" : "None identified"}`, size: 19, bold: acct.fcraViolation ?? false, color: acct.fcraViolation ? RED : "222222", font: "Arial" })] }),
              new Paragraph({ children: [new TextRun({ text: `FDCPA Violation: ${acct.fdcpaViolation ? "YES — Validation Demand Required" : "None identified"}`, size: 19, bold: acct.fdcpaViolation ?? false, color: acct.fdcpaViolation ? RED : "222222", font: "Arial" })] }),
            ],
          }),
          new TableCell({
            width: { size: 4680, type: WidthType.DXA },
            shading: { type: ShadingType.CLEAR, color: WHITE, fill: WHITE },
            margins: { top: 80, bottom: 80, left: 120, right: 120 },
            children: [
              new Paragraph({ children: [new TextRun({ text: acct.notes ?? "No additional notes.", size: 19, font: "Arial", color: "444444", italic: true })] }),
            ],
          }),
        ]}),
      ],
    }));
    children.push(spacer());
  }

  children.push(new Paragraph({ children: [new PageBreak()] }));

  // ── SECTION II: THREE-BUREAU CROSS-REFERENCE ─────────────────────────────
  children.push(h1("SECTION II: THREE-BUREAU CROSS-REFERENCE — TU vs EXP vs EFX"));
  children.push(body("The following table cross-references every account against all three bureaus using TransUnion data (this volume) and Experian data (analyzed concurrently). Equifax was covered in Volume IV. Discrepancies between bureaus trigger additional FCRA § 1681e(b) maximum accuracy violation claims."));
  children.push(spacer());

  // Build unified cross-ref table from TU + EXP
  const tuCreditors = dedupedTU.map(a => a.creditorName);
  const expCreditors = expAccounts.map(a => a.creditorName);
  const allCreditors = Array.from(new Set([...tuCreditors, ...expCreditors])).sort();

  const crossRows: string[][] = [];
  for (const cred of allCreditors) {
    const tu  = dedupedTU.find(a => a.creditorName === cred);
    const exp = expAccounts.find(a => a.creditorName.toLowerCase().includes(cred.split(" ")[0].toLowerCase()) || cred.toLowerCase().includes(a.creditorName.split(" ")[0].toLowerCase()));
    const tuBal  = tu  ? `$${tu.balance  ?? 0}` : "Not Reported";
    const expBal = exp ? `$${exp.balance ?? 0}` : "Not Reported";
    const tuStatus  = tu?.status  ?? "—";
    const expStatus = exp?.status ?? "—";
    const discrepancy = (tu && exp && tuBal !== expBal) ? "BALANCE DISCREPANCY" : (tu && !exp) ? "TU ONLY" : (!tu && exp) ? "EXP ONLY" : "Matches";
    crossRows.push([cred, tuBal, expBal, tuStatus, expStatus, discrepancy]);
  }

  children.push(makeTable(
    ["Creditor", "TU Balance", "EXP Balance", "TU Status", "EXP Status", "Discrepancy / Flag"],
    crossRows,
    [2200, 800, 800, 900, 900, 1760],
  ));
  children.push(spacer());

  children.push(alertBox("Any account reporting differently across bureaus is subject to an FCRA § 1681e(b) Maximum Accuracy violation claim. Each discrepancy = potential $1,000 statutory damages + attorney fees per violation.", BLUE_BG, NAVY, NAVY));
  children.push(spacer());

  // Notable discrepancies
  children.push(h2("Notable Discrepancies Identified"));
  children.push(h3("Albert Corporation — 67 Daily Inquiries (Experian)"));
  children.push(body("Albert Corporation appeared on Experian with 67 daily inquiry entries. This pattern has no legitimate permissible purpose under FCRA § 1681b and constitutes a systemic violation. Potential damages: 67 × $1,000 = $67,000. Not confirmed on TransUnion — file a permissible purpose demand to both bureaus immediately."));

  children.push(h3("I.C. System — Experian vs TransUnion Discrepancy"));
  children.push(body("Experian reports I.C. System with balance $147 (original creditor: AT&T U-Verse, opened 06/2025). TransUnion reports I.C. System *18249 with balance $51 (original creditor: T-Mobile, opened 12/2025). These appear to be TWO DIFFERENT accounts — one per bureau. Both require FDCPA validation demands immediately."));

  children.push(h3("Midland Credit Management — Three Active Tradelines"));
  children.push(body("Midland appears as three separate collection accounts across bureaus: (1) *31554 $147 AT&T U-Verse — on both TU and EXP. (2) *32029 $581 Capital One — on both TU and EXP, marked 'disputed by consumer (FCRA)'. (3) Unknown $573 Credit One — on both TU and EXP. SOL on account *31554 is unclear. All three require validation demands."));

  children.push(h3("TitleMax — TransUnion CONFIRMED"));
  children.push(alertBox("CRITICAL: TitleMax *1234 is CONFIRMED on TransUnion with $3,500 balance, status 'Collection'. Volume II process applies immediately. See Section III of this document for the complete TitleMax discharge strategy.", RED_BG, "7B0000", RED));

  children.push(new Paragraph({ children: [new PageBreak()] }));

  // ── SECTION III: TITLEMAX — CONFIRMED TU TRADELINE ───────────────────────
  children.push(h1("SECTION III: TITLEMAX / TMX FINANCE — VOLUME II PROCESS"));
  children.push(alertBox("TitleMax is now CONFIRMED on TransUnion. This is the account referenced throughout Volume II. All Volume II process steps are now actionable. Begin immediately.", RED_BG, "7B0000", RED));
  children.push(spacer());
  children.push(body(`Account: TitleMax *1234  |  Balance: $3,500  |  Bureau: TransUnion  |  Status: Collection`, { bold: true }));
  children.push(body("Missing data on the tradeline: Date of First Delinquency, date opened/closed, last payment date, monthly payment amount, payment history grid, account type/ownership, and whether a third-party collector is currently furnishing this entry."));
  children.push(spacer());

  children.push(h2("MLA Violation — 10 U.S.C. § 987"));
  children.push(body("TitleMax has documented MLA violations: charging rates exceeding the 36% MAPR cap for service members. If Lamont Houser Junior is or was active-duty military during the loan period, the loan is void from inception under MLA. Demand proof of MLA compliance check at origination."));

  children.push(h2("CFPB Enforcement History"));
  children.push(body("TitleMax / TMX Finance has been subject to $24M in CFPB fines and two consent orders for predatory lending practices. This creates significant negotiating leverage and supports an arbitration demand to immediately freeze any repossession activity."));

  children.push(h2("18-Step TitleMax Process — Volume II Summary"));
  const titleMaxSteps = [
    "Pull TitleMax tradeline details from all three bureaus — confirm DOFD, balance, payment history.",
    "Send FDCPA § 1692g Debt Validation Demand to TitleMax within 30 days of first contact.",
    "File CFPB complaint referencing the two TitleMax consent orders and the $24M enforcement action.",
    "Send Qualified Written Request (QWR) to TitleMax demanding full account ledger under RESPA.",
    "Invoke arbitration clause from the original TitleMax contract — file Demand for Arbitration.",
    "Send Arbitration Stay Notice to TitleMax — any adverse action (repossession) while arbitration pending = contempt.",
    "Prepare and send Notice of Dispute & Conditional Acceptance (Schauf method) to TitleMax trustee/CFO.",
    "Draft Private Promissory Note payable to TitleMax trustee — tender via Registered Mail.",
    "Notary Round 1: Engage notary for Notice of Dishonor. 11-day window for TitleMax to respond.",
    "Notary Round 2: Notice of Protest. Another 11-day window. Document TitleMax non-response.",
    "Notary Round 3: Certificate of Non-Response and Dishonor — administrative judgment complete.",
    "File FCRA § 1681i bureau dispute with Certificate of Dishonor attached — demand deletion.",
    "File FCRA § 1681s-2(b) complaint against TitleMax as furnisher — inaccurate reporting after dispute.",
    "Issue IRS 1099-C — administratively cancelled debt / bad debt deduction per IRS Topic 453.",
    "If TitleMax attempts repossession — file emergency TRO with arbitration administrator.",
    "FCRA § 1681e(b) claim — TitleMax missing DOFD and other required fields = maximum accuracy violation.",
    "MLA complaint to CFPB and DOD if military status confirmed — loans void from inception.",
    "Monitor for TitleMax tradeline deletion confirmation from TransUnion — document removal date.",
  ];
  titleMaxSteps.forEach((step, i) => {
    children.push(bullet(`Step ${i + 1}: ${step}`));
  });
  children.push(spacer());

  children.push(new Paragraph({ children: [new PageBreak()] }));

  // ── SECTION IV: NEW ACCOUNTS FOUND ON TRANSUNION ─────────────────────────
  children.push(h1("SECTION IV: NEW ACCOUNTS IDENTIFIED ON TRANSUNION"));
  children.push(body("The following accounts were identified on TransUnion that were not previously documented in Volumes I–IV (Equifax/Experian analysis):"));
  children.push(spacer());

  children.push(h3("PadSplit, Inc — Rental Agreement"));
  children.push(body("PadSplit, Inc (rental agreement tradeline) appears on TransUnion, opened 05/28/2020, closed/paid 10/03/2021. Paid as agreed. No negative reporting. MONITOR — protect this positive account."));

  children.push(h3("The Bank of Missouri / Milestone *6821"));
  children.push(body("Credit card opened 01/10/2025, paid/closed 02/05/2025. Balance $0. Paid as agreed. This is distinct from TBOM/Milestone on Experian which shows as active. Verify whether Experian is still reporting this as open — if so, that is an FCRA § 1681e(b) maximum accuracy violation (reporting a closed account as open)."));

  children.push(h3("Kikoff INC — Power Utility Tradeline"));
  children.push(body("A separate Kikoff utility-type tradeline appears on TransUnion (opened 05/17/2025, balance $0, current). This is in addition to the Kikoff Lending LLC installment loan (paid 05/30/2025). Both are positive accounts. MONITOR — protect these."));

  children.push(h3("Capital One — Duplicate Tradeline on TransUnion"));
  children.push(alertBox("CRITICAL: Two separate Capital One entries appear on TransUnion (accounts #4 and #20 in the database). Both report identical balances ($404) and charge-off status. This is a DUPLICATE TRADELINE violation under FCRA § 1681e(b). One of these entries must be deleted. Include this in the FCRA dispute.", RED_BG, "7B0000", RED));
  children.push(spacer());

  children.push(new Paragraph({ children: [new PageBreak()] }));

  // ── SECTION V: COMPLETE PRIORITY ACTION TABLE ─────────────────────────────
  children.push(h1("SECTION V: COMPLETE THREE-BUREAU PRIORITY ACTION TABLE"));
  children.push(body("Master action table combining all accounts from TransUnion, Experian, and Equifax. Sorted by priority. Execute IMMEDIATE and URGENT actions this week."));
  children.push(spacer());

  const allForTable = byPriority([...dedupedTU, ...expAccounts]);
  children.push(makeTable(
    ["Priority", "Creditor", "Bureau", "Balance", "SOL Status", "7-Yr Delete", "Action Required"],
    allForTable.map(a => [
      a.priority ?? "—",
      a.creditorName,
      a.bureaus ?? "—",
      a.balance ? `$${a.balance}` : "$0",
      a.solStatus ?? "—",
      a.sevenYearDelete ?? "—",
      a.fdcpaViolation ? "FDCPA Validation Demand" :
      a.fcraViolation  ? "FCRA Bureau Dispute" :
      (a.priority === "PROTECT") ? "DO NOT DISTURB — Protect" :
      "Monitor / Admin Process",
    ]),
    [900, 1800, 600, 700, 800, 800, 1760],
  ));
  children.push(spacer());

  children.push(new Paragraph({ children: [new PageBreak()] }));

  // ── SECTION VI: IMMEDIATE ACTIONS THIS WEEK ───────────────────────────────
  children.push(h1("SECTION VI: IMMEDIATE ACTIONS — THIS WEEK"));
  children.push(alertBox("EXECUTE THE FOLLOWING THIS WEEK — These are time-sensitive. SOL on several accounts has already expired. Each week of delay reduces recovery options.", RED_BG, "7B0000", RED));
  children.push(spacer());

  const immediateActions = [
    { creditor: "Midland Credit *32029 ($581) — TU + EXP", action: "SOL EXPIRED Mar 2026. 7-Yr delete Feb 2027. Send FDCPA Validation Demand + FCRA dispute BOTH bureaus NOW. This account deletes in under 12 months.", law: "15 U.S.C. § 1692g + FCRA § 1681i" },
    { creditor: "Midland Credit *31554 ($147) — TU + EXP", action: "AT&T U-Verse original debt. FDCPA Validation Demand NOW. Deletion estimated Oct 2029. Validation likely to result in deletion given age.", law: "15 U.S.C. § 1692g" },
    { creditor: "Mariner Finance *79130100 ($4,703) — TU", action: "SOL EXPIRED Jul 2025. 7-Yr delete Aug 2026 — NEAR TERM. FCRA dispute BOTH bureaus. Balance growing after charge-off is a continuing FCRA violation.", law: "FCRA § 1681i, § 1681s-2(b)" },
    { creditor: "Credit Acceptance Corp *8420 ($5,230) — TU + EXP", action: "SOL EXPIRED Jan 2027 (near). 7-Yr delete Feb 2027–2028. Voluntary surrender — balance growing after surrender = FCRA violation. Dispute NOW.", law: "FCRA § 1681e(b)" },
    { creditor: "TitleMax *1234 ($3,500) — TU", action: "CONFIRMED on TransUnion. Send FDCPA Validation Demand + invoke arbitration to freeze repossession. Volume II process begins immediately.", law: "FDCPA § 1692g + MLA 10 U.S.C. § 987" },
    { creditor: "Albert Corporation — 67 Daily Inquiries — EXP", action: "No permissible purpose for 67 daily inquiry entries. Send Permissible Purpose Demand. Potential FCRA claim: 67 × $1,000 = $67,000.", law: "FCRA § 1681b" },
    { creditor: "Capital One — Duplicate TU Tradeline", action: "Two identical Capital One entries on TransUnion. One is a duplicate and must be deleted. File FCRA dispute targeting the duplicate.", law: "FCRA § 1681e(b)" },
    { creditor: "I.C. System *18249 ($51) — TU", action: "T-Mobile original debt. Collection. FDCPA Validation Demand. Likely to result in deletion given small balance.", law: "15 U.S.C. § 1692g" },
  ];

  for (const item of immediateActions) {
    children.push(new Table({
      width: { size: 9360, type: WidthType.DXA },
      rows: [
        new TableRow({ children: [
          new TableCell({
            columnSpan: 2,
            shading: { type: ShadingType.CLEAR, color: "FFECEC", fill: "FFECEC" },
            borders: { left: { style: BorderStyle.THICK, size: 18, color: RED }, top: { style: BorderStyle.SINGLE, size: 4, color: RED }, bottom: { style: BorderStyle.NONE, size: 0, color: WHITE }, right: { style: BorderStyle.NONE, size: 0, color: WHITE } },
            margins: { top: 80, bottom: 60, left: 160, right: 120 },
            width: { size: 9360, type: WidthType.DXA },
            children: [new Paragraph({ children: [new TextRun({ text: item.creditor, bold: true, size: 22, color: "7B0000", font: "Arial" })] })],
          }),
        ]}),
        new TableRow({ children: [
          new TableCell({
            width: { size: 6500, type: WidthType.DXA },
            shading: { type: ShadingType.CLEAR, color: WHITE, fill: WHITE },
            margins: { top: 80, bottom: 80, left: 160, right: 120 },
            children: [new Paragraph({ children: [new TextRun({ text: item.action, size: 19, font: "Arial", color: "222222" })] })],
          }),
          new TableCell({
            width: { size: 2860, type: WidthType.DXA },
            shading: { type: ShadingType.CLEAR, color: STRIPE, fill: STRIPE },
            margins: { top: 80, bottom: 80, left: 120, right: 120 },
            children: [new Paragraph({ children: [new TextRun({ text: item.law, size: 18, bold: true, font: "Arial", color: NAVY })] })],
          }),
        ]}),
      ],
    }));
    children.push(spacer());
  }

  children.push(new Paragraph({ children: [new PageBreak()] }));

  // ── SECTION VII: PROTECT ACCOUNTS — DO NOT DISTURB ───────────────────────
  children.push(h1("SECTION VII: PROTECT ACCOUNTS — DO NOT DISTURB"));
  children.push(alertBox("The following accounts are current and in good standing. Do NOT file any dispute, validation demand, or contact that could trigger a review of these accounts. They are building positive payment history.", GREEN_BG, "1B5E20", "2E7D32"));
  children.push(spacer());
  children.push(makeTable(
    ["Creditor", "Bureau", "Balance", "Status", "Instruction"],
    [
      ["Chime / Stride Bank", "TU + EXP", "$463", "Current — Pays As Agreed", "DO NOT DISTURB"],
      ["Current / CRB", "TU + EXP", "$0", "Current — Zero Balance", "DO NOT DISTURB"],
      ["Kikoff Inc", "TU + EXP", "$420", "Current — Positive History", "DO NOT DISTURB"],
      ["Kikoff Lending LLC (paid)", "TU", "$0", "Paid / Closed", "PROTECT — positive history"],
      ["PadSplit Inc (paid)", "TU", "$0", "Paid / Closed", "PROTECT — positive history"],
    ],
    [2000, 1000, 700, 2000, 1760],
  ));
  children.push(spacer());

  children.push(new Paragraph({ children: [new PageBreak()] }));

  // ── SECTION VIII: MASTER TIMELINE ────────────────────────────────────────
  children.push(h1("SECTION VIII: MASTER TIMELINE — ALL THREE BUREAUS"));
  children.push(body("Complete deletion and action timeline for all negative accounts. Dates shown are estimated based on DOFD and standard 7-year FCRA reporting window."));
  children.push(spacer());
  children.push(makeTable(
    ["Delete Date", "Creditor", "Bureau", "Balance", "Action"],
    [
      ["Aug 2026",  "Mariner Finance",         "TU + EXP",  "$4,703",  "FCRA dispute now — SOL expired Jul 2025"],
      ["Feb 2027",  "Midland Credit *32029",   "TU + EXP",  "$581",    "FDCPA validation + FCRA dispute now"],
      ["Feb 2028",  "Credit Acceptance Corp",  "TU",        "$5,230",  "FCRA dispute — VS balance growing"],
      ["Mar 2027",  "Credit Acceptance Corp",  "EXP",       "$5,230",  "FCRA dispute — VS balance growing"],
      ["Oct 2029",  "Midland Credit *31554",   "TU + EXP",  "$147",    "FDCPA validation now"],
      ["May 2029",  "Midland Credit *573",     "TU + EXP",  "$573",    "FDCPA validation now"],
      ["Aug 2032",  "I.C. System *18249",      "TU",        "$51",     "FDCPA validation now"],
      ["Sep 2032",  "I.C. System $147",        "EXP",       "$147",    "FDCPA validation now"],
      ["Jan 2032",  "Capital One",             "TU + EXP",  "$404",    "FCRA dispute — duplicate on TU"],
      ["Sep 2032",  "WebBank/Avant",           "TU + EXP",  "$500",    "Arbitration + FDCPA now"],
      ["Jun 2032",  "Credit One Bank",         "EXP",       "$652",    "Arbitration clause — admin process"],
      ["Unknown",   "TitleMax",                "TU",        "$3,500",  "Volume II — 18-step process NOW"],
      ["N/A",       "Albert Corp inquiries",   "EXP",       "$0",      "Permissible purpose demand NOW"],
    ],
    [900, 2200, 900, 800, 2560],
  ));
  children.push(spacer());

  children.push(new Paragraph({ children: [new PageBreak()] }));

  // ── SECTION IX: NEXT PHASE — ARBITRATION NAVIGATION ──────────────────────
  children.push(h1("SECTION IX: NEXT PHASE — ARBITRATION NAVIGATION"));
  children.push(body("With Volume V complete, the next phase of this engagement is ARBITRATION NAVIGATION using USC codes. Attorney has USC code context to provide. The following accounts have confirmed or likely arbitration clauses:"));
  children.push(spacer());
  children.push(makeTable(
    ["Creditor", "Bureau", "Arbitration Clause", "Recommended Action"],
    [
      ["Capital One *9232",    "TU + EXP", "Confirmed", "File Demand for Arbitration — freeze collections"],
      ["Credit One *1860",     "EXP",      "Confirmed", "File Demand for Arbitration — freeze collections"],
      ["WebBank/Avant *4485",  "TU + EXP", "Likely",    "Check original agreement — invoke if present"],
      ["TitleMax *1234",       "TU",       "Likely",    "Check title loan agreement — invoke to freeze repo"],
      ["Midland Credit",       "TU + EXP", "Via OC",    "Check original creditor agreement (Capital One, Credit One)"],
    ],
    [2000, 900, 1200, 3360],
  ));
  children.push(spacer());
  children.push(body("Provide the USC arbitration codes to the lead attorney for the next session to build the Arbitration Demand templates for each eligible account."));
  children.push(spacer());

  // ── FOOTER ────────────────────────────────────────────────────────────────
  children.push(new Paragraph({
    border: { top: { style: BorderStyle.DOUBLE, size: 6, color: NAVY } },
    spacing: { before: 400 },
    children: [new TextRun({ text: "CONFIDENTIAL — Prepared for Lead Attorney — Lamont Houser Junior Credit Recovery — Without Prejudice — UCC 1-308", size: 17, italic: true, color: "888888", font: "Arial" })],
    alignment: AlignmentType.CENTER,
  }));
  children.push(new Paragraph({
    children: [new TextRun({ text: `Credit Sentinel  |  Session: ${today}  |  Volume V of V`, size: 17, italic: true, color: "888888", font: "Arial" })],
    alignment: AlignmentType.CENTER,
  }));
  children.push(new Paragraph({
    children: [new TextRun({ text: "Sources: FCRA 15 U.S.C. § 1681 et seq. | FDCPA 15 U.S.C. § 1692 et seq. | TILA 15 U.S.C. § 1635/1638 | UCC Art. 3 & 9 | MLA 10 U.S.C. § 987 | FAA 9 U.S.C. § 1 | O.C.G.A. § 9-3-24 | HJR-192/PL 73-10 | IRS Topic 453 | Tom Schauf CPA Banking Report", size: 16, italic: true, color: "999999", font: "Arial" })],
    alignment: AlignmentType.CENTER,
    spacing: { before: 80 },
  }));

  // ── BUILD DOCUMENT ────────────────────────────────────────────────────────
  const doc = new Document({
    numbering: {
      config: [
        { reference: "bullets", levels: [{ level: 0, format: LevelFormat.BULLET, text: "\u2022", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] },
        { reference: "numbers", levels: [{ level: 0, format: LevelFormat.DECIMAL, text: "%1.", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] },
      ],
    },
    sections: [{
      properties: {
        page: {
          size: { width: 12240, height: 15840 },
          margin: { top: 1440, bottom: 1440, left: 1440, right: 1440 },
        },
      },
      children,
    }],
  });

  const buffer = await Packer.toBuffer(doc);
  return buffer;
}
