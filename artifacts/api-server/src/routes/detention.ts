import { Router, type IRouter, type Request, type Response } from "express";
import { eq, desc } from "drizzle-orm";
import {
  db,
  detentionCasesTable,
  detentionDocumentsTable,
  detentionMailLogsTable,
  detentionTimelineTable,
} from "@workspace/db";
import { generateDetentionDocument, DETENTION_DOC_LABELS } from "../lib/detention-document-generator.js";
import { exportToPdf } from "../lib/document-exporter.js";

const router: IRouter = Router();

function today(): string {
  return new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
}

async function addTimeline(caseId: number, eventType: string, description: string, documentId?: number) {
  await db.insert(detentionTimelineTable).values({
    caseId,
    eventDate: today(),
    eventType,
    description,
    documentId,
  });
}

// ── Cases ─────────────────────────────────────────────────────────────────

router.get("/detention/cases", async (_req, res): Promise<void> => {
  const cases = await db.select().from(detentionCasesTable).orderBy(desc(detentionCasesTable.createdAt));
  res.json(cases);
});

router.post("/detention/cases", async (req: Request, res: Response): Promise<void> => {
  const body = req.body;
  if (!body.detaineeFullName) {
    res.status(400).json({ error: "detaineeFullName is required" });
    return;
  }

  const daysHeld = body.bookingDate
    ? Math.floor((Date.now() - new Date(body.bookingDate).getTime()) / 86400000)
    : body.daysHeld ?? null;

  const patternFlag = daysHeld != null && daysHeld > 30 && !body.caseNumber;

  const [created] = await db.insert(detentionCasesTable).values({
    ...body,
    daysHeld,
    patternFlag,
  }).returning();

  await addTimeline(created.id, "case_opened", `Case opened for ${created.detaineeFullName}`);

  if (body.bookingDate) {
    await addTimeline(created.id, "booking", `Booked on ${body.bookingDate}`);
  }

  res.status(201).json(created);
});

router.get("/detention/cases/:id", async (req: Request, res: Response): Promise<void> => {
  const id = parseInt(req.params.id);
  const [c] = await db.select().from(detentionCasesTable).where(eq(detentionCasesTable.id, id));
  if (!c) { res.status(404).json({ error: "Case not found" }); return; }
  res.json(c);
});

router.put("/detention/cases/:id", async (req: Request, res: Response): Promise<void> => {
  const id = parseInt(req.params.id);
  const body = req.body;

  const daysHeld = body.bookingDate
    ? Math.floor((Date.now() - new Date(body.bookingDate).getTime()) / 86400000)
    : body.daysHeld ?? null;

  const patternFlag = daysHeld != null && daysHeld > 30 && !body.caseNumber;

  const [updated] = await db.update(detentionCasesTable)
    .set({ ...body, daysHeld, patternFlag, updatedAt: new Date() })
    .where(eq(detentionCasesTable.id, id))
    .returning();

  if (!updated) { res.status(404).json({ error: "Case not found" }); return; }
  res.json(updated);
});

router.delete("/detention/cases/:id", async (req: Request, res: Response): Promise<void> => {
  const id = parseInt(req.params.id);
  await db.delete(detentionCasesTable).where(eq(detentionCasesTable.id, id));
  res.json({ success: true });
});

// ── Documents ─────────────────────────────────────────────────────────────

router.get("/detention/cases/:id/documents", async (req: Request, res: Response): Promise<void> => {
  const caseId = parseInt(req.params.id);
  const docs = await db.select().from(detentionDocumentsTable)
    .where(eq(detentionDocumentsTable.caseId, caseId))
    .orderBy(desc(detentionDocumentsTable.createdAt));
  res.json(docs);
});

router.post("/detention/cases/:id/documents/generate", async (req: Request, res: Response): Promise<void> => {
  const caseId = parseInt(req.params.id);
  const { docType } = req.body;

  if (!docType || !DETENTION_DOC_LABELS[docType]) {
    res.status(400).json({ error: "Invalid docType" });
    return;
  }

  const [detentionCase] = await db.select().from(detentionCasesTable).where(eq(detentionCasesTable.id, caseId));
  if (!detentionCase) { res.status(404).json({ error: "Case not found" }); return; }

  const content = await generateDetentionDocument(docType, detentionCase);
  const docName = DETENTION_DOC_LABELS[docType];

  const [doc] = await db.insert(detentionDocumentsTable).values({
    caseId,
    docType,
    docName,
    content,
    path: docType.startsWith("family_") ? "outside" : docType.startsWith("records_") || docType === "discrepancy_report" ? "post_release" : "inside",
  }).returning();

  await addTimeline(caseId, "document_generated", `Generated: ${docName}`, doc.id);

  res.status(201).json(doc);
});

