import { openai } from "@workspace/integrations-openai-ai-server";

export type DocumentType =
  | "FDCPA Validation Demand"
  | "FCRA Bureau Dispute"
  | "TILA Rescission Notice"
  | "Arbitration Demand"
  | "CFPB Complaint"
  | "Notice of Dispute"
  | "Qualified Written Request"
  | "Private Promissory Note"
  | "Notice of Dishonor";

interface AccountInfo {
  creditorName: string;
  accountNumber: string;
  balance: number | null;
  debtType: string;
  currentHolder: string;
  solStatus: string;
  tilaViolation: boolean;
  fcraViolation: boolean;
  fdcpaViolation: boolean;
  arbitrationClause: boolean;
  bureaus: string;
  notes: string | null;
}

interface QuestionnaireAnswers {
  [questionId: string]: string;
}

export interface AgentProfileInfo {
  senderName: string;
  firmName: string;
  barNumber: string;
  address: string;
  city: string;
  state: string;
  zip: string;
  phone: string;
  email: string;
}

export async function generateLegalDocument(
  documentType: DocumentType,
  account: AccountInfo,
  answers: QuestionnaireAnswers,
  additionalContext: string | null,
  profile?: AgentProfileInfo | null
): Promise<string> {
  const today = new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });

  const hasProfile = profile && profile.senderName;
  const senderName = hasProfile ? profile.senderName : "[SENDER NAME]";
  const firmName = hasProfile && profile.firmName ? profile.firmName : "";
  const barNumber = hasProfile && profile.barNumber ? `Bar No. ${profile.barNumber}` : "";
  const senderAddress = hasProfile ? profile.address : "[ADDRESS]";
  const senderCityStateZip = hasProfile ? `${profile.city}, ${profile.state} ${profile.zip}`.trim() : "[CITY, STATE ZIP]";
  const senderPhone = hasProfile ? profile.phone : "[PHONE]";
  const senderEmail = hasProfile ? profile.email : "[EMAIL]";

  const senderBlock = [
    senderName,
    firmName,
    barNumber,
    senderAddress,
    senderCityStateZip,
    senderPhone,
    senderEmail,
  ].filter(Boolean).join("\n");

  const systemPrompt = `You are a master paralegal specializing in credit law, UCC, FCRA, FDCPA, TILA, and debt discharge processes. You draft precise, legally-grounded dispute and protest documents under attorney supervision.

DOCUMENT STANDARDS (Global Build Protocols):
- All documents must be formatted as professional legal correspondence

MANDATORY FIRST BLOCK — MAILING RECORD (place this FIRST, before the date or sender, at the very top of every document — never omit it):

---MAILING RECORD---
Sent Via:       [ ] Certified Mail   [ ] Registered Mail   [ ] First Class Mail
Tracking No.:   _________________________________________________________________
Receipt No.:    _________________________________________________________________
Date Mailed:    _________________________________________________________________
---END MAILING RECORD---

After the mailing record block, continue with:
- Date
- Sender block EXACTLY as provided below — do NOT add placeholders for sender info
- Proper recipient block (use [RECIPIENT ADDRESS] only if recipient address is unknown)
- RE: line with account number and claim type
- Use "WITHOUT PREJUDICE — UCC 1-308" notation near signature
- Close with proper signature block using the sender name provided
- Include all relevant legal citations
- Use formal, authoritative legal language
- Include all required legal notices and rights disclosures
- Format: use clear paragraph breaks, numbered lists where appropriate

SENDER INFORMATION (use exactly as written — no brackets, no placeholders):
${senderBlock}

The attorney reviewing these documents is a licensed attorney. These are attorney work product documents.`;

  const documentPrompts: Record<DocumentType, string> = {
    "FDCPA Validation Demand": `Draft a formal FDCPA Debt Validation Demand letter pursuant to 15 U.S.C. § 1692g.

Account: ${account.creditorName} | Account #${account.accountNumber} | Balance Claimed: $${account.balance || "Unknown"}
Current Holder: ${account.currentHolder}
Debt Type: ${account.debtType}

The letter must:
1. Demand validation of the debt within 30 days
2. Demand the name and address of the original creditor
3. Demand a copy of the original signed agreement
4. Demand a complete payment history with all fees itemized
5. Demand proof of legal ownership/assignment chain from original creditor to current holder
6. Demand state licensing information for the collection entity
7. Invoke the right to cease communication under § 1692c until validation is provided
8. Cite § 1692g, § 1692e (false representations), § 1692f (unfair practices)
9. State that any reporting to credit bureaus before validation is complete is a § 1692e violation
10. Note SOL status: ${account.solStatus}

Questionnaire answers: ${JSON.stringify(answers)}
Additional context: ${additionalContext || "None"}`,

    "FCRA Bureau Dispute": `Draft a formal FCRA dispute letter to the credit reporting bureaus (${account.bureaus}) pursuant to 15 U.S.C. § 1681i.

Account: ${account.creditorName} | Account #${account.accountNumber} | Reported Balance: $${account.balance || "Unknown"}

The letter must:
1. Formally dispute the accuracy of this account under § 1681i
2. Demand investigation and correction within 30 days
3. List specific inaccuracies: ${account.fcraViolation ? "Reported balance increasing after charge-off; inaccurate account status; disputed information" : "Account information is disputed as inaccurate or unverifiable"}
4. Demand deletion if the information cannot be verified
5. Cite § 1681e(b) — maximum possible accuracy requirement
6. Cite § 1681s-2(b) — furnisher duties upon notice of dispute
7. Note that continued inaccurate reporting after dispute is a willful or negligent violation ($100-$1,000 per violation statutory damages + attorney fees under § 1681n/§ 1681o)
8. Request all documents relied upon in verification
9. SOL Status: ${account.solStatus} — if SOL expired, note this is time-barred debt

Questionnaire answers: ${JSON.stringify(answers)}
Additional context: ${additionalContext || "None"}`,

    "TILA Rescission Notice": `Draft a formal Notice of Rescission pursuant to 15 U.S.C. § 1635 (Truth in Lending Act).

Account: ${account.creditorName} | Account #${account.accountNumber} | Amount: $${account.balance || "Unknown"}
Debt Type: ${account.debtType}

The notice must:
1. Formally rescind the credit transaction under § 1635
2. State the specific TILA material disclosure violation: failure to accurately disclose APR, Finance Charge, Amount Financed, or Total of Payments; and/or failure to include insurance/add-on fees in the Finance Charge calculation per § 1638
3. Cite the 3-year rescission window for material disclosure violations
4. Demand: (a) acknowledgment of rescission within 20 days; (b) return of all money or property; (c) release of all security interests; (d) correction of credit bureau reporting
5. Cite § 1635(b) — creditor's obligations upon rescission
6. Note that failure to honor rescission is itself a TILA violation with double finance charge damages under § 1640
7. Reference CFPB documented violations against this creditor if applicable

Questionnaire answers: ${JSON.stringify(answers)}
Additional context: ${additionalContext || "None"}`,

    "Arbitration Demand": `Draft a formal Demand for Arbitration pursuant to the arbitration clause in the account agreement and the Federal Arbitration Act (9 U.S.C. § 1 et seq.).

Account: ${account.creditorName} | Account #${account.accountNumber} | Claimed Balance: $${account.balance || "Unknown"}

The demand must:
1. Formally invoke the arbitration clause in the original account agreement
2. Demand arbitration before AAA (American Arbitration Association) under AAA Consumer Rules
3. State all claims: FDCPA violations, FCRA violations, TILA violations (list applicable), UCC violations, state law violations
4. Demand an IMMEDIATE STAY of all adverse actions (collection calls, repossession, lawsuit, credit reporting of derogatory information) pending arbitration
5. Cite Sedbrook v. Select Asset Recovery Group — arbitration stay of repossession
6. Cite FAA preemption — federal law governs this arbitration agreement
7. State that any further collection activity or adverse action while arbitration is pending is a breach of the arbitration agreement and grounds for contempt/sanctions
8. Include demand for: (a) account balance be declared void or reduced; (b) deletion of negative credit reporting; (c) statutory damages; (d) attorney fees

Questionnaire answers: ${JSON.stringify(answers)}
Additional context: ${additionalContext || "None"}`,

    "CFPB Complaint": `Draft a formal CFPB Complaint narrative for submission to ConsumerFinance.gov regarding:

Account: ${account.creditorName} | Account #${account.accountNumber} | Amount: $${account.balance || "Unknown"}
Violations: ${[account.tilaViolation && "TILA", account.fcraViolation && "FCRA", account.fdcpaViolation && "FDCPA"].filter(Boolean).join(", ")}

The complaint must:
1. Clearly describe all violations in plain language (CFPB staff must understand)
2. State the specific harm caused
3. State what resolution is sought: (a) correction of credit reporting; (b) cessation of collection; (c) refund of improper fees; (d) release of security interest if applicable
4. Reference any prior enforcement action or consent order against this creditor
5. Include all relevant dates, amounts, and correspondence
6. Note any UDAAP violations (unfair, deceptive, or abusive acts) under 12 U.S.C. § 5531
7. Request CFPB investigation and enforcement action

Questionnaire answers: ${JSON.stringify(answers)}
Additional context: ${additionalContext || "None"}`,

    "Notice of Dispute": `Draft a Notice of Dispute and Conditional Acceptance letter (Schauf Method) pursuant to UCC 2-609.

Account: ${account.creditorName} | Account #${account.accountNumber} | Claimed Balance: $${account.balance || "Unknown"}
Debt Type: ${account.debtType}

The notice must:
1. Formally dispute the claimed amount and the underlying accounting
2. Invoke the Tom Schauf CPA Banking Report argument: demand GAAP disclosure of all bookkeeping entries related to the original transaction — specifically: what asset was created when the original instrument was signed; what liability was created; how the transaction was funded per GAAP Matching Principle
3. Demand proof that proper consideration was exchanged per Federal Reserve Bank publications (Modern Money Mechanics, p. 6)
4. Conditionally accept the claim IF they can prove: (a) they used THEIR OWN pre-existing money to fund the transaction; (b) they did not use borrower's promissory note as an asset to create the funds
5. Demand response within 10 days — failure to respond is tacit acquiescence
6. State that if unrebutted, this notice becomes administrative truth per Commercial Law Maxim #5
7. Reference: UCC 2-609 (adequate assurance), UCC 3-305 (fraud in the factum), 12 USCA § 1831n(2)(A) (GAAP requirement for FDIC banks)
8. Sign "Without Prejudice — UCC 1-308"

Questionnaire answers: ${JSON.stringify(answers)}
Additional context: ${additionalContext || "None"}`,

    "Qualified Written Request": `Draft a formal Qualified Written Request (QWR) pursuant to RESPA 12 U.S.C. § 2605 and UCC 9-210.

Account: ${account.creditorName} | Account #${account.accountNumber} | Balance: $${account.balance || "Unknown"}
Secured Debt Type: ${account.debtType}

The QWR must:
1. Formally request a complete accounting of this account under § 2605 and UCC 9-210
2. Demand within the statutory timeframe (5 business days to acknowledge, 30-45 days to resolve):
   (a) Complete payment history with all fees, charges, and credits
   (b) Identity of the TRUE OWNER of this account (not servicer — the actual note holder)
   (c) Name and address of investor/trust holding the account
   (d) Copy of the original signed note/agreement
   (e) Complete chain of title/assignment from origination to present
   (f) All securitization information if the note was pooled
   (g) Current holder in due course status per UCC 3-302
3. Note that failure to respond is a statutory violation with actual damages, $2,000 per failure to respond, and attorney fees
4. Demand release of all security interests if holder cannot prove HDC status

Questionnaire answers: ${JSON.stringify(answers)}
Additional context: ${additionalContext || "None"}`,

    "Private Promissory Note": `Draft a Private Promissory Note as a negotiable instrument under UCC 3-104 for full and final discharge of the claimed debt.

Account: ${account.creditorName} | Account #${account.accountNumber} | Amount: $${account.balance || "[AMOUNT MUST BE INSERTED]"}

The instrument MUST contain all elements of a negotiable instrument under UCC 3-104:
1. Written instrument (note the document format)
2. Unconditional Promise to Pay (no conditions attached)
3. Fixed Amount: exactly the balance claimed — $${account.balance || "[EXACT BALANCE TO BE INSERTED]"}
4. Payable to Order of: ${account.creditorName}
5. Signed by Maker: [MAKER'S FULL LEGAL NAME], Secured Party Creditor
6. Payable on Demand or Upon Presentation
7. Without Recourse — UCC 3-414(e)
8. Without Prejudice — UCC 1-308

The note must also:
- State it is tendered in full accord and satisfaction pursuant to UCC 3-311 and 3-603
- State that acceptance constitutes full discharge of Account #${account.accountNumber}
- Direct the receiving party to: (a) mark PAID IN FULL; (b) release all security interests; (c) file UCC-3 Termination Statement within 20 days; (d) return original title/certificate free and clear
- State non-acceptance constitutes dishonor under UCC 3-505
- Include space for notary seal and wet ink red thumb print
- Reference HJR-192 / Public Law 73-10

${account.debtType === "Title Loan" ? "Include direction to release vehicle title and file UCC-3 termination with the Georgia Secretary of State." : ""}

Questionnaire answers: ${JSON.stringify(answers)}
Additional context: ${additionalContext || "None"}`,

    "Notice of Dishonor": `Draft a Notice of Dishonor for engagement of the Notary Certificate of Dishonor (COD) process pursuant to UCC 3-505.

Account: ${account.creditorName} | Account #${account.accountNumber} | Amount: $${account.balance || "Unknown"}

This is Round 1 of the three-round Notary COD process. The notice must:
1. State the instrument was presented (Private Promissory Note or other tender)
2. State the instrument was DISHONORED — refused, ignored, or not properly accepted
3. Engage the notary to certify the dishonor as a public record
4. Give creditor a final 11-day window to cure the dishonor by: (a) accepting the tendered instrument; (b) providing proper written response
5. State that continued dishonor will result in Round 2 (Notice of Protest) and Round 3 (Certificate of Non-Response), which constitute an administrative judgment by tacit acquiescence
6. State the notary's record is a PUBLIC RECORD admissible under FRE 802 in any proceeding
7. Reference: UCC 3-505 (evidence of dishonor), FRE 802 (hearsay exception — public records)
8. Include notary certification block with commission information and official seal notation

Questionnaire answers: ${JSON.stringify(answers)}
Additional context: ${additionalContext || "None"}`,
  };

  const userPrompt = `Date: ${today}

${documentPrompts[documentType]}

Write the complete, ready-to-use legal document. Use the SENDER INFORMATION provided in the system prompt exactly as written — do NOT use brackets or placeholders for sender name, address, phone, or email. Only use [BRACKETS] for unknown recipient information such as [RECIPIENT ADDRESS]. Format professionally with proper legal document structure. Do NOT add any explanation or commentary — just the document itself.`;

  const response = await openai.chat.completions.create({
    model: "gpt-5.2",
    max_completion_tokens: 8192,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
  });

  return response.choices[0]?.message?.content ?? "Document generation failed. Please try again.";
}
