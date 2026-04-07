export interface Question {
  id: string;
  questionText: string;
  questionType: "yes_no" | "text" | "select" | "date";
  options?: string[];
  required: boolean;
}

interface AccountContext {
  creditorName: string;
  debtType: string;
  secured: boolean;
  currentHolder: string;
  arbitrationClause: boolean;
  solStatus: string;
  tilaViolation: boolean;
  fcraViolation: boolean;
  fdcpaViolation: boolean;
  balance: number | null;
}

export function generateQuestionnaire(account: AccountContext): Question[] {
  const questions: Question[] = [];

  // Universal questions — all accounts
  questions.push({
    id: "q_date_first_delinquent",
    questionText: "What was the date of the FIRST missed or late payment on this account?",
    questionType: "date",
    required: true,
  });

  questions.push({
    id: "q_last_payment_date",
    questionText: "When was the last payment made on this account (if any)?",
    questionType: "date",
    required: false,
  });

  questions.push({
    id: "q_received_written_notice",
    questionText: "Did you receive written notice of your rights under the FDCPA when the debt was first placed in collection?",
    questionType: "yes_no",
    required: true,
  });

  questions.push({
    id: "q_contacted_within_30_days",
    questionText: "Was this debt first placed in collection within the last 30 days?",
    questionType: "yes_no",
    required: true,
  });

  questions.push({
    id: "q_original_agreement_copy",
    questionText: "Do you have a copy of the original signed account agreement?",
    questionType: "yes_no",
    required: true,
  });

  questions.push({
    id: "q_original_creditor_name",
    questionText: "Who was the ORIGINAL creditor (before any sale or assignment)?",
    questionType: "text",
    required: true,
  });

  // Arbitration clause questions
  if (account.arbitrationClause) {
    questions.push({
      id: "q_arbitration_demand_filed",
      questionText: "Has a formal Demand for Arbitration been filed with AAA or JAMS for this account?",
      questionType: "yes_no",
      required: true,
    });

    questions.push({
      id: "q_adverse_action_imminent",
      questionText: "Is there any imminent adverse action (repossession, lawsuit, wage garnishment) threatened on this account?",
      questionType: "yes_no",
      required: true,
    });
  }

  // TILA violation questions
  if (account.tilaViolation || account.debtType !== "Medical") {
    questions.push({
      id: "q_tila_box_present",
      questionText: "Does your original loan/credit agreement contain a TILA disclosure box showing APR, Finance Charge, Amount Financed, and Total of Payments?",
      questionType: "yes_no",
      required: true,
    });

    questions.push({
      id: "q_insurance_fees_charged",
      questionText: "Were you charged any insurance fees, non-file insurance, credit insurance, or similar add-on product fees at origination?",
      questionType: "yes_no",
      required: true,
    });

    questions.push({
      id: "q_fees_in_finance_charge",
      questionText: "Were those insurance/add-on fees included in the disclosed Finance Charge and APR calculation?",
      questionType: "select",
      options: ["Yes — they were included", "No — they were NOT included (TILA violation)", "No insurance fees were charged", "Unknown — cannot verify"],
      required: true,
    });
  }

  // Secured debt questions
  if (account.secured) {
    questions.push({
      id: "q_security_interest_perfected",
      questionText: "Has the creditor's security interest been properly perfected (UCC filing for personal property, or recorded lien for real property)?",
      questionType: "yes_no",
      required: true,
    });

    questions.push({
      id: "q_title_held_by",
      questionText: "Who currently holds the vehicle title or deed/security instrument?",
      questionType: "text",
      required: true,
    });
  }

  // Title loan specific questions
  if (account.debtType === "Title Loan") {
    questions.push({
      id: "q_titlemax_insurance",
      questionText: "Did TitleMax / the lender charge you for any non-file insurance or title insurance product?",
      questionType: "yes_no",
      required: true,
    });

    questions.push({
      id: "q_military_status",
      questionText: "Were you or any household member on Active Duty military status at the time of the title loan?",
      questionType: "yes_no",
      required: true,
    });

    questions.push({
      id: "q_apr_rate",
      questionText: "What APR (Annual Percentage Rate) is stated on your title loan agreement?",
      questionType: "text",
      required: true,
    });
  }

  // Credit card specific
  if (account.debtType === "Credit Card") {
    questions.push({
      id: "q_over_limit_fees",
      questionText: "Were any over-limit fees, unauthorized fees, or undisclosed charges added to this account?",
      questionType: "yes_no",
      required: true,
    });

    questions.push({
      id: "q_interest_rate_changed",
      questionText: "Was the interest rate increased without proper advance written notice (at least 45 days)?",
      questionType: "yes_no",
      required: true,
    });
  }

  // Collection / Debt Buyer questions
  if (account.currentHolder.toLowerCase().includes("debt buyer") ||
    account.currentHolder.toLowerCase().includes("collection") ||
    account.currentHolder.toLowerCase().includes("midland") ||
    account.currentHolder.toLowerCase().includes("diversified") ||
    account.currentHolder.toLowerCase().includes("i.c. system") ||
    account.currentHolder.toLowerCase().includes("credit acceptance")) {
    questions.push({
      id: "q_debt_buyer_validation_sent",
      questionText: "Has an FDCPA Debt Validation Demand (§ 1692g) been sent to this collector via Certified/Registered Mail?",
      questionType: "yes_no",
      required: true,
    });

    questions.push({
      id: "q_collector_validated",
      questionText: "If a validation demand was sent, did the collector respond with proper validation?",
      questionType: "select",
      options: ["Yes — they provided full validation", "No — they did NOT validate (FDCPA violation)", "Partially — incomplete validation", "No demand was sent yet", "Demand sent but no response yet"],
      required: true,
    });

    questions.push({
      id: "q_harassment_occurred",
      questionText: "Has this collector engaged in any harassment, repeated calls, threatening language, or false representations?",
      questionType: "yes_no",
      required: true,
    });
  }

  // FCRA specific questions
  if (account.fcraViolation) {
    questions.push({
      id: "q_bureau_disputes_filed",
      questionText: "Have FCRA disputes been filed with the credit bureaus reporting this account?",
      questionType: "yes_no",
      required: true,
    });

    questions.push({
      id: "q_bureau_response",
      questionText: "If disputes were filed, what was the bureau's response?",
      questionType: "select",
      options: ["Deleted the account", "Verified and kept", "No response within 30 days (FCRA violation)", "No disputes filed yet"],
      required: true,
    });

    questions.push({
      id: "q_balance_growing_after_chargeoff",
      questionText: "Is the reported balance increasing after a charge-off date (balance growing on a charged-off account)?",
      questionType: "yes_no",
      required: true,
    });
  }

  // SOL-related questions
  if (account.solStatus === "Expired") {
    questions.push({
      id: "q_sol_new_activity",
      questionText: "Has the collector or creditor attempted to revive the SOL through any reaffirmation, new payment arrangement, or partial payment since the SOL expired?",
      questionType: "yes_no",
      required: true,
    });

    questions.push({
      id: "q_legal_action_threatened",
      questionText: "Has the creditor or collector threatened to sue or filed a lawsuit on this SOL-expired account?",
      questionType: "yes_no",
      required: true,
    });
  }

  // Promissory note / discharge process questions
  questions.push({
    id: "q_cfpb_complaint_filed",
    questionText: "Has a CFPB complaint been filed regarding this creditor at ConsumerFinance.gov?",
    questionType: "yes_no",
    required: true,
  });

  questions.push({
    id: "q_notice_dispute_sent",
    questionText: "Has a Notice of Dispute and Conditional Acceptance (Schauf Method) been sent via Registered Mail to this creditor?",
    questionType: "yes_no",
    required: true,
  });

  questions.push({
    id: "q_promissory_note_tendered",
    questionText: "Has a Private Promissory Note been tendered to this creditor's CFO/Trustee via Registered Mail?",
    questionType: "yes_no",
    required: true,
  });

  questions.push({
    id: "q_additional_context",
    questionText: "Provide any additional facts, communications, or circumstances relevant to this account that should be included in the dispute documents.",
    questionType: "text",
    required: false,
  });

  return questions;
}