router.get("/detention/documents/:docId/download/pdf", async (req: Request, res: Response): Promise<void> => {
  const docId = parseInt(req.params.docId);
  const [doc] = await db.select().from(detentionDocumentsTable).where(eq(detentionDocumentsTable.id, docId));
  if (!doc) { res.status(404).json({ error: "Document not found" }); return; }

  const pdf = await exportToPdf(doc.docName, doc.docType, doc.content);
  const filename = `${doc.docName.replace(/[^a-zA-Z0-9]/g, "_")}.pdf`;

  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  res.send(pdf);
});

// ── Mail Logs ─────────────────────────────────────────────────────────────

router.get("/detention/cases/:id/mail-logs", async (req: Request, res: Response): Promise<void> => {
  const caseId = parseInt(req.params.id);
  const logs = await db.select().from(detentionMailLogsTable)
    .where(eq(detentionMailLogsTable.caseId, caseId))
    .orderBy(desc(detentionMailLogsTable.createdAt));
  res.json(logs);
});

router.post("/detention/cases/:id/mail-logs", async (req: Request, res: Response): Promise<void> => {
  const caseId = parseInt(req.params.id);
  const { docType, recipient, address, dateSent, deliveryMethod, trackingNumber, status, documentId } = req.body;

  if (!docType || !recipient || !dateSent || !deliveryMethod) {
    res.status(400).json({ error: "docType, recipient, dateSent, deliveryMethod are required" });
    return;
  }

  const [log] = await db.insert(detentionMailLogsTable).values({
    caseId, docType, recipient, address: address ?? "", dateSent,
    deliveryMethod, trackingNumber: trackingNumber ?? "", status: status ?? "sent",
    documentId: documentId ?? null,
  }).returning();

  const label = DETENTION_DOC_LABELS[docType] ?? docType;
  await addTimeline(caseId, "document_sent", `Sent "${label}" to ${recipient} via ${deliveryMethod}`, documentId);

  res.status(201).json(log);
});

router.patch("/detention/mail-logs/:logId/status", async (req: Request, res: Response): Promise<void> => {
  const logId = parseInt(req.params.logId);
  const { status } = req.body;
  const [log] = await db.update(detentionMailLogsTable).set({ status }).where(eq(detentionMailLogsTable.id, logId)).returning();
  if (!log) { res.status(404).json({ error: "Log not found" }); return; }

  const caseId = log.caseId;
  if (status === "no response") {
    await addTimeline(caseId, "no_response", `No response received for "${DETENTION_DOC_LABELS[log.docType] ?? log.docType}"`);
  } else if (status === "responded") {
    await addTimeline(caseId, "response_received", `Response received for "${DETENTION_DOC_LABELS[log.docType] ?? log.docType}"`);
  }

  res.json(log);
});

// ── Timeline ─────────────────────────────────────────────────────────────

router.get("/detention/cases/:id/timeline", async (req: Request, res: Response): Promise<void> => {
  const caseId = parseInt(req.params.id);
  const events = await db.select().from(detentionTimelineTable)
    .where(eq(detentionTimelineTable.caseId, caseId))
    .orderBy(detentionTimelineTable.createdAt);
  res.json(events);
});

// ── Next Action ───────────────────────────────────────────────────────────

