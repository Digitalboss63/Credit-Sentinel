import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  Table,
  TableRow,
  TableCell,
  AlignmentType,
  BorderStyle,
  WidthType,
  ShadingType,
  LevelFormat,
  PageBreak,
  HeadingLevel,
} from "docx";
import PDFDocument from "pdfkit";

// ─── helpers ───────────────────────────────────────────────────────────────

/** Strip markdown bold markers and return {text, bold} segments */
function parseInline(line: string): Array<{ text: string; bold: boolean }> {
  const parts: Array<{ text: string; bold: boolean }> = [];
  const regex = /\*\*(.+?)\*\*/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(line)) !== null) {
    if (m.index > last) parts.push({ text: line.slice(last, m.index), bold: false });
    parts.push({ text: m[1], bold: true });
    last = m.index + m[0].length;
  }
  if (last < line.length) parts.push({ text: line.slice(last), bold: false });
  return parts.length ? parts : [{ text: line, bold: false }];
}

/** Clean a line of markdown heading markers and bold markers */
function stripMarkdown(line: string): string {
  return line.replace(/^#{1,4}\s*/, "").replace(/\*\*/g, "").trim();
}

// ─── Mailing Record Block ──────────────────────────────────────────────────

/** Remove the text-version mailing block that the AI adds to the content */
function stripMailingBlock(content: string): string {
  return content
    .replace(/---MAILING RECORD---[\s\S]*?---END MAILING RECORD---\n*/gi, "")
    .replace(/^(Sent Via|Tracking No\.|Receipt No\.|Date Mailed):.*\n?/gim, "")
    .trimStart();
}

/** DOCX: bordered table block for certified/registered mail tracking */
function buildDocxMailingBlock(): (Table | Paragraph)[] {
  const noBorder = {
    top:    { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    left:   { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    right:  { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
  };

  function labelCell(text: string) {
    return new TableCell({
      width: { size: 2200, type: WidthType.DXA },
      borders: noBorder,
      margins: { top: 60, bottom: 60, left: 100, right: 60 },
      children: [new Paragraph({
        children: [new TextRun({ text, bold: true, size: 18, font: "Arial", color: "1F3864" })],
      })],
    });
  }

  function valueCell(placeholder: string) {
    return new TableCell({
      width: { size: 7160, type: WidthType.DXA },
      borders: {
        top:    { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
        left:   { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
        right:  { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
        bottom: { style: BorderStyle.SINGLE, size: 6, color: "1F3864" },
      },
      margins: { top: 60, bottom: 60, left: 60, right: 100 },
      children: [new Paragraph({
        children: [new TextRun({ text: placeholder, size: 18, font: "Arial", color: "AAAAAA" })],
      })],
    });
  }

  const table = new Table({
    width: { size: 9360, type: WidthType.DXA },
    borders: {
      top:         { style: BorderStyle.SINGLE, size: 8, color: "1F3864" },
      bottom:      { style: BorderStyle.SINGLE, size: 8, color: "1F3864" },
      left:        { style: BorderStyle.SINGLE, size: 8, color: "1F3864" },
      right:       { style: BorderStyle.SINGLE, size: 8, color: "1F3864" },
      insideH:     { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
      insideV:     { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    },
    rows: [
      // Header row
      new TableRow({
        children: [
          new TableCell({
            columnSpan: 2,
            shading: { type: ShadingType.CLEAR, fill: "E8F0FE" },
            borders: {
              top:    { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
              left:   { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
              right:  { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
              bottom: { style: BorderStyle.SINGLE, size: 4, color: "1F3864" },
            },
            margins: { top: 80, bottom: 80, left: 100, right: 100 },
            children: [new Paragraph({
              children: [
                new TextRun({ text: "MAILING RECORD  —  ", bold: true, size: 18, font: "Arial", color: "1F3864" }),
                new TextRun({ text: "[ ] Certified Mail     [ ] Registered Mail     [ ] First Class Mail", size: 18, font: "Arial", color: "000000" }),
              ],
            })],
          }),
        ],
      }),
      new TableRow({ children: [labelCell("Tracking No.:"),   valueCell("Write USPS certified / registered tracking number here")] }),
      new TableRow({ children: [labelCell("Receipt No.:"),    valueCell("Write return receipt confirmation number here")] }),
      new TableRow({ children: [labelCell("Date Mailed:"),    valueCell("Date letter was dropped at post office")] }),
    ],
  });

  return [
    table,
    new Paragraph({ children: [], spacing: { after: 200 } }),
  ];
}

// ─── DOCX export ────────────────────────────────────────────────────────────

function textRunsFromLine(line: string, overrides: { bold?: boolean; color?: string; size?: number } = {}): TextRun[] {
  const segments = parseInline(line);
  return segments.map(
    (s) =>
      new TextRun({
        text: s.text,
        bold: overrides.bold || s.bold,
        color: overrides.color || "000000",
        size: overrides.size || 22,
        font: "Arial",
      })
  );
}

function buildDocxParagraphs(content: string): Paragraph[] {
  const lines = content.split("\n");
  const paragraphs: Paragraph[] = [];

  for (const raw of lines) {
    const line = raw.trimEnd();

    // H1 ──────────────────────────────────────
    if (/^#{1}\s/.test(line)) {
      paragraphs.push(
        new Paragraph({
          children: [
            new TextRun({
              text: stripMarkdown(line),
              bold: true,
              color: "1F3864",
              size: 32,
              font: "Arial",
            }),
          ],
          border: {
            bottom: { style: BorderStyle.SINGLE, size: 6, color: "1F3864" },
          },
          spacing: { before: 360, after: 120 },
        })
      );
      continue;
    }

    // H2 ──────────────────────────────────────
    if (/^#{2}\s/.test(line)) {
      paragraphs.push(
        new Paragraph({
          children: [
            new TextRun({
              text: stripMarkdown(line),
              bold: true,
              color: "2E4057",
              size: 26,
              font: "Arial",
            }),
          ],
          spacing: { before: 280, after: 80 },
        })
      );
      continue;
    }

    // H3/H4 ───────────────────────────────────
    if (/^#{3,4}\s/.test(line)) {
      paragraphs.push(
        new Paragraph({
          children: [
            new TextRun({
              text: stripMarkdown(line),
              bold: true,
              color: "C00000",
              size: 22,
              font: "Arial",
            }),
          ],
          spacing: { before: 200, after: 60 },
          border: {
            left: { style: BorderStyle.THICK, size: 6, color: "C00000" },
          },
          indent: { left: 200 },
        })
      );
      continue;
    }

    // Bullet / numbered list items ─────────────
    if (/^(\d+\.|[-*•])\s/.test(line.trimStart())) {
      const text = line.replace(/^(\d+\.|[-*•])\s/, "").trim();
      paragraphs.push(
        new Paragraph({
          children: textRunsFromLine(text, { size: 22 }),
          numbering: { reference: "bullets", level: 0 },
          spacing: { after: 60 },
        })
      );
      continue;
    }

    // Horizontal rule ──────────────────────────
    if (/^---+$/.test(line.trim())) {
      paragraphs.push(
        new Paragraph({
          children: [],
          border: {
            bottom: { style: BorderStyle.SINGLE, size: 4, color: "CCCCCC" },
          },
          spacing: { before: 120, after: 120 },
        })
      );
      continue;
    }

    // Empty line ───────────────────────────────
    if (line.trim() === "") {
      paragraphs.push(new Paragraph({ children: [], spacing: { after: 80 } }));
      continue;
    }

    // Regular body text (may have bold inline) ─
    paragraphs.push(
      new Paragraph({
        children: textRunsFromLine(line, { size: 22 }),
        spacing: { after: 80 },
      })
    );
  }

  return paragraphs;
}

export async function exportToDocx(
  documentName: string,
  documentType: string,
  content: string
): Promise<Buffer> {
  const doc = new Document({
    title: documentName,
    description: documentType,
    styles: {
      paragraphStyles: [],
    },
    numbering: {
      config: [
        {
          reference: "bullets",
          levels: [
            {
              level: 0,
              format: LevelFormat.BULLET,
              text: "\u2022",
              alignment: AlignmentType.LEFT,
              style: {
                paragraph: {
                  indent: { left: 720, hanging: 360 },
                },
              },
            },
          ],
        },
      ],
    },
    sections: [
      {
        properties: {
          page: {
            size: { width: 12240, height: 15840 },
            margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 },
          },
        },
        children: [
          ...buildDocxMailingBlock(),
          ...buildDocxParagraphs(stripMailingBlock(content)),
        ],
      },
    ],
  });

  return Packer.toBuffer(doc);
}

// ─── PDF export ─────────────────────────────────────────────────────────────

export async function exportToPdf(
  documentName: string,
  documentType: string,
  content: string
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    const doc = new PDFDocument({
      size: "LETTER",
      margins: { top: 72, bottom: 72, left: 72, right: 72 },
      info: {
        Title: documentName,
        Subject: documentType,
        Author: "Credit Sentinel",
        Creator: "Credit Sentinel Legal Platform",
      },
    });

    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const pageW = 612 - 144; // letter width minus margins = 468
    const NAV = "#1F3864";
    const RED = "#C00000";

    // ── Mailing Record Box ──────────────────────────────────────────────────
    const boxX = 72;
    const boxW = 468;
    const boxTop = doc.y;

    // Navy outer border top line
    doc.rect(boxX, boxTop, boxW, 108).stroke(NAV);

    // Light blue header band
    doc.rect(boxX + 0.5, boxTop + 0.5, boxW - 1, 22).fill("#E8F0FE").stroke("#E8F0FE");

    // Header text
    doc
      .font("Helvetica-Bold").fontSize(9).fillColor(NAV)
      .text("MAILING RECORD", boxX + 8, boxTop + 7, { continued: true })
      .font("Helvetica").fillColor("#000000")
      .text("        [ ] Certified Mail          [ ] Registered Mail          [ ] First Class Mail", {
        width: boxW - 16,
      });

    // Divider under header
    doc.moveTo(boxX, boxTop + 23).lineTo(boxX + boxW, boxTop + 23).stroke(NAV);

    // Three fill rows
    const rows = [
      { label: "Tracking No.:", y: boxTop + 28 },
      { label: "Receipt No.:",  y: boxTop + 55 },
      { label: "Date Mailed:",  y: boxTop + 82 },
    ];
    for (const row of rows) {
      doc.font("Helvetica-Bold").fontSize(8.5).fillColor(NAV)
        .text(row.label, boxX + 8, row.y + 2, { width: 80 });
      // Underline for writing
      doc.moveTo(boxX + 92, row.y + 14).lineTo(boxX + boxW - 8, row.y + 14)
        .lineWidth(0.5).stroke("#888888");
    }

    doc.y = boxTop + 116;
    // ── End Mailing Record Box ───────────────────────────────────────────────

    doc.moveDown(0.6);

    const cleanContent = stripMailingBlock(content);
    const lines = cleanContent.split("\n");

    for (const raw of lines) {
      const line = raw.trimEnd();

      // H1
      if (/^#{1}\s/.test(line)) {
        const text = stripMarkdown(line);
        if (doc.y > 680) doc.addPage();
        doc
          .moveDown(0.5)
          .font("Helvetica-Bold")
          .fontSize(16)
          .fillColor(NAV)
          .text(text, { width: pageW })
          .moveDown(0.15);
        doc
          .strokeColor(NAV)
          .lineWidth(0.75)
          .moveTo(72, doc.y)
          .lineTo(540, doc.y)
          .stroke();
        doc.moveDown(0.4);
        continue;
      }

      // H2
      if (/^#{2}\s/.test(line)) {
        if (doc.y > 680) doc.addPage();
        doc
          .moveDown(0.4)
          .font("Helvetica-Bold")
          .fontSize(13)
          .fillColor("#2E4057")
          .text(stripMarkdown(line), { width: pageW })
          .moveDown(0.2);
        continue;
      }

      // H3/H4
      if (/^#{3,4}\s/.test(line)) {
        if (doc.y > 680) doc.addPage();
        doc
          .moveDown(0.3)
          .font("Helvetica-Bold")
          .fontSize(11)
          .fillColor(RED)
          .text(stripMarkdown(line), { width: pageW, indent: 12 })
          .moveDown(0.15);
        continue;
      }

      // Horizontal rule
      if (/^---+$/.test(line.trim())) {
        doc.moveDown(0.3);
        doc
          .strokeColor("#CCCCCC")
          .lineWidth(0.5)
          .moveTo(72, doc.y)
          .lineTo(540, doc.y)
          .stroke();
        doc.moveDown(0.3);
        continue;
      }

      // Empty line
      if (line.trim() === "") {
        doc.moveDown(0.4);
        continue;
      }

      // Bullet / numbered
      if (/^(\d+\.|[-*•])\s/.test(line.trimStart())) {
        const text = line.replace(/^(\d+\.|[-*•])\s/, "").replace(/\*\*/g, "").trim();
        if (doc.y > 700) doc.addPage();
        doc
          .font("Helvetica")
          .fontSize(10)
          .fillColor("#000000")
          .text(`• ${text}`, 84, doc.y, { width: pageW - 12 });
        continue;
      }

      // Regular text — handle inline bold
      if (doc.y > 700) doc.addPage();
      const segments = parseInline(line);
      // pdfkit doesn't natively support inline bold mid-paragraph,
      // so we render each segment sequentially on the same line
      let x = 72;
      const y = doc.y;
      let continued = false;
      for (let i = 0; i < segments.length; i++) {
        const seg = segments[i];
        const isLast = i === segments.length - 1;
        doc
          .font(seg.bold ? "Helvetica-Bold" : "Helvetica")
          .fontSize(10)
          .fillColor("#000000");
        if (i === 0) {
          doc.text(seg.text, x, y, { continued: !isLast, width: pageW });
        } else {
          doc.text(seg.text, { continued: !isLast, width: pageW });
        }
        continued = !isLast;
      }
      if (!continued) doc.moveDown(0.1);
    }

    doc.end();
  });
}
