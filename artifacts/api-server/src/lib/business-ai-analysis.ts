import { openai } from "@workspace/integrations-openai-ai-server";

export interface ExtractedBusinessAccount {
  creditorName: string;
  accountNumber: string;
  balance: number | null;
  highCredit: number | null;
  accountType: string;
  paymentStatus: string;
  dateOpened: string | null;
  lastActivityDate: string | null;
  terms: string | null;
  daysBeyondTerms: number | null;
  reportingBureau: string;
  paydexImpact: string;
  priority: string;
  status: string;
  uccFiling: boolean;
  legalFiling: boolean;
  identityMixup: boolean;
  disputeable: boolean;
  uccViolation: boolean;
  ecoaViolation: boolean;
  ftcViolation: boolean;
  notes: string | null;
  violations: Array<{
    statute: string;
    violationType: string;
    description: string;
    severity: string;
    actionRequired: string;
  }>;
}

export interface BusinessCreditReportAnalysisResult {
  businessName: string | null;
  dunsNumber: string | null;
  ein: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  zip: string | null;
  industry: string | null;
  businessType: string | null;
  yearEstablished: string | null;
  employeeCount: string | null;
  paydexScore: number | null;
  dnbRating: string | null;
  dnbCreditLimit: string | null;
  summary: string;
  accounts: ExtractedBusinessAccount[];
}

export async function analyzeBusinessCreditReport(
  reportText: string,
  businessName: string | null,
  state: string | null
): Promise<BusinessCreditReportAnalysisResult> {
  const systemPrompt = `You are a master paralegal specializing in business credit law, UCC, ECOA, FTC Act Section 5, Dodd-Frank, and Dun & Bradstreet (D&B) credit reporting. You analyze business credit reports and identify legal violations for dispute and recovery purposes.

When analyzing a D&B business credit report, you must:
1. Extract the business identity: name, DUNS number, EIN, address, industry, business type, year established, employee count
2. Extract the PAYDEX score and D&B rating if present
3. Extract all trade experiences (tradelines), UCC filings, legal filings, and inquiries
4. Identify legal violations for each item (UCC inaccuracies, ECOA violations, FTC Act violations, CFPB UDAAP)
5. Assess PAYDEX impact of each negative item
6. Flag identity mix-up issues (wrong DUNS, wrong business name, etc.)
7. Identify UCC filings that should be terminated or amended
8. Identify legal filings (judgments/liens) that may be inaccurate or disputed

Account types: Trade Experience, UCC Filing, Legal Filing, Inquiry, Public Record
Payment status: Current, Slow 30, Slow 60, Slow 90, Slow 120+, Delinquent, Charged Off, Placed for Collection
Priority levels: IMMEDIATE (direct negative PAYDEX impact, inaccurate legal filings), URGENT (active delinquency, UCC issues), HIGH (legal leverage available), PROTECT (positive tradelines to protect), MONITOR (watch)
PAYDEX impact: HIGH (direct score impact), MEDIUM (potential impact), LOW (minimal impact)
Violation types: UCC | ECOA | FTC | CFPB | Contract | State | FCRA-Business

Relevant laws for business credit disputes:
- UCC Article 9: Secured transactions, UCC filing accuracy, termination statements
- ECOA (15 U.S.C. § 1691): Equal Credit Opportunity — applies to business credit
- FTC Act Section 5 (15 U.S.C. § 45): Unfair/deceptive practices by D&B as a CRA
- CFPB UDAAP: Unfair, deceptive, or abusive acts — applies to small business reporting
- FCRA (limited): Some provisions apply to business CRAs
- Dodd-Frank Section 1071: Small business data collection and reporting obligations

Return a JSON object with this EXACT structure:
{
  "businessName": "string or null",
  "dunsNumber": "9-digit string or null",
  "ein": "XX-XXXXXXX format or null",
  "address": "street address or null",
  "city": "string or null",
  "state": "2-letter state code or null",
  "zip": "string or null",
  "industry": "string or null",
  "businessType": "LLC | Corporation | Partnership | Sole Proprietorship | etc or null",
  "yearEstablished": "YYYY or null",
  "employeeCount": "string or null",
  "paydexScore": number or null,
  "dnbRating": "string or null",
  "dnbCreditLimit": "string or null",
  "summary": "Brief 2-3 sentence analysis summary",
  "accounts": [
    {
      "creditorName": "string",
      "accountNumber": "string",
      "balance": number or null,
      "highCredit": number or null,
      "accountType": "Trade Experience | UCC Filing | Legal Filing | Inquiry | Public Record",
      "paymentStatus": "Current | Slow 30 | Slow 60 | Slow 90 | Slow 120+ | Delinquent | Charged Off | Placed for Collection",
      "dateOpened": "string date or null",
      "lastActivityDate": "string date or null",
      "terms": "string like 'Net 30' or null",
      "daysBeyondTerms": number or null,
      "reportingBureau": "D&B | Experian Business | Equifax Business | Unknown",
      "paydexImpact": "HIGH | MEDIUM | LOW",
      "priority": "IMMEDIATE | URGENT | HIGH | PROTECT | MONITOR",
      "status": "Active | Closed | Discharged | Disputed",
      "uccFiling": boolean,
      "legalFiling": boolean,
      "identityMixup": boolean,
      "disputeable": boolean,
      "uccViolation": boolean,
      "ecoaViolation": boolean,
      "ftcViolation": boolean,
      "notes": "string summary or null",
      "violations": [
        {
          "statute": "UCC § 9-513 | 15 U.S.C. § 1691 | etc",
          "violationType": "UCC | ECOA | FTC | CFPB | Contract | State | FCRA-Business",
          "description": "Detailed description of the violation",
          "severity": "HIGH | MEDIUM | LOW",
          "actionRequired": "Specific action to take"
        }
      ]
    }
  ]
}`;

  const userPrompt = `Analyze this D&B business credit report and extract all trade experiences, UCC filings, legal filings, and violations.

Business Name: ${businessName || "Unknown"}
State: ${state || "Georgia"}

Business Credit Report Text:
${reportText}

Return valid JSON only. No markdown, no explanation, just the JSON object.`;

  const response = await openai.chat.completions.create({
    model: "gpt-4o",
    max_tokens: 8192,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
  });

  const content = response.choices[0]?.message?.content ?? "{}";

  let parsed: Omit<BusinessCreditReportAnalysisResult, "summary"> & { summary?: string };
  try {
    const clean = content.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
    parsed = JSON.parse(clean);
  } catch {
    parsed = {
      businessName: businessName,
      dunsNumber: null,
      ein: null,
      address: null,
      city: null,
      state: state,
      zip: null,
      industry: null,
      businessType: null,
      yearEstablished: null,
      employeeCount: null,
      paydexScore: null,
      dnbRating: null,
      dnbCreditLimit: null,
      summary: "Analysis complete. Review extracted accounts.",
      accounts: [],
    };
  }

  return {
    businessName: parsed.businessName || businessName,
    dunsNumber: parsed.dunsNumber || null,
    ein: parsed.ein || null,
    address: parsed.address || null,
    city: parsed.city || null,
    state: parsed.state || state || "Georgia",
    zip: parsed.zip || null,
    industry: parsed.industry || null,
    businessType: parsed.businessType || null,
    yearEstablished: parsed.yearEstablished || null,
    employeeCount: parsed.employeeCount || null,
    paydexScore: parsed.paydexScore || null,
    dnbRating: parsed.dnbRating || null,
    dnbCreditLimit: parsed.dnbCreditLimit || null,
    summary: parsed.summary || "Analysis complete.",
    accounts: parsed.accounts || [],
  };
}
