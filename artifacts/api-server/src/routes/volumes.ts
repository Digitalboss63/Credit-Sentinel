import { Router, type IRouter } from "express";
import { generateVolume5 } from "../lib/volume5-generator.js";

const router: IRouter = Router();

router.get("/volumes/v5/download", async (_req, res): Promise<void> => {
  try {
    const buffer = await generateVolume5();
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    res.setHeader("Content-Disposition", 'attachment; filename="Lamont_TransUnion_FinalPlan_Vol5.docx"');
    res.setHeader("Content-Length", buffer.length);
    res.end(buffer);
  } catch (err: any) {
    console.error("Volume V generation error:", err);
    res.status(500).json({ error: err?.message ?? "Failed to generate Volume V" });
  }
});

export default router;
