import { Router } from "express";
import { db } from "@workspace/db";
import { categoriesTable, productCategoriesTable } from "@workspace/db";
import { eq, count, asc, sql } from "drizzle-orm";

const router = Router();

async function getCategoriesWithCount() {
  const rows = await db
    .select({
      id: categoriesTable.id,
      name: categoriesTable.name,
      nameAr: categoriesTable.nameAr,
      slug: categoriesTable.slug,
      icon: categoriesTable.icon,
      imageUrl: categoriesTable.imageUrl,
      sortOrder: categoriesTable.sortOrder,
      productCount: sql<number>`cast(count(${productCategoriesTable.productId}) as integer)`,
    })
    .from(categoriesTable)
    .leftJoin(productCategoriesTable, eq(productCategoriesTable.categoryId, categoriesTable.id))
    .groupBy(categoriesTable.id)
    .orderBy(asc(categoriesTable.sortOrder));
  return rows;
}

router.get("/", async (_req, res) => {
  const categories = await getCategoriesWithCount();
  res.json(categories);
});

router.post("/", async (req, res) => {
  const { name, nameAr, slug, icon, imageUrl } = req.body;
  const all = await db.select({ sortOrder: categoriesTable.sortOrder }).from(categoriesTable);
  const maxOrder = all.length > 0 ? Math.max(...all.map(c => c.sortOrder)) : 0;
  await db.insert(categoriesTable).values({ name: name || nameAr, nameAr, slug, icon: icon || "📦", imageUrl: imageUrl || "", sortOrder: maxOrder + 1 });
  const categories = await getCategoriesWithCount();
  const category = categories.find(c => c.slug === slug);
  res.status(201).json(category);
});

router.put("/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  const { name, nameAr, slug, icon, imageUrl } = req.body;
  const [updated] = await db.update(categoriesTable)
    .set({ name: name || nameAr, nameAr, slug, icon: icon || "📦", imageUrl: imageUrl || "" })
    .where(eq(categoriesTable.id, id))
    .returning();
  if (!updated) { res.status(404).json({ error: "not found" }); return; }
  const categories = await getCategoriesWithCount();
  const category = categories.find(c => c.id === id);
  res.json(category);
});

router.patch("/:id/reorder", async (req, res) => {
  const id = parseInt(req.params.id);
  const { direction } = req.body as { direction: "up" | "down" };
  const all = await db.select().from(categoriesTable).orderBy(asc(categoriesTable.sortOrder));
  const idx = all.findIndex(c => c.id === id);
  if (idx === -1) { res.status(404).json({ error: "not found" }); return; }
  const swapIdx = direction === "up" ? idx - 1 : idx + 1;
  if (swapIdx < 0 || swapIdx >= all.length) { res.json({ ok: true }); return; }
  const a = all[idx];
  const b = all[swapIdx];
  await db.update(categoriesTable).set({ sortOrder: b.sortOrder }).where(eq(categoriesTable.id, a.id));
  await db.update(categoriesTable).set({ sortOrder: a.sortOrder }).where(eq(categoriesTable.id, b.id));
  res.json({ ok: true });
});

router.delete("/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  const [{ total }] = await db.select({ total: count() }).from(productCategoriesTable).where(eq(productCategoriesTable.categoryId, id));
  if (total > 0) {
    res.status(400).json({ error: `يحتوي هذا القسم على ${total} منتج، انقل المنتجات أو احذفها أولاً` });
    return;
  }
  await db.delete(categoriesTable).where(eq(categoriesTable.id, id));
  res.json({ ok: true });
});

export default router;
