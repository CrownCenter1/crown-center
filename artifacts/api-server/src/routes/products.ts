import { Router } from "express";
import { db } from "@workspace/db";
import { productsTable, categoriesTable, cartItemsTable, wishlistTable, orderItemsTable, reviewsTable, productCategoriesTable } from "@workspace/db";
import { eq, ilike, gte, lte, and, desc, asc, sql, inArray, isNull, isNotNull, lt } from "drizzle-orm";
import { logActivity } from "../lib/activityLog";
import { searchPhoneImage } from "../lib/imageSearch";

const router = Router();

const TRASH_EXPIRY_DAYS = 7;
const notDeleted = isNull(productsTable.deletedAt);

type CatRow = typeof categoriesTable.$inferSelect;

function formatProduct(
  p: Record<string, unknown>,
  categoryIds: number[] = [],
  cats: CatRow[] = []
) {
  const primaryCatId = categoryIds[0] ?? (p.categoryId as number) ?? (p.category_id as number);
  return {
    id: p.id,
    name: p.name,
    nameAr: p.nameAr ?? p.name_ar,
    description: p.description,
    descriptionAr: p.descriptionAr ?? p.description_ar,
    price: parseFloat(String(p.price)),
    originalPrice: p.originalPrice != null ? parseFloat(String(p.originalPrice)) : (p.original_price != null ? parseFloat(String(p.original_price)) : null),
    discountPercent: p.discountPercent ?? p.discount_percent ?? null,
    imageUrl: p.imageUrl ?? p.image_url,
    images: p.images ?? [],
    categoryId: primaryCatId,
    categoryIds,
    category: cats[0] ? fmtCat(cats[0]) : null,
    categories: cats.map(fmtCat),
    stock: p.stock,
    rating: parseFloat(String(p.rating ?? 0)),
    reviewCount: dynamicReviewCount(Number(p.reviewCount ?? p.review_count ?? 0)),
    isFeatured: p.isFeatured ?? p.is_featured,
    isNew: p.isNew ?? p.is_new,
    badge: p.badge ?? null,
    brand: p.brand,
    wholesalePrice: p.wholesalePrice != null ? parseFloat(String(p.wholesalePrice)) : (p.wholesale_price != null ? parseFloat(String(p.wholesale_price)) : null),
    subcategoryId: (p.subcategoryId as number | null) ?? (p.subcategory_id as number | null) ?? null,
    createdAt: p.createdAt ?? p.created_at,
    deletedAt: p.deletedAt ?? p.deleted_at ?? null,
  };
}

function fmtCat(c: CatRow) {
  return { id: c.id, name: c.name, nameAr: c.nameAr, slug: c.slug, icon: c.icon, imageUrl: c.imageUrl, productCount: c.productCount };
}

function dynamicReviewCount(stored: number): number {
  if (stored === 0) return 0;
  const ref = new Date("2026-05-25").getTime();
  const weeks = Math.max(0, Math.floor((Date.now() - ref) / (7 * 24 * 60 * 60 * 1000)));
  return stored + weeks * 5;
}

async function getProductCategoryData(productIds: number[]): Promise<{ categoryIdsMap: Map<number, number[]>; categoriesMap: Map<number, CatRow[]> }> {
  if (productIds.length === 0) return { categoryIdsMap: new Map(), categoriesMap: new Map() };
  const junctionRows = await db.select().from(productCategoriesTable).where(inArray(productCategoriesTable.productId, productIds));
  const catIdSet = [...new Set(junctionRows.map(r => r.categoryId))];
  const cats = catIdSet.length > 0 ? await db.select().from(categoriesTable).where(inArray(categoriesTable.id, catIdSet)) : [];
  const catsById = new Map(cats.map(c => [c.id, c]));
  const categoryIdsMap = new Map<number, number[]>();
  const categoriesMap = new Map<number, CatRow[]>();
  for (const row of junctionRows) {
    if (!categoryIdsMap.has(row.productId)) {
      categoryIdsMap.set(row.productId, []);
      categoriesMap.set(row.productId, []);
    }
    categoryIdsMap.get(row.productId)!.push(row.categoryId);
    const cat = catsById.get(row.categoryId);
    if (cat) categoriesMap.get(row.productId)!.push(cat);
  }
  return { categoryIdsMap, categoriesMap };
}

