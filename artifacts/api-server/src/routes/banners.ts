import { Router } from "express";
import { db } from "@workspace/db";
import { bannersTable } from "@workspace/db";
import { eq, asc } from "drizzle-orm";

const router = Router();

router.get("/", async (_req, res) => {
  const banners = await db
    .select()
    .from(bannersTable)
    .where(eq(bannersTable.isActive, true))
    .orderBy(asc(bannersTable.sortOrder));
  res.json(banners);
});

router.get("/all", async (_req, res) => {
  const banners = await db
    .select()
    .from(bannersTable)
    .orderBy(asc(bannersTable.sortOrder));
  res.json(banners);
});

router.post("/", async (req, res) => {
  const { title, subtitle, ctaText, ctaHref, imageUrl, sortOrder, isActive } = req.body;
  const [banner] = await db
    .insert(bannersTable)
    .values({ title, subtitle: subtitle ?? "", ctaText: ctaText ?? "تسوق الآن", ctaHref: ctaHref ?? "/products", imageUrl, sortOrder: sortOrder ?? 0, isActive: isActive ?? true })
    .returning();
  res.status(201).json(banner);
});

router.put("/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  const { title, subtitle, ctaText, ctaHref, imageUrl, sortOrder, isActive } = req.body;
  const [banner] = await db
    .update(bannersTable)
    .set({ title, subtitle, ctaText, ctaHref, imageUrl, sortOrder, isActive })
    .where(eq(bannersTable.id, id))
    .returning();
  if (!banner) { res.status(404).json({ error: "Banner not found" }); return; }
  res.json(banner);
});

router.delete("/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  await db.delete(bannersTable).where(eq(bannersTable.id, id));
  res.json({ success: true });
});

export default router;
