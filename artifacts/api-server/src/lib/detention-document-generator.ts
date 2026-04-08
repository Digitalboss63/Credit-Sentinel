import { openai } from "@workspace/integrations-openai-ai-server";
import type { DetentionCase } from "@workspace/db";

export const DETENTION_DOC_LABELS: Record<string, string> = {
  detention_notice:             "Notice of Detention (Inside)",
  case_info_request:            "Request for Case Information (Inside)",
  habeas_simple:                "Simple Habeas Request (Inside)",
  detention_followup:           "Follow-Up Detention Notice (Inside)",
  family_case_info_request:     "Family Request for Case Information",
  family_detention_notice:      "Family Notice of Continued Detention",
  family_records_request_jail:  "Jail Records Request (Outside)",
  family_records_request_court: "Court Records Request (Outside)",
  family_state_complaint:       "State Complaint Letter",
  family_federal_complaint:     "Federal Complaint Letter",
  records_request_jail:         "Post-Release Jail Records Request",
  records_request_court:        "Post-Release Court Records Request",
  discrepancy_report:           "Detention Discrepancy Report",
};

function buildCaseContext(c: DetentionCase): string {
  const daysHeld = c.daysHeld ??
    (c.bookingDate
      ? Math.floor((Date.now() - new Date(c.bookingDate).getTime()) / 86400000)
      : null);

  return [
    `DETAINEE: ${c.detaineeFullName}`,
    c.mailingAddress ? `DETAINEE ADDRESS: ${c.mailingAddress}, ${c.city}, ${c.state} ${c.zip}` : "",
    c.facilityName ? `FACILITY: ${c.facilityName}` : "",
    c.facilityAddress ? `FACILITY ADDRESS: ${c.facilityAddress}` : "",
    c.county ? `COUNTY: ${c.county}` : "",
    c.stateOfCase ? `STATE OF CASE: ${c.stateOfCase}` : "",
    c.bookingDate ? `BOOKING DATE: ${c.bookingDate}` : "",
    c.releaseDate ? `RELEASE DATE: ${c.releaseDate}` : "",
    daysHeld != null ? `DAYS HELD: ${daysHeld}` : "",
    c.caseNumber ? `CASE NUMBER: ${c.caseNumber}` : "",
    c.charges ? `CHARGES: ${c.charges}` : "",
    c.courtName ? `COURT: ${c.courtName}` : "",
    c.clerkAddress ? `CLERK ADDRESS: ${c.clerkAddress}` : "",
    c.senderRole !== "detainee" ? `SENDER ROLE: ${c.senderRole}` : "",
    c.supporterName ? `SENDER NAME: ${c.supporterName}` : "",
    c.supporterAddress ? `SENDER ADDRESS: ${c.supporterAddress}` : "",
    c.supporterPhone ? `SENDER PHONE: ${c.supporterPhone}` : "",
    c.relationshipToDetainee ? `RELATIONSHIP: ${c.relationshipToDetainee}` : "",
  ].filter(Boolean).join("\n");
}

function getSystemPrompt(docType: string, c: DetentionCase): string {
  const today = new Date().toLocaleDateString("en-US", {
    year: "numeric", month: "long", day: "numeric",
  });

  const senderBlock = c.senderRole === "detainee"
    ? `Sender: ${c.detaineeFullName}\nAddress: ${c.mailingAddress || "[ADDRESS]"}, ${c.city || ""}, ${c.state || ""} ${c.zip || ""}`
    : `Sender: ${c.supporterName || "[SENDER NAME]"}\nAddress: ${c.supporterAddress || "[ADDRESS]"}\nPhone: ${c.supporterPhone || "[PHONE]"}\nRelationship: ${c.relationshipToDetainee || "[RELATIONSHIP]"} of ${c.detaineeFullName}`;

  return `
You are a plain-language legal document assistant. Your job is to write ready-to-mail letters for people in jail, their families, and non-attorneys.

WRITING RULES:
- Use simple, plain English. About 6th-grade reading level.
- Use short sentences. One idea per sentence.
- No legal jargon unless absolutely required. If you must use a legal term, explain it in the same sentence.
- The letter must be fully filled in. Never leave blank placeholders unless a field is completely missing.
- Format as a real formal letter: date, recipient block, RE: line, body paragraphs, closing.
- Include today's date: ${today}
- Do NOT include emojis, markdown headers, or bullet points. Write in flowing letter format.

CASE INFORMATION:
${buildCaseContext(c)}

SENDER BLOCK:
${senderBlock}

LETTER TYPE: ${DETENTION_DOC_LABELS[docType] || docType}

After the letter body, include this exact block for mail tracking:

---MAILING RECORD---
Sent Via: [ ] Certified Mail  [ ] Registered Mail  [ ] First Class Mail  [ ] Hand Delivered  [ ] Given to Staff
Tracking No.: _______________________________________________
Receipt No.: _______________________________________________
Date Mailed: _______________________________________________
---END MAILING RECORD---
`.trim();
}