async function syncProductCategories(productId: number, categoryIds: number[]) {
  await db.delete(productCategoriesTable).where(eq(productCategoriesTable.productId, productId));
  if (categoryIds.length > 0) {
    await db.insert(productCategoriesTable).values(categoryIds.map(categoryId => ({ productId, categoryId })));
  }
}

type ProductRow = typeof productsTable.$inferSelect;

function dailyShuffle(items: ProductRow[], seedExtra = 0): ProductRow[] {
  const today = new Date().toISOString().slice(0, 10);
  let seed = [...today].reduce((acc, c) => acc + c.charCodeAt(0), 0) + seedExtra;
  function rand() {
    seed = (seed * 1664525 + 1013904223) & 0xffffffff;
    return Math.abs(seed) / 0x7fffffff;
  }
  return [...items].sort(() => rand() - 0.5);
}

// ─── Trash routes (must come before /:id) ────────────────────────────────────

/** List all soft-deleted products */
router.get("/trash", async (_req, res) => {
  const products = await db.select().from(productsTable)
    .where(isNotNull(productsTable.deletedAt))
    .orderBy(desc(productsTable.deletedAt));
  const ids = products.map(p => p.id);
  const { categoryIdsMap, categoriesMap } = await getProductCategoryData(ids);
  res.json(products.map(p => formatProduct(p as unknown as Record<string, unknown>, categoryIdsMap.get(p.id) ?? [], categoriesMap.get(p.id) ?? [])));
});

/** Restore a single product from trash */
router.post("/trash/restore/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  const [product] = await db.update(productsTable)
    .set({ deletedAt: null })
    .where(and(eq(productsTable.id, id), isNotNull(productsTable.deletedAt)))
    .returning();
  if (!product) { res.status(404).json({ error: "المنتج غير موجود في سلة المحذوفات" }); return; }
  logActivity(req.headers.authorization, "استرداد منتج", `تم استرداد منتج: ${product.nameAr}`, "product", id).catch(() => {});
  res.json({ restored: 1 });
});

/** Restore multiple products from trash */
router.post("/trash/restore-bulk", async (req, res) => {
  const { ids } = req.body as { ids: number[] };
  if (!Array.isArray(ids) || ids.length === 0) { res.status(400).json({ error: "ids required" }); return; }
  await db.update(productsTable).set({ deletedAt: null }).where(and(inArray(productsTable.id, ids), isNotNull(productsTable.deletedAt)));
  logActivity(req.headers.authorization, "استرداد جماعي", `تم استرداد ${ids.length} منتج من سلة المحذوفات`, "product").catch(() => {});
  res.json({ restored: ids.length });
});

/** Permanently delete a single product from trash */
router.delete("/trash/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  const existing = await db.select().from(productsTable).where(and(eq(productsTable.id, id), isNotNull(productsTable.deletedAt))).limit(1);
  if (existing.length === 0) { res.status(404).json({ error: "المنتج غير موجود في سلة المحذوفات" }); return; }
  const productName = existing[0].nameAr;
  await db.delete(reviewsTable).where(eq(reviewsTable.productId, id));
  await db.delete(cartItemsTable).where(eq(cartItemsTable.productId, id));
  await db.delete(wishlistTable).where(eq(wishlistTable.productId, id));
  await db.update(orderItemsTable).set({ productId: null }).where(eq(orderItemsTable.productId, id));
  await db.delete(productCategoriesTable).where(eq(productCategoriesTable.productId, id));
  await db.delete(productsTable).where(eq(productsTable.id, id));
  logActivity(req.headers.authorization, "حذف نهائي", `تم حذف نهائي للمنتج: ${productName}`, "product", id).catch(() => {});
  res.status(204).end();
});

