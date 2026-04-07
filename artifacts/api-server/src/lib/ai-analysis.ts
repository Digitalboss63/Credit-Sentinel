import { openai } from "@workspace/integrations-openai-ai-server";

export interface ExtractedAccount {
  creditorName: string;
  accountNumber: string;
  balance: number | null;
  debtType: string;
  secured: boolean;
  currentHolder: string;
  arbitrationClause: boolean;
  solStatus: string;
  solExpiry: string | null;
  sevenYearDelete: string | null;
  bureaus: string;
  priority: string;
  status: string;
  tilaViolation: boolean;
  fcraViolation: boolean;
  fdcpaViolation: boolean;
  mlaNotes: string | null;
  notes: string | null;
  violations: Array<{
    statute: string;
    violationType: string;
    description: string;
    severity: string;
    actionRequired: string;
  }>;
}

export interface CreditReportAnalysisResult {
  clientName: string | null;
  state: string | null;
  summary: string;
  accounts: ExtractedAccount[];
}

export async function analyzeCreditReport(
  reportText: string,
  clientName: string | null,
  state: string | null
): Promise<CreditReportAnalysisResult> {
  const systemPrompt = `You are a master paralegal specializing in credit law, FCRA, FDCPA, TILA, UCC, and debt discharge processes. You analyze credit reports and identify legal violations for dispute and recovery purposes.

When analyzing a credit report, you must:
1. Extract each creditor/account listed
2. Identify all legal violations for each account
3. Assign priority levels based on urgency and legal leverage
4. Identify SOL (Statute of Limitations) status
5. Note which credit bureaus report each account
6. Flag TILA, FCRA, and FDCPA violations
7. Note any arbitration clause potential

Debt types: Credit Card, Auto Loan, Title Loan, Medical, Student Loan, Personal Loan, Collection, Mortgage, Utility, Telecommunications
Priority levels: IMMEDIATE (expired SOL, known violations, imminent adverse action), URGENT (active accounts with violations), HIGH (accounts with legal leverage), PROTECT (current accounts to protect), MONITOR (accounts to watch)
SOL status: Expired, Active, Unknown
Severity: HIGH, MEDIUM, LOW

Georgia SOL for written contracts: 6 years (O.C.G.A. § 9-3-24)

Return a JSON object with this exact structure:
{
  "summary": "Brief 2-3 sentence analysis summary",
  "accounts": [
    {
      "creditorName": "string",
      "accountNumber": "string (last 4 digits if visible, otherwise 'Unknown')",
      "balance": number or null,
      "debtType": "string",
      "secured": boolean,
      "currentHolder": "Original Creditor | Debt Buyer | Collection Agency | Unknown",
      "arbitrationClause": boolean,
      "solStatus": "Expired | Active | Unknown",
      "solExpiry": "string date like 'Mar 2026' or null",
      "sevenYearDelete": "string date like 'Mar 2027' or null",
      "bureaus": "EFX | EXP | TU | EFX+EXP | EFX+TU | EXP+TU | All | Unknown",
      "priority": "IMMEDIATE | URGENT | HIGH | PROTECT | MONITOR",
      "status": "Active | Delinquent | Charged Off | Collection | Current | Closed",
      "tilaViolation": boolean,
      "fcraViolation": boolean,
      "fdcpaViolation": boolean,
      "mlaNotes": "string or null",
      "notes": "string summary of key facts or null",
      "violations": [
        {
          "statute": "15 U.S.C. § 1692g",
          "violationType": "FDCPA | FCRA | TILA | UCC | MLA | CFPA | State",
          "description": "Detailed description of the violation",
          "severity": "HIGH | MEDIUM | LOW",
          "actionRequired": "Specific action to take"
        }
      ]
    }
  ]
}`;

  const userPrompt = `Analyze this credit report and extract all accounts with their violations.

Client Name: ${clientName || "Unknown"}
State: ${state || "Georgia"}

Credit Report Text:
${reportText}

Return valid JSON only. No markdown, no explanation, just the JSON object.`;

  const response = await openai.chat.completions.create({
    model: "gpt-5.2",
    max_completion_tokens: 8192,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
  });

  const content = response.choices[0]?.message?.content ?? "{}";

  let parsed: { summary: string; accounts: ExtractedAccount[] };
  try {
    const cleanContent = content.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
    parsed = JSON.parse(cleanContent);
  } catch {
    parsed = { summary: "Analysis complete. Review extracted accounts.", accounts: [] };
  }

  return {
    clientName: clientName || null,
    state: state || "Georgia",
    summary: parsed.summary || "Analysis complete.",
    accounts: parsed.accounts || [],
  };
}
