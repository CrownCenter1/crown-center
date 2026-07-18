import { Router } from "express";
import { db } from "@workspace/db";
import { wishlistTable, productsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";

const router = Router();

function getUserIdFromToken(token: string | undefined): number {
  if (!token) return 1;
  try {
    const decoded = Buffer.from(token.replace("Bearer ", ""), "base64").toString("utf-8");
    const userId = parseInt(decoded.split(":")[0]);
    return isNaN(userId) ? 1 : userId;
  } catch { return 1; }
}

router.get("/", async (req, res) => {
  const userId = getUserIdFromToken(req.headers.authorization);
  const items = await db.select().from(wishlistTable).where(eq(wishlistTable.userId, userId));
  const enriched = await Promise.all(items.map(async (item) => {
    const products = await db.select().from(productsTable).where(eq(productsTable.id, item.productId)).limit(1);
    const p = products[0];
    if (!p) return null;
    return {
      id: item.id, productId: item.productId, addedAt: item.addedAt,
      product: {
        id: p.id, name: p.name, nameAr: p.nameAr, description: p.description, descriptionAr: p.descriptionAr,
        price: parseFloat(String(p.price)), originalPrice: p.originalPrice ? parseFloat(String(p.originalPrice)) : null,
        discountPercent: p.discountPercent, imageUrl: p.imageUrl, images: p.images, categoryId: p.categoryId,
        category: null, stock: p.stock, rating: parseFloat(String(p.rating)), reviewCount: p.reviewCount,
        isFeatured: p.isFeatured, isNew: p.isNew, brand: p.brand, createdAt: p.createdAt,
      }
    };
  }));
  res.json(enriched.filter(Boolean));
});

router.post("/", async (req, res) => {
  const userId = getUserIdFromToken(req.headers.authorization);
  const { productId } = req.body;
  const existing = await db.select().from(wishlistTable)
    .where(and(eq(wishlistTable.userId, userId), eq(wishlistTable.productId, productId))).limit(1);
  if (existing.length > 0) {
    const item = existing[0];
    const products = await db.select().from(productsTable).where(eq(productsTable.id, item.productId)).limit(1);
    const p = products[0];
    res.json({ id: item.id, productId: item.productId, addedAt: item.addedAt, product: p ? {
      id: p.id, name: p.name, nameAr: p.nameAr, description: p.description, descriptionAr: p.descriptionAr,
      price: parseFloat(String(p.price)), originalPrice: p.originalPrice ? parseFloat(String(p.originalPrice)) : null,
      discountPercent: p.discountPercent, imageUrl: p.imageUrl, images: p.images, categoryId: p.categoryId,
      category: null, stock: p.stock, rating: parseFloat(String(p.rating)), reviewCount: p.reviewCount,
      isFeatured: p.isFeatured, isNew: p.isNew, brand: p.brand, createdAt: p.createdAt,
    } : null });
    return;
  }
  const [item] = await db.insert(wishlistTable).values({ userId, productId }).returning();
  const products = await db.select().from(productsTable).where(eq(productsTable.id, productId)).limit(1);
  const p = products[0];
  res.json({ id: item.id, productId: item.productId, addedAt: item.addedAt, product: p ? {
    id: p.id, name: p.name, nameAr: p.nameAr, description: p.description, descriptionAr: p.descriptionAr,
    price: parseFloat(String(p.price)), originalPrice: p.originalPrice ? parseFloat(String(p.originalPrice)) : null,
    discountPercent: p.discountPercent, imageUrl: p.imageUrl, images: p.images, categoryId: p.categoryId,
    category: null, stock: p.stock, rating: parseFloat(String(p.rating)), reviewCount: p.reviewCount,
    isFeatured: p.isFeatured, isNew: p.isNew, brand: p.brand, createdAt: p.createdAt,
  } : null });
});

router.delete("/:productId", async (req, res) => {
  const userId = getUserIdFromToken(req.headers.authorization);
  const productId = parseInt(req.params.productId);
  await db.delete(wishlistTable).where(and(eq(wishlistTable.userId, userId), eq(wishlistTable.productId, productId)));
  res.status(204).end();
});

export default router;