/** Permanently delete all items older than 7 days + purge all expired */
router.delete("/trash/empty", async (req, res) => {
  const expiredCutoff = new Date(Date.now() - TRASH_EXPIRY_DAYS * 24 * 60 * 60 * 1000);
  const expired = await db.select({ id: productsTable.id }).from(productsTable)
    .where(and(isNotNull(productsTable.deletedAt), lt(productsTable.deletedAt, expiredCutoff)));
  const ids = expired.map(r => r.id);
  if (ids.length > 0) {
    await db.delete(reviewsTable).where(inArray(reviewsTable.productId, ids));
    await db.delete(cartItemsTable).where(inArray(cartItemsTable.productId, ids));
    await db.delete(wishlistTable).where(inArray(wishlistTable.productId, ids));
    await db.update(orderItemsTable).set({ productId: null }).where(inArray(orderItemsTable.productId, ids));
    await db.delete(productCategoriesTable).where(inArray(productCategoriesTable.productId, ids));
    await db.delete(productsTable).where(inArray(productsTable.id, ids));
  }
  logActivity(req.headers.authorization, "تفريغ سلة المحذوفات", `تم حذف ${ids.length} منتج منتهي الصلاحية`, "product").catch(() => {});
  res.json({ purged: ids.length });
});

// ─── Standard product routes ──────────────────────────────────────────────────

router.get("/explore", async (_req, res) => {
  const all = await db.select().from(productsTable).where(notDeleted);
  const shuffled = dailyShuffle(all, 9999);
  const ids = shuffled.map(p => p.id);
  const { categoryIdsMap, categoriesMap } = await getProductCategoryData(ids);
  res.json(shuffled.map(p => formatProduct(p as unknown as Record<string, unknown>, categoryIdsMap.get(p.id) ?? [], categoriesMap.get(p.id) ?? [])));
});

router.get("/daily-deals", async (_req, res) => {
  const all = await db.select().from(productsTable).where(notDeleted);
  const shuffled = dailyShuffle(all, 0).slice(0, 12);
  const ids = shuffled.map(p => p.id);
  const { categoryIdsMap, categoriesMap } = await getProductCategoryData(ids);
  res.json(shuffled.map(p => formatProduct(p as unknown as Record<string, unknown>, categoryIdsMap.get(p.id) ?? [], categoriesMap.get(p.id) ?? [])));
});

router.get("/featured", async (_req, res) => {
  const products = await db.select().from(productsTable).where(and(notDeleted, eq(productsTable.isFeatured, true))).limit(8);
  const ids = products.map(p => p.id);
  const { categoryIdsMap, categoriesMap } = await getProductCategoryData(ids);
  res.json(products.map(p => formatProduct(p as unknown as Record<string, unknown>, categoryIdsMap.get(p.id) ?? [], categoriesMap.get(p.id) ?? [])));
});

router.get("/on-sale", async (_req, res) => {
  const products = await db.select().from(productsTable)
    .where(and(notDeleted, sql`${productsTable.discountPercent} IS NOT NULL AND ${productsTable.discountPercent} > 0`))
    .limit(12);
  const ids = products.map(p => p.id);
  const { categoryIdsMap, categoriesMap } = await getProductCategoryData(ids);
  res.json(products.map(p => formatProduct(p as unknown as Record<string, unknown>, categoryIdsMap.get(p.id) ?? [], categoriesMap.get(p.id) ?? [])));
});

router.get("/new-arrivals", async (_req, res) => {
  const products = await db.select().from(productsTable)
    .where(and(notDeleted, eq(productsTable.isNew, true)))
    .orderBy(desc(productsTable.createdAt)).limit(8);
  const ids = products.map(p => p.id);
  const { categoryIdsMap, categoriesMap } = await getProductCategoryData(ids);
  res.json(products.map(p => formatProduct(p as unknown as Record<string, unknown>, categoryIdsMap.get(p.id) ?? [], categoriesMap.get(p.id) ?? [])));
});

