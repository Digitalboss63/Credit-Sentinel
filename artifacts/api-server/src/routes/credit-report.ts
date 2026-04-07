import { Router, type IRouter } from "express";
import multer from "multer";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import { db, accountsTable, violationsTable, processStepsTable } from "@workspace/db";
import { AnalyzeCreditReportBody } from "@workspace/api-zod";
import { analyzeCreditReport } from "../lib/ai-analysis.js";
import { generateProcessSteps } from "../lib/process-steps-engine.js";

// ─── mammoth (CJS) ──────────────────────────────────────────────────────────
// createRequire from this module's path guarantees module.exports is returned
// directly, bypassing any ESM/CJS interop issues from dynamic import().
const _selfReq = createRequire(import.meta.url);
const mammothLib = _selfReq("mammoth") as {
  extractRawText: (opts: { buffer: Buffer }) => Promise<{ value: string }>;
};

// ─── pdfjs-dist resolution ──────────────────────────────────────────────────
// The built bundle runs from dist/ which has no node_modules of its own.
// pdf-parse IS a direct dependency of api-server (resolvable from pkgRoot).
// pdfjs-dist IS a dependency of pdf-parse (resolvable from pdf-parse's dir).
// We chain these to get pdfjs-dist's absolute legacy build path, then import
// via pathToFileURL so Node's ESM loader uses the absolute filesystem path
// rather than bare specifier resolution (which fails from dist/).
let _getDocument: ((opts: { data: Uint8Array; useSystemFonts?: boolean }) => { promise: Promise<any> }) | null = null;

async function getPdfjsGetDocument() {
  if (_getDocument) return _getDocument;

  // Go up one level from dist/index.mjs to reach the package root (artifacts/api-server/)
  const distDir = path.dirname(fileURLToPath(import.meta.url));
  const pkgRoot = path.resolve(distDir, "..");
  const pkgReq = createRequire(path.join(pkgRoot, "package.json"));

  // Resolve pdf-parse's CJS main — walks pkgRoot/node_modules → pnpm store
  const pdfParseMain = pkgReq.resolve("pdf-parse");
  const pdfParseDir = path.dirname(pdfParseMain);

  // Resolve pdfjs-dist by walking up from pdf-parse's CJS dir → pdf-parse/node_modules
  const ppReq = createRequire(path.join(pdfParseDir, "package.json"));
  const pdfjsMain = ppReq.resolve("pdfjs-dist");
  const pdfjsRoot = path.resolve(pdfjsMain, "../../");

  // Import the Node-compatible legacy build using its absolute file URL
  const legacyPath = path.join(pdfjsRoot, "legacy", "build", "pdf.mjs");
  const mod: any = await import(pathToFileURL(legacyPath).href);
  _getDocument = mod.getDocument;
  return _getDocument!;
}

// ─── PDF text extraction ────────────────────────────────────────────────────
async function extractPdfText(buffer: Buffer): Promise<string> {
  const getDocument = await getPdfjsGetDocument();
  const uint8 = new Uint8Array(buffer);
  const loadingTask = getDocument({ data: uint8, useSystemFonts: true });
  const pdf = await loadingTask.promise;
  let text = "";
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    text += content.items.map((item: any) => item.str ?? "").join(" ") + "\n";
  }
  await pdf.destroy();
  return text.trim();
}

const router: IRouter = Router();

// Allowlist of accepted MIME types for uploaded documents.
const ALLOWED_MIMETYPES = new Set([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/msword",
  "text/plain",
  "text/csv",
]);
const ALLOWED_EXTENSIONS = new Set(["pdf", "docx", "doc", "txt", "csv"]);

function fileFilter(_req: any, file: Express.Multer.File, cb: multer.FileFilterCallback) {
  const ext = file.originalname.split(".").pop()?.toLowerCase() ?? "";
  if (ALLOWED_MIMETYPES.has(file.mimetype) || ALLOWED_EXTENSIONS.has(ext)) {
    cb(null, true);
  } else {
    cb(new Error("Unsupported file type. Upload a PDF, DOCX, or TXT file."));
  }
}

// 20 MB limit — sufficient for any credit report, prevents payload DoS.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024, files: 1 },
  fileFilter,
});

