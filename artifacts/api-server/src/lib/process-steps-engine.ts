export interface ProcessStepTemplate {
  phaseNumber: number;
  phaseName: string;
  stepNumber: number;
  title: string;
  description: string;
  legalAuthority: string;
  deadline: string | null;
}

interface AccountContext {
  debtType: string;
  secured: boolean;
  currentHolder: string;
  arbitrationClause: boolean;
  solStatus: string;
  tilaViolation: boolean;
  fcraViolation: boolean;
  fdcpaViolation: boolean;
  priority: string;
}

export function generateProcessSteps(account: AccountContext): ProcessStepTemplate[] {
  const steps: ProcessStepTemplate[] = [];
  const isDebtBuyer = account.currentHolder.toLowerCase().includes("debt buyer") ||
    account.currentHolder.toLowerCase().includes("collection") ||
    account.currentHolder.toLowerCase().includes("midland") ||
    account.currentHolder.toLowerCase().includes("diversified");

  // Phase 1: Intelligence & Forensic Analysis
  steps.push({
    phaseNumber: 1,
    phaseName: "Intelligence & Forensic Analysis",
    stepNumber: 1,
    title: "Pull Complete Credit Reports — All Three Bureaus",
    description: "Obtain full credit reports from Equifax, Experian, and TransUnion via AnnualCreditReport.com. List every account: creditor name, account number, balance, date opened, date of last activity, date first delinquent, current status. This is your battlefield map.",
    legalAuthority: "FCRA § 1681j — Free annual report entitlement",
    deadline: "Immediately",
  });

  steps.push({
    phaseNumber: 1,
    phaseName: "Intelligence & Forensic Analysis",
    stepNumber: 2,
    title: "Forensic Account Analysis",
    description: `Analyze this account for: (1) WHO is the current holder — ${account.currentHolder}? (2) Does the account have a signed original agreement? (3) Is there an arbitration clause? (4) For ${account.debtType}: check TILA disclosures, APR accuracy, undisclosed fees. (5) Statute of limitations: ${account.solStatus === "Expired" ? "SOL IS EXPIRED — powerful leverage" : "SOL is Active — document first default date"}. (6) Cross-reference across all three bureaus for discrepancies.`,
    legalAuthority: "FCRA § 1681e(b) — Maximum possible accuracy requirement",
    deadline: "Days 1-10",
  });

  steps.push({
    phaseNumber: 1,
    phaseName: "Intelligence & Forensic Analysis",
    stepNumber: 3,
    title: "Build Master Account Registry",
    description: "Create complete record: Creditor Name | Account No. | Original Amount | Current Claimed Balance | Debt Type | Secured/Unsecured | Current Holder | Arbitration Clause Y/N | SOL Status | TILA Violations | Priority. Prioritize: (1) Accounts with imminent adverse action; (2) Debt buyers/collectors (weakest opponents); (3) TILA violation accounts; (4) SOL-expired accounts.",
    legalAuthority: "Commercial Law Maxim #7 — A matter must be expressed to be resolved",
    deadline: "Days 1-10",
  });

  // Phase 2: FDCPA (if third-party collector)
  if (isDebtBuyer || account.fdcpaViolation) {
    steps.push({
      phaseNumber: 2,
      phaseName: "FDCPA Validation Demand",
      stepNumber: 4,
      title: "Send Debt Validation Demand — FDCPA § 1692g",
      description: "Send written Debt Validation Demand via USPS Certified Mail AND Registered Mail within 30 days of first contact (or immediately if more than 30 days have passed). Demand: (1) Original creditor name and address; (2) Original signed account agreement; (3) Complete payment history; (4) Proof of ownership/assignment chain; (5) State licensing information. Once sent, collector MUST cease all collection activity until validated.",
      legalAuthority: "15 U.S.C. § 1692g — Debt Validation; § 1692c — Cease communication right",
      deadline: "Within 30 days of first contact — URGENT",
    });
  }

  // Phase 3: Qualified Written Request (for secured debts)
  if (account.secured) {
    steps.push({
      phaseNumber: 3,
      phaseName: "Qualified Written Request",
      stepNumber: isDebtBuyer ? 5 : 4,
      title: "Send Qualified Written Request (QWR)",
      description: "Send formal Qualified Written Request via USPS Certified Mail requesting: (1) All payments received and fees assessed; (2) Identity of true owner of the account; (3) Original signed promissory note/agreement; (4) All assignments and transfers; (5) Confirmation of who holds the original certificate/title. Servicer has 5 business days to acknowledge, 30-45 days to resolve.",
      legalAuthority: "RESPA 12 U.S.C. § 2605 (mortgage); UCC 9-210 (secured personal property)",
      deadline: "Within 10 days of analysis",
    });
  }

  // Phase 4: CFPB Complaint
  steps.push({
    phaseNumber: 4,
    phaseName: "Administrative Record Building",
    stepNumber: steps.length + 1,
    title: "File CFPB Complaint — Build Official Administrative Record",
    description: "File a formal complaint at ConsumerFinance.gov/complaint. Describe all violations in detail. The CFPB forwards to the company and requires a response within 15 days. This creates an official federal administrative record that strengthens ALL subsequent actions. Reference any applicable CFPB consent orders or enforcement actions against this creditor.",
    legalAuthority: "12 U.S.C. § 5531 (CFPA) — Prohibits unfair, deceptive, abusive acts (UDAAP)",
    deadline: "Within 15 days",
  });

  // Phase 5: Notice of Dispute
  steps.push({
    phaseNumber: 5,
    phaseName: "Notice of Dispute & Conditional Acceptance",
    stepNumber: steps.length + 1,
    title: "Send Notice of Dispute & Conditional Acceptance (Schauf Method)",
    description: "Send formal Notice of Dispute and Conditional Acceptance via USPS Registered Mail. The notice: (1) Disputes the claimed debt amount and accounting; (2) Demands full GAAP disclosure of bookkeeping entries; (3) Demands proof of consideration (what they actually loaned per GAAP); (4) Conditionally accepts their claim IF they can prove proper consideration per Federal Reserve publications; (5) Sets 10-day response deadline. Unrebutted = Tacit Acquiescence = administrative agreement.",
    legalAuthority: "UCC 2-609 — Adequate Assurance of Due Performance; Commercial Law Maxim #5",
    deadline: "10 days for response",
  });

  // Phase 6: Arbitration (if clause exists)
  if (account.arbitrationClause) {
    steps.push({
      phaseNumber: 6,
      phaseName: "Arbitration Entry Strategy",
      stepNumber: steps.length + 1,
      title: "File Demand for Arbitration — Stay Adverse Action",
      description: "File formal Demand for Arbitration with AAA (American Arbitration Association) or JAMS. Once filed: (1) All collection activity and adverse action (including repossession for secured debts) is STAYED pending arbitration; (2) Creditor cannot proceed with any adverse action without breaching the arbitration agreement; (3) File Notice of Arbitration with creditor via Registered Mail; (4) Cite Federal Arbitration Act preemption. This is your EMERGENCY BRAKE against immediate harm.",
      legalAuthority: "9 U.S.C. § 1 (Federal Arbitration Act) — Compels arbitration, stays proceedings",
      deadline: "IMMEDIATELY if adverse action is imminent",
    });
  }

  // Phase 7: Promissory Note (if applicable)
  steps.push({
    phaseNumber: 7,
    phaseName: "Private Promissory Note Tender",
    stepNumber: steps.length + 1,
    title: "Tender Private Promissory Note to Creditor Trustee/CFO",
    description: "Draft and execute Private Promissory Note as negotiable instrument under UCC 3-104. The note: (1) Is tendered as full accord and satisfaction under UCC 3-311 and 3-603; (2) States the exact balance claimed; (3) Is payable to the order of the creditor; (4) Bears wet ink signature with red thumb seal; (5) Is notarized; (6) Contains 'Without Prejudice — UCC 1-308' and 'Without Recourse — UCC 3-414(e)'; (7) Is sent via USPS Registered Mail to the creditor's CFO/Trustee. Non-acceptance triggers dishonor process.",
    legalAuthority: "UCC 3-104, 3-311, 3-603 — Negotiable instrument, accord and satisfaction, tender of payment; HJR-192 / PL 73-10",
    deadline: "After CFPB complaint and Notice of Dispute",
  });

  // Phase 8: Notary COD Process
  steps.push({
    phaseNumber: 8,
    phaseName: "Notary Certificate of Dishonor — Round 1",
    stepNumber: steps.length + 1,
    title: "Engage Notary — Notice of Dishonor (Round 1)",
    description: "Present the signed promissory note and all correspondence to a Notary Public. The notary: (1) Certifies your instrument; (2) Presents it to the creditor on your behalf; (3) Documents dishonor or non-response; (4) Issues Certificate of Non-Payment (Round 1). Allow 11 days for response. The notary's record is a PUBLIC RECORD admissible in any proceeding under FRE 802 — no hearsay objection possible.",
    legalAuthority: "UCC 3-505 — Evidence of Dishonor; FRE 802 — Hearsay exception for public records",
    deadline: "11 days after presentation",
  });

  steps.push({
    phaseNumber: 9,
    phaseName: "Notary Certificate of Dishonor — Round 2",
    stepNumber: steps.length + 1,
    title: "Notary Round 2 — Notice of Protest",
    description: "If no proper response after Round 1: Notary sends Second Notice (Notice of Protest). Documents continued dishonor. Allow another 11 days. Each round builds the administrative record. The creditor's continued silence is tacit acquiescence to all your claims and demands.",
    legalAuthority: "UCC 3-505 — Evidence of Dishonor; Commercial Law Maxim #6 — Unrebutted affidavit becomes judgment",
    deadline: "11 days after Round 1",
  });

  steps.push({
    phaseNumber: 10,
    phaseName: "Notary Certificate of Dishonor — Round 3",
    stepNumber: steps.length + 1,
    title: "Notary Round 3 — Certificate of Non-Response and Dishonor",
    description: "If no response after Round 2: Notary issues final Certificate of Non-Response and Dishonor. This is your ADMINISTRATIVE JUDGMENT. The commercial administrative process is now complete. You have: (1) A notarized public record of dishonor; (2) Unrebutted affidavits of truth; (3) An administrative judgment by tacit acquiescence. Proceed to FCRA bureau disputes.",
    legalAuthority: "UCC 3-505 — Certificate of Dishonor; FRE 802 — Admissible public record",
    deadline: "11 days after Round 2",
  });

  // Phase 11: FCRA Bureau Disputes
  if (account.fcraViolation) {
    steps.push({
      phaseNumber: 11,
      phaseName: "FCRA Bureau Disputes",
      stepNumber: steps.length + 1,
      title: "File FCRA Bureau Disputes — Demand Deletion",
      description: "Send certified dispute letters to all reporting bureaus: Equifax, Experian, TransUnion (whichever report this account). Attach: (1) Certificate of Dishonor from Notary; (2) CFPB complaint confirmation; (3) Demand for deletion under § 1681i. Bureaus have 30 days to investigate. If they cannot verify with the original creditor (who is now in dishonor), they MUST delete. Also send direct dispute to the creditor/furnisher under § 1681s-2(b).",
      legalAuthority: "15 U.S.C. § 1681i — Bureau investigation requirement; § 1681s-2(b) — Furnisher duties",
      deadline: "Bureaus have 30 days to investigate",
    });
  }

  // Phase 12: IRS Remedy
  steps.push({
    phaseNumber: 12,
    phaseName: "IRS Administrative Remedy",
    stepNumber: steps.length + 1,
    title: "Issue 1099-C and Bad Debt Deduction — IRS Topic 453",
    description: "Upon completion of administrative process: (1) If the debt was administratively discharged, it may be reported as a bad debt under IRS Topic 453; (2) The creditor who accepted the promissory note may be obligated to issue a 1099-C for cancelled debt; (3) Seek tax counsel on treatment of any cancelled debt income under IRB 2016-48; (4) File IRS Form 4681 if applicable for insolvency exception.",
    legalAuthority: "IRS Topic 453; IRB 2016-48 T.D. 9793 — Creditors cannot issue 1099-C merely for non-payment",
    deadline: "After administrative process complete",
  });

  return steps;
}