router.get("/", async (req, res) => {
  const { category, search, minPrice, maxPrice, sort, featured, onSale, subcategoryId } = req.query;
  const conditions = [notDeleted];

  if (category) {
    const cat = await db.select().from(categoriesTable).where(eq(categoriesTable.slug, String(category))).limit(1);
    if (cat.length > 0) {
      const catId = cat[0].id;
      const subq = db.select({ productId: productCategoriesTable.productId }).from(productCategoriesTable).where(eq(productCategoriesTable.categoryId, catId));
      conditions.push(inArray(productsTable.id, subq));
    }
  }

  if (subcategoryId) conditions.push(eq(productsTable.subcategoryId, parseInt(String(subcategoryId))));
  if (search) conditions.push(ilike(productsTable.nameAr, `%${search}%`));
  if (minPrice) conditions.push(gte(productsTable.price, String(minPrice)));
  if (maxPrice) conditions.push(lte(productsTable.price, String(maxPrice)));
  if (featured === "true") conditions.push(eq(productsTable.isFeatured, true));
  if (onSale === "true") conditions.push(sql`${productsTable.discountPercent} IS NOT NULL AND ${productsTable.discountPercent} > 0`);

  let orderBy;
  switch (sort) {
    case "price_asc": orderBy = asc(productsTable.price); break;
    case "price_desc": orderBy = desc(productsTable.price); break;
    case "rating": orderBy = desc(productsTable.rating); break;
    default: orderBy = desc(productsTable.createdAt);
  }

  const products = await db.select().from(productsTable)
    .where(and(...conditions))
    .orderBy(orderBy);

  const ids = products.map(p => p.id);
  const { categoryIdsMap, categoriesMap } = await getProductCategoryData(ids);
  res.json(products.map(p => formatProduct(p as unknown as Record<string, unknown>, categoryIdsMap.get(p.id) ?? [], categoriesMap.get(p.id) ?? [])));
});

router.get("/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  const products = await db.select().from(productsTable).where(and(notDeleted, eq(productsTable.id, id))).limit(1);
  if (products.length === 0) { res.status(404).json({ error: "Product not found" }); return; }
  const { categoryIdsMap, categoriesMap } = await getProductCategoryData([id]);
  res.json(formatProduct(products[0] as unknown as Record<string, unknown>, categoryIdsMap.get(id) ?? [], categoriesMap.get(id) ?? []));
});

router.post("/", async (req, res) => {
  try {
    const { name, nameAr, description, descriptionAr, price, originalPrice, wholesalePrice, imageUrl, images, categoryId, categoryIds, subcategoryId, stock, isFeatured, isNew, badge, brand, rating, reviewCount } = req.body;
    if (!nameAr || !price || !imageUrl || !brand) {
      res.status(400).json({ error: "الحقول المطلوبة: اسم المنتج، السعر، الصورة، العلامة التجارية" });
      return;
    }
    const resolvedCategoryIds: number[] = categoryIds?.length ? categoryIds : (categoryId ? [categoryId] : []);
    if (resolvedCategoryIds.length === 0) {
      res.status(400).json({ error: "يجب اختيار قسم واحد على الأقل" });
      return;
    }
    const primaryCategoryId = resolvedCategoryIds[0];
    const discountPercent = originalPrice && originalPrice > price ? Math.round(((originalPrice - price) / originalPrice) * 100) : null;
    const [product] = await db.insert(productsTable).values({
      name: name || nameAr, nameAr, description: description || descriptionAr || "", descriptionAr: descriptionAr || description || "",
      price: String(price),
      originalPrice: originalPrice ? String(originalPrice) : null,
      wholesalePrice: wholesalePrice ? String(wholesalePrice) : null,
      discountPercent,
      imageUrl, images: images ?? [], categoryId: primaryCategoryId, subcategoryId: subcategoryId ?? null, stock: stock ?? 0, isFeatured: isFeatured ?? false, isNew: isNew ?? false, badge: badge || null, brand,
      rating: rating != null ? String(rating) : "0",
      reviewCount: reviewCount != null ? parseInt(reviewCount) : 0,
    }).returning();
    await syncProductCategories(product.id, resolvedCategoryIds);
    const { categoryIdsMap, categoriesMap } = await getProductCategoryData([product.id]);
    res.status(201).json(formatProduct(product as unknown as Record<string, unknown>, categoryIdsMap.get(product.id) ?? [], categoriesMap.get(product.id) ?? []));
    logActivity(req.headers.authorization, "إضافة منتج", `تمت إضافة منتج: ${nameAr}`, "product", product.id).catch(() => {});
  } catch (err) {
    req.log.error(err, "Failed to create product");
    res.status(500).json({ error: "تعذر إضافة المنتج" });
  }
});