function getUserPrompt(docType: string, c: DetentionCase): string {
  const daysHeld = c.daysHeld ??
    (c.bookingDate
      ? Math.floor((Date.now() - new Date(c.bookingDate).getTime()) / 86400000)
      : null);

  switch (docType) {
    case "detention_notice":
      return `Write a letter from the detainee to the jail administrator and/or their attorney notifying them of the current detention situation. State the booking date, how long they have been held (${daysHeld ?? "unknown"} days), that there is no trial date set, and request immediate attention to their case. Keep it short and clear.`;

    case "case_info_request":
      return `Write a letter from the detainee to the court clerk requesting information about their case. Ask for: current case status, any upcoming hearing dates, copies of charges filed, and any pending motions. Include the case number if available. Be polite and direct.`;

    case "habeas_simple":
      return `Write a simple habeas corpus petition letter from the detainee to the court. The person has been held for ${daysHeld ?? "an extended period"} days without a trial date. Request the court to review the legality of the detention and either set a trial date or release the detainee. Keep the language simple. Do not use complex legal theories. Focus on: how long they have been held, no trial date, and asking the court to act.`;

    case "detention_followup":
      return `Write a follow-up letter from the detainee after a previous notice was sent with no response. State that a prior notice was sent and no response was received. Repeat the request for a court date or case status update. Indicate the situation has become more urgent and ask for an immediate response.`;

    case "family_case_info_request":
      return `Write a letter from a family member or support person to the court clerk requesting case information about ${c.detaineeFullName}. Ask for: current case status, hearing dates, charges on file, and how to obtain court records. Be polite and clearly state the relationship to the detainee.`;

    case "family_detention_notice":
      return `Write a letter from a family member or support person to the jail administrator and/or court notifying them that ${c.detaineeFullName} has been held for ${daysHeld ?? "an extended period"} days without a trial date. State that the family is concerned about the delay, and request immediate action to set a court date or provide a status update.`;

    case "family_records_request_jail":
      return `Write a formal records request letter from a family member or support person to the jail requesting: booking records, intake records, incident reports (if any), and medical records (if applicable) for ${c.detaineeFullName}. Cite the right to access these records under applicable state law. Ask for a response within 30 days.`;

    case "family_records_request_court":
      return `Write a formal records request letter from a family member or support person to the court clerk requesting: all court filings, orders, judgments, and docket entries for the case of ${c.detaineeFullName}${c.caseNumber ? `, Case No. ${c.caseNumber}` : ""}. Ask for copies of all documents and a current docket sheet. Ask for a response within 30 days.`;

    case "family_state_complaint":
      return `Write a formal complaint letter to the state attorney general or state civil rights office about the prolonged detention of ${c.detaineeFullName} without a trial date. The person has been held for ${daysHeld ?? "an extended period"} days. State the facts clearly and ask the state to investigate and intervene. Keep the tone professional and factual.`;

    case "family_federal_complaint":
      return `Write a formal complaint letter to the U.S. Department of Justice or relevant federal agency about the civil rights concerns arising from the prolonged detention of ${c.detaineeFullName} without a trial date. The person has been held for ${daysHeld ?? "an extended period"} days. Reference the 6th Amendment right to a speedy trial and due process concerns. Request federal review and intervention. Keep the language plain and factual.`;

    case "records_request_jail":
      return `Write a post-release records request letter from ${c.detaineeFullName} to the jail requesting all records from their detention, including: booking records, intake documents, incident reports, classification records, and medical records. Ask for a complete copy of their detention file. Request a response within 30 days.`;

    case "records_request_court":
      return `Write a post-release records request letter from ${c.detaineeFullName} to the court clerk requesting a complete copy of all court records related to their case${c.caseNumber ? ` (Case No. ${c.caseNumber})` : ""}. Ask for: docket sheet, all filed documents, all orders, and transcripts if available. Request a response within 30 days.`;

    case "discrepancy_report":
      return `Write a discrepancy report letter from ${c.detaineeFullName} documenting inconsistencies or errors found in their detention or court records. If booking date was ${c.bookingDate || "unknown"} and release date was ${c.releaseDate || "unknown"}, document the actual days held versus official records. Note any discrepancies in charges, dates, or case information. Ask the relevant parties to correct the record. This is a documentation and notification letter, not a legal filing.`;

    default:
      return `Write a professional letter related to the detention of ${c.detaineeFullName}. Use plain language and keep it concise.`;
  }
}

export async function generateDetentionDocument(
  docType: string,
  detentionCase: DetentionCase
): Promise<string> {
  const response = await openai.chat.completions.create({
    model: "gpt-4o",
    messages: [
      { role: "system", content: getSystemPrompt(docType, detentionCase) },
      { role: "user",   content: getUserPrompt(docType, detentionCase) },
    ],
    temperature: 0.3,
    max_tokens: 1800,
  });

  return response.choices[0].message.content ?? "";
}
