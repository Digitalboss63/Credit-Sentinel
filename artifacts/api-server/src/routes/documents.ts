import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, accountsTable, documentsTable, questionnaireAnswersTable, agentProfilesTable } from "@workspace/db";
import {
  GenerateDocumentBody,
  GetDocumentParams,
  DeleteDocumentParams,
} from "@workspace/api-zod";
import { generateLegalDocument, type DocumentType } from "../lib/document-generator.js";
import { exportToDocx, exportToPdf } from "../lib/document-exporter.js";

const router: IRouter = Router();

router.get("/documents", async (_req, res): Promise<void> => {
  const docs = await db.select().from(documentsTable).orderBy(documentsTable.createdAt);
  res.json(docs.map((d) => ({
    ...d,
    createdAt: d.createdAt.toISOString(),
  })));
});

router.post("/documents/generate", async (req, res): Promise<void> => {
  const parsed = GenerateDocumentBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { accountId, documentType, additionalContext } = parsed.data;

  const [account] = await db.select().from(accountsTable).where(eq(accountsTable.id, accountId));
  if (!account) {
    res.status(404).json({ error: "Account not found" });
    return;
  }

  // Load questionnaire answers for context
  const savedAnswers = await db
    .select()
    .from(questionnaireAnswersTable)
    .where(eq(questionnaireAnswersTable.accountId, accountId));

  const answers: Record<string, string> = {};
  for (const a of savedAnswers) {
    answers[a.questionId] = a.answer;
  }

  // Load agent profile for auto-filling sender info
  const [agentProfile] = await db.select().from(agentProfilesTable).limit(1);

  req.log.info({ accountId, documentType }, "Generating legal document");

  const content = await generateLegalDocument(
    documentType as DocumentType,
    {
      creditorName: account.creditorName,
      accountNumber: account.accountNumber,
      balance: account.balance ? parseFloat(String(account.balance)) : null,
      debtType: account.debtType,
      currentHolder: account.currentHolder,
      solStatus: account.solStatus,
      tilaViolation: account.tilaViolation,
      fcraViolation: account.fcraViolation,
      fdcpaViolation: account.fdcpaViolation,
      arbitrationClause: account.arbitrationClause,
      bureaus: account.bureaus,
      notes: account.notes,
    },
    answers,
    additionalContext ?? null,
    agentProfile ?? null
  );

  const documentName = `${documentType} — ${account.creditorName} #${account.accountNumber}`;

  const [doc] = await db.insert(documentsTable).values({
    accountId,
    documentType,
    documentName,
    content,
    status: "Generated",
  }).returning();

  res.status(201).json({
    ...doc,
    createdAt: doc.createdAt.toISOString(),
  });
});

// ── Download as DOCX ──────────────────────────────────────────────────────
router.get("/documents/:id/download/docx", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const [doc] = await db.select().from(documentsTable).where(eq(documentsTable.id, id));
  if (!doc) { res.status(404).json({ error: "Document not found" }); return; }

  try {
    const buffer = await exportToDocx(doc.documentName, doc.documentType, doc.content);
    const filename = `${doc.documentName.replace(/[^a-zA-Z0-9\s-]/g, "").trim().replace(/\s+/g, "_")}.docx`;
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    res.send(buffer);
  } catch (err) {
    req.log.error(err, "DOCX export failed");
    res.status(500).json({ error: "Failed to generate DOCX" });
  }
});

// ── Download as PDF ───────────────────────────────────────────────────────
router.get("/documents/:id/download/pdf", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const [doc] = await db.select().from(documentsTable).where(eq(documentsTable.id, id));
  if (!doc) { res.status(404).json({ error: "Document not found" }); return; }

  try {
    const buffer = await exportToPdf(doc.documentName, doc.documentType, doc.content);
    const filename = `${doc.documentName.replace(/[^a-zA-Z0-9\s-]/g, "").trim().replace(/\s+/g, "_")}.pdf`;
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.setHeader("Content-Type", "application/pdf");
    res.send(buffer);
  } catch (err) {
    req.log.error(err, "PDF export failed");
    res.status(500).json({ error: "Failed to generate PDF" });
  }
});

// ── Get document by id ────────────────────────────────────────────────────
router.get("/documents/:id", async (req, res): Promise<void> => {
  const params = GetDocumentParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [doc] = await db.select().from(documentsTable).where(eq(documentsTable.id, params.data.id));
  if (!doc) {
    res.status(404).json({ error: "Document not found" });
    return;
  }

  res.json({
    ...doc,
    createdAt: doc.createdAt.toISOString(),
  });
});

router.delete("/documents/:id", async (req, res): Promise<void> => {
  const params = DeleteDocumentParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [doc] = await db.delete(documentsTable).where(eq(documentsTable.id, params.data.id)).returning();
  if (!doc) {
    res.status(404).json({ error: "Document not found" });
    return;
  }

  res.sendStatus(204);
});

export default router;