router.put("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { name, nameAr, description, descriptionAr, price, originalPrice, wholesalePrice, imageUrl, images, categoryId, categoryIds, subcategoryId, stock, isFeatured, isNew, badge, brand, rating, reviewCount } = req.body;
    const resolvedCategoryIds: number[] = categoryIds?.length ? categoryIds : (categoryId ? [categoryId] : []);
    const primaryCategoryId = resolvedCategoryIds[0] ?? categoryId;
    const discountPercent = originalPrice && originalPrice > price ? Math.round(((originalPrice - price) / originalPrice) * 100) : null;
    const [product] = await db.update(productsTable).set({
      name: name || nameAr, nameAr, description: description || descriptionAr || "", descriptionAr: descriptionAr || description || "",
      price: String(price),
      originalPrice: originalPrice ? String(originalPrice) : null,
      wholesalePrice: wholesalePrice ? String(wholesalePrice) : null,
      discountPercent,
      imageUrl, images: images ?? [], categoryId: primaryCategoryId, subcategoryId: subcategoryId ?? null, stock, isFeatured: isFeatured ?? false, isNew: isNew ?? false, badge: badge || null, brand,
      rating: rating != null ? String(rating) : undefined,
      reviewCount: reviewCount != null ? parseInt(reviewCount) : undefined,
    }).where(eq(productsTable.id, id)).returning();
    if (!product) { res.status(404).json({ error: "المنتج غير موجود" }); return; }
    if (resolvedCategoryIds.length > 0) await syncProductCategories(id, resolvedCategoryIds);
    const { categoryIdsMap, categoriesMap } = await getProductCategoryData([id]);
    res.json(formatProduct(product as unknown as Record<string, unknown>, categoryIdsMap.get(id) ?? [], categoriesMap.get(id) ?? []));
    logActivity(req.headers.authorization, "تعديل منتج", `تم تعديل منتج: ${nameAr}`, "product", id).catch(() => {});
  } catch (err) {
    req.log.error(err, "Failed to update product");
    res.status(500).json({ error: "تعذر تحديث المنتج" });
  }
});

/** Fetch a new image for a product from search engines and save it */
router.post("/:id/refresh-image", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const existing = await db.select().from(productsTable).where(eq(productsTable.id, id)).limit(1);
    if (existing.length === 0) { res.status(404).json({ error: "المنتج غير موجود" }); return; }
    const product = existing[0]!;
    const searchName = product.name || product.nameAr || "";
    const imageUrl = await searchPhoneImage(searchName);
    if (!imageUrl) { res.status(404).json({ error: "لم يتم العثور على صورة" }); return; }
    await db.update(productsTable).set({ imageUrl }).where(eq(productsTable.id, id));
    logActivity(req.headers.authorization, "تحديث صورة", `تم جلب صورة جديدة للمنتج: ${product.nameAr ?? product.name}`, "product", id).catch(() => {});
    res.json({ imageUrl });
  } catch (err) {
    req.log.error(err, "Failed to refresh product image");
    res.status(500).json({ error: "تعذر جلب الصورة" });
  }
});

/** Soft-delete multiple products → move to trash */
router.post("/bulk-delete", async (req, res) => {
  const { ids } = req.body as { ids: number[] };
  if (!Array.isArray(ids) || ids.length === 0) { res.status(400).json({ error: "ids required" }); return; }
  await db.update(productsTable).set({ deletedAt: new Date() }).where(inArray(productsTable.id, ids));
  logActivity(req.headers.authorization, "حذف جماعي", `تم نقل ${ids.length} منتج إلى سلة المحذوفات`, "product").catch(() => {});
  res.json({ deleted: ids.length });
});

/** Soft-delete a single product → move to trash */
router.delete("/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  const existing = await db.select().from(productsTable).where(eq(productsTable.id, id)).limit(1);
  if (existing.length === 0) { res.status(404).json({ error: "المنتج غير موجود" }); return; }
  const productName = existing[0]?.nameAr ?? `#${id}`;
  await db.update(productsTable).set({ deletedAt: new Date() }).where(eq(productsTable.id, id));
  logActivity(req.headers.authorization, "حذف منتج", `تم نقل منتج إلى سلة المحذوفات: ${productName}`, "product", id).catch(() => {});
  res.status(204).end();
});

export default router;
