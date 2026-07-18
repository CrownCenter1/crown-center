import { Router } from "express";
import { db } from "@workspace/db";
import { cartItemsTable, productsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";

const router = Router();

function getUserIdFromToken(token: string | undefined): number {
  if (!token) return 1;
  try {
    const decoded = Buffer.from(token.replace("Bearer ", ""), "base64").toString("utf-8");
    const userId = parseInt(decoded.split(":")[0]);
    return isNaN(userId) ? 1 : userId;
  } catch {
    return 1;
  }
}

async function getCartData(userId: number) {
  const items = await db.select().from(cartItemsTable).where(eq(cartItemsTable.userId, userId));
  const enriched = await Promise.all(items.map(async (item) => {
    const products = await db.select().from(productsTable).where(eq(productsTable.id, item.productId)).limit(1);
    const p = products[0];
    if (!p) return null;
    const product = {
      id: p.id, name: p.name, nameAr: p.nameAr, description: p.description, descriptionAr: p.descriptionAr,
      price: parseFloat(String(p.price)), originalPrice: p.originalPrice ? parseFloat(String(p.originalPrice)) : null,
      discountPercent: p.discountPercent, imageUrl: p.imageUrl, images: p.images, categoryId: p.categoryId,
      category: null, stock: p.stock, rating: parseFloat(String(p.rating)), reviewCount: p.reviewCount,
      isFeatured: p.isFeatured, isNew: p.isNew, brand: p.brand, createdAt: p.createdAt,
    };
    const subtotal = product.price * item.quantity;
    return { id: item.id, productId: item.productId, product, quantity: item.quantity, subtotal };
  }));
  const validItems = enriched.filter(Boolean) as NonNullable<typeof enriched[0]>[];
  const total = validItems.reduce((sum, i) => sum + i.subtotal, 0);
  return { items: validItems, total, itemCount: validItems.reduce((sum, i) => sum + i.quantity, 0) };
}

router.get("/", async (req, res) => {
  const userId = getUserIdFromToken(req.headers.authorization);
  res.json(await getCartData(userId));
});

router.post("/", async (req, res) => {
  const userId = getUserIdFromToken(req.headers.authorization);
  const { productId, quantity } = req.body;
  const existing = await db.select().from(cartItemsTable)
    .where(and(eq(cartItemsTable.userId, userId), eq(cartItemsTable.productId, productId))).limit(1);
  if (existing.length > 0) {
    await db.update(cartItemsTable).set({ quantity: existing[0].quantity + quantity })
      .where(eq(cartItemsTable.id, existing[0].id));
  } else {
    await db.insert(cartItemsTable).values({ userId, productId, quantity });
  }
  res.json(await getCartData(userId));
});

router.put("/:itemId", async (req, res) => {
  const userId = getUserIdFromToken(req.headers.authorization);
  const { quantity } = req.body;
  await db.update(cartItemsTable).set({ quantity }).where(eq(cartItemsTable.id, parseInt(req.params.itemId)));
  res.json(await getCartData(userId));
});

router.delete("/:itemId", async (req, res) => {
  const userId = getUserIdFromToken(req.headers.authorization);
  await db.delete(cartItemsTable).where(eq(cartItemsTable.id, parseInt(req.params.itemId)));
  res.json(await getCartData(userId));
});

router.delete("/", async (req, res) => {
  const userId = getUserIdFromToken(req.headers.authorization);
  await db.delete(cartItemsTable).where(eq(cartItemsTable.userId, userId));
  res.status(204).end();
});

export default router;