async function extractTextFromFile(buffer: Buffer, mimetype: string, originalname: string): Promise<string> {
  const ext = originalname.split(".").pop()?.toLowerCase() ?? "";

  if (mimetype === "application/pdf" || ext === "pdf") {
    return await extractPdfText(buffer);
  }

  if (
    mimetype === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    ext === "docx"
  ) {
    const result = await mammothLib.extractRawText({ buffer });
    return result.value;
  }

  return buffer.toString("utf-8");
}

async function runAnalysisAndStore(reportText: string, clientName: string | null, state: string | null, log: any) {
  log.info({ reportLength: reportText.length }, "Starting credit report analysis");

  const analysis = await analyzeCreditReport(reportText, clientName, state);
  const createdAccounts = [];

  for (const extracted of analysis.accounts) {
    const [account] = await db.insert(accountsTable).values({
      creditorName: extracted.creditorName,
      accountNumber: extracted.accountNumber,
      balance: extracted.balance != null ? String(extracted.balance) : null,
      debtType: extracted.debtType,
      secured: extracted.secured,
      currentHolder: extracted.currentHolder,
      arbitrationClause: extracted.arbitrationClause,
      solStatus: extracted.solStatus,
      solExpiry: extracted.solExpiry,
      sevenYearDelete: extracted.sevenYearDelete,
      bureaus: extracted.bureaus,
      priority: extracted.priority,
      status: extracted.status,
      tilaViolation: extracted.tilaViolation,
      fcraViolation: extracted.fcraViolation,
      fdcpaViolation: extracted.fdcpaViolation,
      mlaNotes: extracted.mlaNotes,
      notes: extracted.notes,
    }).returning();

    if (extracted.violations && extracted.violations.length > 0) {
      await db.insert(violationsTable).values(
        extracted.violations.map((v) => ({
          accountId: account.id,
          statute: v.statute,
          violationType: v.violationType,
          description: v.description,
          severity: v.severity,
          actionRequired: v.actionRequired,
        }))
      );
    }

    const steps = generateProcessSteps({
      debtType: account.debtType,
      secured: account.secured,
      currentHolder: account.currentHolder,
      arbitrationClause: account.arbitrationClause,
      solStatus: account.solStatus,
      tilaViolation: account.tilaViolation,
      fcraViolation: account.fcraViolation,
      fdcpaViolation: account.fdcpaViolation,
      priority: account.priority,
    });

    if (steps.length > 0) {
      await db.insert(processStepsTable).values(
        steps.map((s) => ({ ...s, accountId: account.id }))
      );
    }

    createdAccounts.push({
      ...account,
      balance: account.balance ? parseFloat(String(account.balance)) : null,
      createdAt: account.createdAt.toISOString(),
      updatedAt: account.updatedAt.toISOString(),
    });
  }

  log.info({ accountsCreated: createdAccounts.length }, "Credit report analysis complete");

  return {
    clientName: analysis.clientName,
    state: analysis.state,
    accountsFound: analysis.accounts.length,
    accountsCreated: createdAccounts.length,
    summary: analysis.summary,
    accounts: createdAccounts,
  };
}

router.post("/credit-report/analyze", async (req, res): Promise<void> => {
  const parsed = AnalyzeCreditReportBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { reportText, clientName, state } = parsed.data;
  const result = await runAnalysisAndStore(reportText, clientName ?? null, state ?? null, req.log);
  res.json(result);
});

router.post("/credit-report/upload", upload.single("file"), async (req, res): Promise<void> => {
  if (!req.file) {
    res.status(400).json({ error: "No file uploaded." });
    return;
  }

  const { originalname, mimetype, buffer } = req.file;
  const clientName = typeof req.body.clientName === "string" ? req.body.clientName || null : null;
  const state = typeof req.body.state === "string" ? req.body.state || null : null;

  let reportText: string;
  try {
    reportText = await extractTextFromFile(buffer, mimetype, originalname);
  } catch (err: any) {
    req.log.error({ err }, "File text extraction failed");
    // Do not expose internal error details to the client.
    res.status(422).json({ error: "Could not extract text from the uploaded file. Ensure it is a valid PDF, DOCX, or TXT document." });
    return;
  }

  if (!reportText.trim()) {
    res.status(422).json({ error: "The file appears to be empty or unreadable." });
    return;
  }

  const result = await runAnalysisAndStore(reportText, clientName, state, req.log);
  res.json(result);
});

export default router;
