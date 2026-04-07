import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, agentProfilesTable } from "@workspace/db";

const router: IRouter = Router();

router.get("/settings/profile", async (_req, res): Promise<void> => {
  const [profile] = await db.select().from(agentProfilesTable).limit(1);

  if (!profile) {
    res.json({
      senderName: "",
      firmName: "",
      barNumber: "",
      address: "",
      city: "",
      state: "",
      zip: "",
      phone: "",
      email: "",
    });
    return;
  }

  res.json(profile);
});

router.put("/settings/profile", async (req, res): Promise<void> => {
  const { senderName, firmName, barNumber, address, city, state, zip, phone, email } = req.body;

  const [existing] = await db.select().from(agentProfilesTable).limit(1);

  if (!existing) {
    const [created] = await db.insert(agentProfilesTable).values({
      senderName: senderName ?? "",
      firmName: firmName ?? "",
      barNumber: barNumber ?? "",
      address: address ?? "",
      city: city ?? "",
      state: state ?? "",
      zip: zip ?? "",
      phone: phone ?? "",
      email: email ?? "",
    }).returning();
    res.json(created);
  } else {
    const [updated] = await db
      .update(agentProfilesTable)
      .set({
        senderName: senderName ?? "",
        firmName: firmName ?? "",
        barNumber: barNumber ?? "",
        address: address ?? "",
        city: city ?? "",
        state: state ?? "",
        zip: zip ?? "",
        phone: phone ?? "",
        email: email ?? "",
      })
      .where(eq(agentProfilesTable.id, existing.id))
      .returning();
    res.json(updated);
  }
});

export default router;
