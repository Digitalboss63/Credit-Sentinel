import { Router, type IRouter } from "express";
import { eq, and } from "drizzle-orm";
import { db, accountsTable, questionnaireAnswersTable } from "@workspace/db";
import { GetQuestionnaireParams, SubmitQuestionnaireBody, SubmitQuestionnaireParams } from "@workspace/api-zod";
import { generateQuestionnaire } from "../lib/questionnaire-engine.js";

const router: IRouter = Router();

router.get("/questionnaire/:accountId", async (req, res): Promise<void> => {
  const params = GetQuestionnaireParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [account] = await db.select().from(accountsTable).where(eq(accountsTable.id, params.data.accountId));
  if (!account) {
    res.status(404).json({ error: "Account not found" });
    return;
  }

  const questions = generateQuestionnaire({
    creditorName: account.creditorName,
    debtType: account.debtType,
    secured: account.secured,
    currentHolder: account.currentHolder,
    arbitrationClause: account.arbitrationClause,
    solStatus: account.solStatus,
    tilaViolation: account.tilaViolation,
    fcraViolation: account.fcraViolation,
    fdcpaViolation: account.fdcpaViolation,
    balance: account.balance ? parseFloat(String(account.balance)) : null,
  });

  // Load existing answers
  const savedAnswers = await db
    .select()
    .from(questionnaireAnswersTable)
    .where(eq(questionnaireAnswersTable.accountId, params.data.accountId));

  const answerMap = new Map(savedAnswers.map((a) => [a.questionId, a.answer]));

  const questionsWithAnswers = questions.map((q) => ({
    ...q,
    questionType: q.questionType.toUpperCase().replace("YES_NO", "YES_NO").replace("SELECT", "MULTIPLE_CHOICE"),
    options: q.options ? q.options.join(",") : null,
    answer: answerMap.get(q.id) ?? null,
  }));

  const completedAt = savedAnswers.length > 0
    ? savedAnswers.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())[0].updatedAt.toISOString()
    : null;

  res.json({
    accountId: account.id,
    creditorName: account.creditorName,
    questions: questionsWithAnswers,
    completedAt,
  });
});

router.post("/questionnaire/:accountId", async (req, res): Promise<void> => {
  const params = SubmitQuestionnaireParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = SubmitQuestionnaireBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [account] = await db.select().from(accountsTable).where(eq(accountsTable.id, params.data.accountId));
  if (!account) {
    res.status(404).json({ error: "Account not found" });
    return;
  }

  // Upsert answers
  const questions = generateQuestionnaire({
    creditorName: account.creditorName,
    debtType: account.debtType,
    secured: account.secured,
    currentHolder: account.currentHolder,
    arbitrationClause: account.arbitrationClause,
    solStatus: account.solStatus,
    tilaViolation: account.tilaViolation,
    fcraViolation: account.fcraViolation,
    fdcpaViolation: account.fdcpaViolation,
    balance: account.balance ? parseFloat(String(account.balance)) : null,
  });

  const questionMap = new Map(questions.map((q) => [q.id, q.questionText]));

  for (const answerItem of parsed.data.answers) {
    const questionText = questionMap.get(answerItem.questionId) ?? answerItem.questionId;

    const existing = await db
      .select()
      .from(questionnaireAnswersTable)
      .where(
        and(
          eq(questionnaireAnswersTable.accountId, params.data.accountId),
          eq(questionnaireAnswersTable.questionId, answerItem.questionId)
        )
      );

    if (existing.length > 0) {
      await db
        .update(questionnaireAnswersTable)
        .set({ answer: answerItem.answer })
        .where(
          and(
            eq(questionnaireAnswersTable.accountId, params.data.accountId),
            eq(questionnaireAnswersTable.questionId, answerItem.questionId)
          )
        );
    } else {
      await db.insert(questionnaireAnswersTable).values({
        accountId: params.data.accountId,
        questionId: answerItem.questionId,
        questionText,
        answer: answerItem.answer,
      });
    }
  }

  // Return updated questionnaire
  const savedAnswers = await db
    .select()
    .from(questionnaireAnswersTable)
    .where(eq(questionnaireAnswersTable.accountId, params.data.accountId));

  const answerMap = new Map(savedAnswers.map((a) => [a.questionId, a.answer]));

  const questionsWithAnswers = questions.map((q) => ({
    ...q,
    questionType: q.questionType.toUpperCase().replace("YES_NO", "YES_NO").replace("SELECT", "MULTIPLE_CHOICE"),
    options: q.options ? q.options.join(",") : null,
    answer: answerMap.get(q.id) ?? null,
  }));

  const completedAt = savedAnswers.length > 0
    ? savedAnswers.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())[0].updatedAt.toISOString()
    : null;

  res.json({
    accountId: account.id,
    creditorName: account.creditorName,
    questions: questionsWithAnswers,
    completedAt,
  });
});

export default router;