router.get("/detention/cases/:id/next-step", async (req: Request, res: Response): Promise<void> => {
  const caseId = parseInt(req.params.id);

  const [c] = await db.select().from(detentionCasesTable).where(eq(detentionCasesTable.id, caseId));
  if (!c) { res.status(404).json({ error: "Case not found" }); return; }

  const docs = await db.select().from(detentionDocumentsTable).where(eq(detentionDocumentsTable.caseId, caseId));
  const mails = await db.select().from(detentionMailLogsTable).where(eq(detentionMailLogsTable.caseId, caseId));

  const sentTypes = new Set(mails.map(m => m.docType));
  const noResponses = mails.filter(m => m.status === "no response");

  const steps: { priority: number; action: string; docType?: string; reason: string }[] = [];

  // Released — suggest post-release steps
  if (c.releaseDate) {
    if (!sentTypes.has("records_request_jail")) {
      steps.push({ priority: 1, action: "Request jail records", docType: "records_request_jail", reason: "Post-release records help document your detention." });
    }
    if (!sentTypes.has("records_request_court")) {
      steps.push({ priority: 1, action: "Request court records", docType: "records_request_court", reason: "Get a full copy of your case file from the court." });
    }
    if (!sentTypes.has("discrepancy_report")) {
      steps.push({ priority: 2, action: "Write a discrepancy report", docType: "discrepancy_report", reason: "Document any errors or differences in your detention records." });
    }
    steps.push({ priority: 3, action: "Generate evidence packet", reason: "Build your full proof packet for complaints or future use." });
  } else {
    // Still detained
    if (!sentTypes.has("detention_notice") && !sentTypes.has("family_detention_notice")) {
      steps.push({ priority: 1, action: "Send a notice of detention", docType: "detention_notice", reason: "Put the facility and court on notice of your situation." });
    }
    if (!sentTypes.has("case_info_request") && !sentTypes.has("family_case_info_request")) {
      steps.push({ priority: 1, action: "Request case information from the court", docType: "case_info_request", reason: "Find out your case status and any hearing dates." });
    }
    if (noResponses.length > 0 && !sentTypes.has("detention_followup")) {
      steps.push({ priority: 1, action: "Send a follow-up notice", docType: "detention_followup", reason: `You have ${noResponses.length} unanswered letter(s). Follow up now.` });
    }
    if (c.patternFlag) {
      if (!sentTypes.has("habeas_simple")) {
        steps.push({ priority: 1, action: "File a simple habeas request", docType: "habeas_simple", reason: `You have been held ${c.daysHeld ?? "many"} days with no trial date. This is urgent.` });
      }
      if (!sentTypes.has("family_state_complaint")) {
        steps.push({ priority: 2, action: "File a state complaint", docType: "family_state_complaint", reason: "Escalate to the state attorney general about prolonged detention." });
      }
      if (!sentTypes.has("family_federal_complaint")) {
        steps.push({ priority: 2, action: "File a federal complaint", docType: "family_federal_complaint", reason: "Contact the DOJ about your civil rights." });
      }
      steps.push({ priority: 2, action: "Generate evidence packet", reason: "Build your proof before escalating further." });
    }
    if (docs.length > 2) {
      steps.push({ priority: 3, action: "Generate evidence packet", reason: "You have multiple documents — package them into a formal proof packet." });
    }
  }

  steps.sort((a, b) => a.priority - b.priority);

  res.json({
    nextSteps: steps.slice(0, 3),
    patternFlag: c.patternFlag,
    daysHeld: c.daysHeld,
    released: !!c.releaseDate,
    totalDocuments: docs.length,
    totalSent: mails.length,
    noResponses: noResponses.length,
  });
});

// ── Evidence Packet ───────────────────────────────────────────────────────

