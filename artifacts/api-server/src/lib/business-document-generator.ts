import { openai } from "@workspace/integrations-openai-ai-server";

export type BusinessDocumentType =
  | "D&B Dispute Letter"
  | "Trade Experience Dispute"
  | "UCC Filing Challenge"
  | "Legal Filing Challenge"
  | "Creditor Removal Request"
  | "PAYDEX Score Challenge"
  | "Business Identity Correction"
  | "ECOA Violation Demand"
  | "FTC Complaint Narrative";

interface BusinessAccountInfo {
  creditorName: string;
  accountNumber: string;
  balance: number | null;
  accountType: string;
  paymentStatus: string;
  uccFiling: boolean;
  legalFiling: boolean;
  identityMixup: boolean;
  uccViolation: boolean;
  ecoaViolation: boolean;
  ftcViolation: boolean;
  notes: string | null;
}

interface BusinessProfileInfo {
  businessName: string;
  dunsNumber: string | null;
  ein: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  zip: string | null;
  paydexScore: number | null;
  dnbRating: string | null;
}

export async function generateBusinessLegalDocument(
  documentType: BusinessDocumentType,
  profile: BusinessProfileInfo,
  account: BusinessAccountInfo,
  additionalContext: string | null
): Promise<string> {
  const today = new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });

  const businessAddress = [profile.address, profile.city, profile.state, profile.zip]
    .filter(Boolean)
    .join(", ");

  const systemPrompt = `You are a master paralegal specializing in business credit law, UCC, ECOA, FTC Act Section 5, and Dun & Bradstreet dispute procedures. You draft precise, legally-grounded business credit dispute documents under attorney supervision.

DOCUMENT STANDARDS:
- All documents must be formatted as professional legal correspondence
- Begin with date, sender/business information
- Include proper recipient block
- Include RE: line with DUNS number and account/dispute type
- Use "WITHOUT PREJUDICE — UCC 1-308" notation near signature
- Close with proper signature block
- Include all relevant legal citations
- Use formal, authoritative legal language
- Format: clear paragraph breaks, numbered lists where appropriate
- For D&B disputes: cite D&B's obligations under FTC Act Section 5 and their published dispute resolution procedures

The attorney reviewing these documents is a licensed attorney. These are attorney work product documents.`;

  const documentPrompts: Record<BusinessDocumentType, string> = {
    "D&B Dispute Letter": `Draft a formal dispute letter addressed directly to Dun & Bradstreet's dispute resolution department pursuant to FTC Act Section 5 (15 U.S.C. § 45) and D&B's published dispute resolution procedures.

Business: ${profile.businessName} | DUNS: ${profile.dunsNumber || "Unknown"} | EIN: ${profile.ein || "Unknown"}
Address: ${businessAddress || "[BUSINESS ADDRESS]"}
D&B Rating: ${profile.dnbRating || "Unknown"} | PAYDEX: ${profile.paydexScore ?? "Unknown"}

Disputed Item: ${account.creditorName} | Account #${account.accountNumber} | Type: ${account.accountType}
Account Status: ${account.paymentStatus} | Balance: $${account.balance || "Unknown"}
${account.notes ? `Notes: ${account.notes}` : ""}
${additionalContext ? `Additional Context: ${additionalContext}` : ""}

The letter should:
1. Identify the specific inaccurate information
2. State why it is inaccurate
3. Demand removal or correction within 30 days
4. Cite D&B's obligations as a commercial CRA under FTC Act § 5
5. Demand written confirmation of investigation results
6. Reserve all rights under UCC 1-308`,

    "Trade Experience Dispute": `Draft a Trade Experience dispute letter to be sent to the reporting supplier/creditor and copied to D&B, demanding correction of the trade experience record.

Business: ${profile.businessName} | DUNS: ${profile.dunsNumber || "Unknown"}
Supplier/Creditor: ${account.creditorName} | Account #${account.accountNumber}
Terms: ${account.notes || "Unknown"} | Status: ${account.paymentStatus}
Balance Disputed: $${account.balance || "Unknown"}
${additionalContext ? `Additional Context: ${additionalContext}` : ""}

The letter should:
1. Reference the specific trade experience entry
2. State the inaccuracy (payment terms, amounts, dates)
3. Demand the creditor update their D&B submission
4. Cite contractual and legal obligations to report accurately
5. Include 30-day cure period
6. State that failure to correct will constitute a reportable violation`,

    "UCC Filing Challenge": `Draft a UCC filing challenge letter pursuant to UCC § 9-513 (Termination Statement) and UCC § 9-518 (Correction Statement).

Business: ${profile.businessName} | DUNS: ${profile.dunsNumber || "Unknown"} | EIN: ${profile.ein || "Unknown"}
Address: ${businessAddress || "[BUSINESS ADDRESS]"}
UCC Filer/Secured Party: ${account.creditorName} | Filing #${account.accountNumber}
${additionalContext ? `Additional Context: ${additionalContext}` : ""}

The letter should:
1. Identify the specific UCC filing number and date
2. State the basis for challenge (debt satisfied, filing unauthorized, debtor identity error)
3. Demand a UCC-3 Termination Statement within 20 days per UCC § 9-513
4. If filer refuses, state intent to file a UCC-5 Correction Statement per UCC § 9-518
5. Demand the entry be removed from D&B report
6. Include a demand for written response and reserve all rights`,

    "Legal Filing Challenge": `Draft a legal filing challenge letter for an inaccurate judgment, lien, or bankruptcy entry appearing on the D&B report.

Business: ${profile.businessName} | DUNS: ${profile.dunsNumber || "Unknown"}
Filing Type: ${account.accountType} | Filed By: ${account.creditorName} | Filing #${account.accountNumber}
${additionalContext ? `Additional Context: ${additionalContext}` : ""}

The letter should:
1. Identify the specific legal filing
2. State the basis for challenge (paid, vacated, wrong business, identity error)
3. Include supporting court/legal references
4. Demand immediate removal from D&B report
5. Cite FTC Act Section 5 obligations
6. State intent to pursue all available legal remedies if not corrected`,

    "Creditor Removal Request": `Draft a formal creditor removal request demanding a creditor cease reporting to business credit bureaus or remove a specific trade line.

Business: ${profile.businessName} | DUNS: ${profile.dunsNumber || "Unknown"}
Creditor: ${account.creditorName} | Account #${account.accountNumber}
Balance: $${account.balance || "Unknown"} | Status: ${account.paymentStatus}
${additionalContext ? `Additional Context: ${additionalContext}` : ""}

The letter should:
1. State the specific grounds for removal (account discharged, settled, identity error, statute of limitations)
2. Demand the creditor instruct D&B and all other bureaus to delete the entry
3. Cite relevant statutes and the creditor's legal obligations
4. Include a 30-day deadline for compliance
5. State consequences for non-compliance including ECOA violation claims`,

    "PAYDEX Score Challenge": `Draft a PAYDEX score challenge letter to D&B identifying specific trade experiences that are causing artificial score depression and demanding recalculation.

Business: ${profile.businessName} | DUNS: ${profile.dunsNumber || "Unknown"}
Current PAYDEX: ${profile.paydexScore ?? "Unknown"} | D&B Rating: ${profile.dnbRating || "Unknown"}
Disputed Item: ${account.creditorName} | Account #${account.accountNumber}
Payment Status Claimed: ${account.paymentStatus}
${additionalContext ? `Additional Context: ${additionalContext}` : ""}

The letter should:
1. Identify the specific inaccurate payment records causing score depression
2. Provide documentary evidence of actual payment history
3. Demand recalculation of PAYDEX score after removal of inaccurate data
4. Cite D&B's scoring methodology and obligations for accuracy
5. Request corrected PAYDEX certificate within 30 days`,

    "Business Identity Correction": `Draft a business identity correction letter to D&B to resolve DUNS number mix-ups, name confusion, or other identity errors affecting the credit file.

Business: ${profile.businessName} | DUNS: ${profile.dunsNumber || "Unknown"} | EIN: ${profile.ein || "Unknown"}
Address: ${businessAddress || "[BUSINESS ADDRESS]"}
Wrongly Associated Entry: ${account.creditorName} | Account #${account.accountNumber}
${additionalContext ? `Additional Context: ${additionalContext}` : ""}

The letter should:
1. Clearly identify the correct business identity (name, DUNS, EIN, address)
2. Identify the specific entries that belong to a different business
3. Demand immediate segregation of files and removal of wrong entries
4. Request issuance of corrected business credit report
5. Cite FTC Act Section 5 and D&B's accuracy obligations`,

    "ECOA Violation Demand": `Draft an ECOA demand letter pursuant to 15 U.S.C. § 1691 et seq. citing Equal Credit Opportunity Act violations in connection with business credit reporting or lending decisions.

Business: ${profile.businessName} | DUNS: ${profile.dunsNumber || "Unknown"}
Respondent: ${account.creditorName} | Account #${account.accountNumber}
${additionalContext ? `Additional Context: ${additionalContext}` : ""}

The letter should:
1. State the specific ECOA violation (discriminatory reporting, denial without adverse action notice, etc.)
2. Cite 15 U.S.C. § 1691 and applicable Regulation B provisions
3. Demand corrective action within 30 days
4. State intent to file CFPB complaint and pursue civil remedies under 15 U.S.C. § 1691e
5. Demand adverse action notice if not already provided`,

    "FTC Complaint Narrative": `Draft a detailed FTC complaint narrative documenting D&B's or a creditor's unfair or deceptive acts in connection with business credit reporting.

Business: ${profile.businessName} | DUNS: ${profile.dunsNumber || "Unknown"}
Respondent: ${account.creditorName} | Account #${account.accountNumber}
${additionalContext ? `Additional Context: ${additionalContext}` : ""}

The complaint narrative should:
1. Provide a detailed chronological account of the unfair/deceptive conduct
2. Identify the specific FTC Act Section 5 (15 U.S.C. § 45) violations
3. Explain the harm to the business (credit access, financing costs, reputation)
4. List all prior dispute attempts and non-responses
5. Request specific FTC remedial action
6. Include all supporting documentation references`,
  };

  const prompt = documentPrompts[documentType];

  const response = await openai.chat.completions.create({
    model: "gpt-4o",
    max_tokens: 4096,
    messages: [
      { role: "system", content: systemPrompt },
      {
        role: "user",
        content: `Today's date: ${today}\n\n${prompt}\n\nGenerate the complete, professional legal document ready to print and send. Use proper legal formatting with all placeholders filled from the provided data.`,
      },
    ],
  });

  return response.choices[0]?.message?.content ?? "Document generation failed. Please try again.";
}
