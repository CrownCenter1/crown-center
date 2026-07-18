import { Router } from "express";
import { db } from "@workspace/db";
import { subcategoriesTable } from "@workspace/db";
import { eq, asc } from "drizzle-orm";

const router = Router();

router.get("/", async (req, res) => {
  const categoryId = req.query.categoryId ? parseInt(String(req.query.categoryId)) : null;
  if (categoryId) {
    const results = await db
      .select()
      .from(subcategoriesTable)
      .where(eq(subcategoriesTable.categoryId, categoryId))
      .orderBy(asc(subcategoriesTable.sortOrder));
    res.json(results);
    return;
  }
  const results = await db.select().from(subcategoriesTable).orderBy(asc(subcategoriesTable.sortOrder));
  res.json(results);
});

router.post("/", async (req, res) => {
  const { name, nameAr, slug, categoryId, imageUrl } = req.body;
  if (!nameAr || !slug || !categoryId) {
    res.status(400).json({ error: "nameAr, slug, categoryId مطلوبة" });
    return;
  }
  const all = await db
    .select({ sortOrder: subcategoriesTable.sortOrder })
    .from(subcategoriesTable)
    .where(eq(subcategoriesTable.categoryId, categoryId));
  const maxOrder = all.length > 0 ? Math.max(...all.map(s => s.sortOrder)) : 0;
  const [created] = await db
    .insert(subcategoriesTable)
    .values({ name: name || nameAr, nameAr, slug, categoryId, imageUrl: imageUrl || "", sortOrder: maxOrder + 1 })
    .returning();
  res.status(201).json(created);
});

router.put("/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  const { name, nameAr, slug, imageUrl } = req.body;
  const [updated] = await db
    .update(subcategoriesTable)
    .set({ name: name || nameAr, nameAr, slug, imageUrl: imageUrl || "" })
    .where(eq(subcategoriesTable.id, id))
    .returning();
  if (!updated) { res.status(404).json({ error: "not found" }); return; }
  res.json(updated);
});

router.patch("/:id/reorder", async (req, res) => {
  const id = parseInt(req.params.id);
  const { direction } = req.body as { direction: "up" | "down" };
  const rows = await db.select().from(subcategoriesTable).where(eq(subcategoriesTable.id, id)).limit(1);
  if (!rows[0]) { res.status(404).json({ error: "not found" }); return; }
  const all = await db
    .select()
    .from(subcategoriesTable)
    .where(eq(subcategoriesTable.categoryId, rows[0].categoryId))
    .orderBy(asc(subcategoriesTable.sortOrder));
  const idx = all.findIndex(s => s.id === id);
  const swapIdx = direction === "up" ? idx - 1 : idx + 1;
  if (swapIdx < 0 || swapIdx >= all.length) { res.json({ ok: true }); return; }
  const a = all[idx];
  const b = all[swapIdx];
  await db.update(subcategoriesTable).set({ sortOrder: b.sortOrder }).where(eq(subcategoriesTable.id, a.id));
  await db.update(subcategoriesTable).set({ sortOrder: a.sortOrder }).where(eq(subcategoriesTable.id, b.id));
  res.json({ ok: true });
});

router.delete("/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  await db.delete(subcategoriesTable).where(eq(subcategoriesTable.id, id));
  res.json({ ok: true });
});

export default router;