router.get("/detention/cases/:id/evidence-packet", async (req: Request, res: Response): Promise<void> => {
  const caseId = parseInt(req.params.id);
  const packetType = (req.query.type as string) ?? "full";

  const [c] = await db.select().from(detentionCasesTable).where(eq(detentionCasesTable.id, caseId));
  if (!c) { res.status(404).json({ error: "Case not found" }); return; }

  const docs = await db.select().from(detentionDocumentsTable)
    .where(eq(detentionDocumentsTable.caseId, caseId))
    .orderBy(detentionDocumentsTable.createdAt);

  const timeline = await db.select().from(detentionTimelineTable)
    .where(eq(detentionTimelineTable.caseId, caseId))
    .orderBy(detentionTimelineTable.createdAt);

  const mails = await db.select().from(detentionMailLogsTable)
    .where(eq(detentionMailLogsTable.caseId, caseId))
    .orderBy(detentionMailLogsTable.createdAt);

  // Build packet as plain text content → export as PDF
  const lines: string[] = [];
  const packetTitle = packetType === "detention" ? "DETENTION PACKET" :
                      packetType === "complaint" ? "COMPLAINT PACKET" : "FULL EVIDENCE PACKET";

  lines.push(`EVIDENCE PACKET — ${packetTitle}`);
  lines.push(`Prepared: ${today()}`);
  lines.push(`Case: ${c.detaineeFullName}${c.caseNumber ? ` | Case No. ${c.caseNumber}` : ""}`);
  lines.push(`Facility: ${c.facilityName || "Unknown"} | County: ${c.county || "Unknown"}`);
  lines.push("");

  lines.push("═══════════════════════════════════════");
  lines.push("SECTION 1 — CASE SUMMARY");
  lines.push("═══════════════════════════════════════");
  lines.push(`Detainee: ${c.detaineeFullName}`);
  if (c.mailingAddress) lines.push(`Address: ${c.mailingAddress}, ${c.city}, ${c.state} ${c.zip}`);
  if (c.facilityName) lines.push(`Facility: ${c.facilityName}`);
  if (c.county) lines.push(`County: ${c.county}`);
  if (c.bookingDate) lines.push(`Booking Date: ${c.bookingDate}`);
  if (c.releaseDate) lines.push(`Release Date: ${c.releaseDate}`);
  if (c.daysHeld != null) lines.push(`Days Held: ${c.daysHeld}`);
  if (c.caseNumber) lines.push(`Case Number: ${c.caseNumber}`);
  if (c.charges) lines.push(`Charges: ${c.charges}`);
  if (c.courtName) lines.push(`Court: ${c.courtName}`);
  if (c.patternFlag) lines.push("*** PATTERN FLAG: Long detention / no trial date detected ***");
  lines.push("");

  lines.push("═══════════════════════════════════════");
  lines.push("SECTION 2 — TIMELINE");
  lines.push("═══════════════════════════════════════");
  if (timeline.length === 0) {
    lines.push("No timeline events recorded.");
  } else {
    for (const e of timeline) {
      lines.push(`${e.eventDate} — ${e.description}`);
    }
  }
  lines.push("");

  lines.push("═══════════════════════════════════════");
  lines.push("SECTION 3 — DOCUMENTS SENT");
  lines.push("═══════════════════════════════════════");
  if (mails.length === 0) {
    lines.push("No documents logged as sent.");
  } else {
    for (const m of mails) {
      lines.push(`${m.dateSent} — ${DETENTION_DOC_LABELS[m.docType] ?? m.docType} → ${m.recipient} (${m.deliveryMethod}) | Status: ${m.status}${m.trackingNumber ? ` | Tracking: ${m.trackingNumber}` : ""}`);
    }
  }
  lines.push("");

  lines.push("═══════════════════════════════════════");
  lines.push("SECTION 4 — RESPONSES / NON-RESPONSES");
  lines.push("═══════════════════════════════════════");
  const noResp = mails.filter(m => m.status === "no response");
  const responded = mails.filter(m => m.status === "responded");
  if (noResp.length === 0 && responded.length === 0) {
    lines.push("No response status logged yet.");
  } else {
    for (const m of responded) lines.push(`RESPONDED — ${DETENTION_DOC_LABELS[m.docType] ?? m.docType} sent ${m.dateSent}`);
    for (const m of noResp) lines.push(`NO RESPONSE — ${DETENTION_DOC_LABELS[m.docType] ?? m.docType} sent ${m.dateSent} (${m.deliveryMethod})`);
  }
  lines.push("");

  lines.push("═══════════════════════════════════════");
  lines.push("SECTION 5 — GENERATED DOCUMENTS (EXHIBIT LIST)");
  lines.push("═══════════════════════════════════════");
  if (docs.length === 0) {
    lines.push("No documents generated.");
  } else {
    const alpha = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    docs.forEach((d, i) => {
      lines.push(`Exhibit ${alpha[i] || String(i + 1)} — ${d.docName} (Generated: ${new Date(d.createdAt).toLocaleDateString()})`);
    });
  }
  lines.push("");

  lines.push("═══════════════════════════════════════");
  lines.push("SECTION 6 — DISCREPANCY NOTES");
  lines.push("═══════════════════════════════════════");
  const hasDiscrepancy = c.daysHeld != null && c.daysHeld > 0;
  if (hasDiscrepancy) {
    lines.push(`Official booking date: ${c.bookingDate || "Not recorded"}`);
    lines.push(`Official release date: ${c.releaseDate || "Still detained"}`);
    lines.push(`Calculated days held: ${c.daysHeld}`);
    lines.push("If any official records show a different detention length, note the discrepancy below:");
    lines.push("_____________________________________________________________");
  } else {
    lines.push("No discrepancies identified at this time.");
  }
  lines.push("");
  lines.push("─────────────────────────────────────────────────────────────");
  lines.push(`This packet was prepared on ${today()} using Credit Sentinel.`);
  lines.push("It is a documentation and organizational tool, not a legal filing.");

  const content = lines.join("\n");
  const pdf = await exportToPdf(`${packetTitle} — ${c.detaineeFullName}`, packetTitle, content);
  const filename = `Evidence_Packet_${c.detaineeFullName.replace(/\s+/g, "_")}.pdf`;

  await addTimeline(caseId, "evidence_packet", `${packetTitle} generated`);

  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  res.send(pdf);
});

export default router;
