import { Router } from "express";
import multer from "multer";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { db } from "@workspace/db";
import { productsTable, categoriesTable, subcategoriesTable, productCategoriesTable } from "@workspace/db";
import { eq, and, or, ilike, sql } from "drizzle-orm";
import { searchPhoneImage } from "../lib/imageSearch";

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 20 * 1024 * 1024 } });

function getGemini() {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY غير موجود");
  return new GoogleGenerativeAI(key);
}

async function callGemini(genAI: GoogleGenerativeAI, contents: Parameters<ReturnType<typeof genAI.getGenerativeModel>["generateContent"]>[0]) {
  const modelsToTry = ["gemini-2.5-flash", "gemini-2.0-flash", "gemini-flash-latest", "gemini-pro-latest"];
  let lastErr: unknown;
  for (const modelName of modelsToTry) {
    try {
      const m = genAI.getGenerativeModel({ model: modelName });
      return await m.generateContent(contents);
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr;
}

function findPhonesCategory(cats: { id: number; name: string; nameAr: string | null; slug: string | null }[]) {
  // Priority 1: exact slug match
  const bySlug = cats.find(c => c.slug === "phones" || c.slug === "هواتف" || c.slug === "mobile");
  if (bySlug) return bySlug;
  // Priority 2: name contains phone/هاتف but NOT accessories
  const byName = cats.find(c => {
    const n = (c.name + " " + (c.nameAr ?? "")).toLowerCase();
    const isPhone = n.includes("phone") || n.includes("mobile") || n.includes("هاتف") || n.includes("موبايل");
    const isAcc = n.includes("accessory") || n.includes("accessories") || n.includes("اكسسوار") || n.includes("إكسسوار");
    return isPhone && !isAcc;
  });
  if (byName) return byName;
  // Priority 3: slug contains phone but not accessories
  return cats.find(c => {
    const s = (c.slug ?? "").toLowerCase();
    return (s.includes("phone") || s.includes("mobile")) && !s.includes("access");
  }) ?? null;
}

async function getOrCreateSubcategory(phonesCatId: number, brand: string): Promise<number | null> {
  if (!brand) return null;
  const brandLower = brand.toLowerCase().trim();
  const brandAr: Record<string, string> = {
    samsung: "سامسونج", apple: "أبل", xiaomi: "شاومي", huawei: "هواوي",
    oppo: "أوبو", vivo: "فيفو", realme: "ريلمي", oneplus: "ون بلس",
    google: "جوجل", nokia: "نوكيا", motorola: "موتورولا", infinix: "إنفينيكس",
    tecno: "تيكنو", itel: "ايتيل", honor: "أونر", nothing: "ناثينج",
  };
  const nameAr = brandAr[brandLower] ?? brand;
  const slug = brandLower.replace(/\s+/g, "-");

  const existing = await db.select().from(subcategoriesTable)
    .where(eq(subcategoriesTable.categoryId, phonesCatId));
  const found = existing.find(s =>
    s.name.toLowerCase() === brandLower ||
    s.slug.toLowerCase() === slug ||
    s.nameAr === nameAr
  );
  if (found) return found.id;

  const [created] = await db.insert(subcategoriesTable).values({
    name: brand,
    nameAr,
    slug,
    categoryId: phonesCatId,
    imageUrl: "",
    sortOrder: 0,
  }).returning();
  return created.id;
}

router.post("/parse-pdf", upload.single("pdf"), async (req, res) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: "لم يتم رفع ملف PDF" });
      return;
    }

    const genAI = getGemini();
    const pdfBase64 = req.file.buffer.toString("base64");

    const prompt = `أنت مساعد متخصص في استخراج بيانات المنتجات من قوائم أسعار الهواتف وكتابة أوصاف تقنية مفصّلة على شكل نقاط.

المطلوب: استخرج جميع الهواتف من هذا الـ PDF وأعد JSON فقط بدون أي نص إضافي.

أعد مصفوفة JSON بهذا الشكل بالضبط:
[
  {
    "name": "اسم الهاتف بالإنجليزية كاملاً مع الموديل والذاكرة - مثال: Samsung Galaxy A55 5G 256GB 8GB RAM",
    "nameAr": "اسم الهاتف بالعربية - مثال: سامسونج جالاكسي A55",
    "brand": "اسم الشركة فقط بالإنجليزية - مثال: Samsung",
    "storage": "سعة التخزين - مثال: 256GB",
    "price": 150000,
    "description": "• Display: 6.5-inch AMOLED, 1080×2400\n• Processor: Snapdragon 778G\n• RAM: 8GB | Storage: 256GB\n• Main Camera: 64MP + 12MP + 5MP\n• Front Camera: 32MP\n• Battery: 5000mAh, 45W fast charge\n• Network: 5G\n• OS: Android 14\n• Features: IP67, NFC, fingerprint",
    "descriptionAr": "• الشاشة: 6.5 بوصة AMOLED بدقة 1080×2400\n• المعالج: سناب دراجون 778G\n• الذاكرة: 8GB RAM | التخزين: 256GB\n• الكاميرا الرئيسية: 64MP + 12MP + 5MP\n• الكاميرا الأمامية: 32MP\n• البطارية: 5000mAh، شحن سريع 45W\n• الشبكة: 5G\n• نظام التشغيل: أندرويد 14\n• مميزات: مقاوم للماء، NFC، بصمة الإصبع"
  }
]

قواعد صارمة:
- السعر: رقم بالدينار العراقي فقط (إذا كان بالدولار اضربه في 1500)
- استخرج كل هاتف بذاكرة مختلفة كمنتج مستقل
- brand: اسم الشركة فقط (Apple وليس iPhone، Samsung وليس Galaxy)
- الوصف يجب أن يكون على شكل نقاط مفصّلة بناءً على معرفتك بالهاتف (استخدم \\n بين كل نقطة)
- لا تضف أي نص قبل أو بعد الـ JSON`;

    const result = await callGemini(genAI, [
      { inlineData: { data: pdfBase64, mimeType: "application/pdf" as const } },
      { text: prompt },
    ]);

    const responseText = result.response.text().trim();
    let phones: { name: string; nameAr: string; brand: string; storage: string; price: number; description: string; descriptionAr: string }[] = [];
    try {
      const jsonMatch = responseText.match(/\[[\s\S]*\]/);
      phones = JSON.parse(jsonMatch ? jsonMatch[0] : responseText);
    } catch {
      req.log.error({ responseText }, "Failed to parse Gemini JSON");
      res.status(500).json({ error: "فشل في تحليل البيانات من الـ PDF، تأكد أن الملف يحتوي على جدول أسعار واضح" });
      return;
    }

    const cats = await db.select().from(categoriesTable);
    const phoneCat = findPhonesCategory(cats);

    const parsedPhones = phones.map((p, i) => ({
      id: i,
      name: p.name || "",
      nameAr: p.nameAr || p.name || "",
      brand: p.brand || "",
      storage: p.storage || "",
      price: Number(p.price) || 0,
      description: p.description || "",
      descriptionAr: p.descriptionAr || "",
      imageUrl: "",
      categoryId: phoneCat?.id ?? null,
      categoryName: phoneCat?.nameAr ?? phoneCat?.name ?? "",
      selected: true,
    }));

    res.json({ phones: parsedPhones, categories: cats.map(c => ({ id: c.id, name: c.name, nameAr: c.nameAr })) });
  } catch (err) {
    req.log.error(err, "Phone PDF parse error");
    res.status(500).json({ error: err instanceof Error ? err.message : "خطأ غير معروف" });
  }
});

router.post("/search-image", async (req, res) => {
  try {
    const { phoneName } = req.body as { phoneName: string };
    if (!phoneName) { res.status(400).json({ error: "اسم الهاتف مطلوب" }); return; }
    res.json({ imageUrl: await searchPhoneImage(phoneName) });
  } catch (err) {
    req.log.error(err, "Image search error");
    res.json({ imageUrl: "" });
  }
});

router.post("/bulk-create", async (req, res) => {
  try {
    const { phones } = req.body as {
      phones: {
        name: string; nameAr: string; brand: string; price: number;
        imageUrl: string; categoryId: number; storage: string;
        description?: string; descriptionAr?: string;
      }[];
    };

    if (!phones || !Array.isArray(phones) || phones.length === 0) {
      res.status(400).json({ error: "لا توجد منتجات للإضافة" });
      return;
    }

    const adminId = (req as unknown as { user?: { id: number } }).user?.id ?? 0;

    // Build brand→subcategoryId map for the target category
    const catId = phones[0]?.categoryId;
    const brandSubcatMap = new Map<string, number | null>();
    if (catId) {
      for (const phone of phones) {
        const brand = (phone.brand || "").trim();
        if (brand && !brandSubcatMap.has(brand)) {
          try {
            const subId = await getOrCreateSubcategory(catId, brand);
            brandSubcatMap.set(brand, subId);
          } catch {
            brandSubcatMap.set(brand, null);
          }
        }
      }
    }

    let created = 0;
    let updated = 0;
    const results = [];

    for (const phone of phones) {
      const fallbackDesc = `${phone.name} - ${phone.storage}`;
      const subcategoryId = brandSubcatMap.get(phone.brand?.trim() ?? "") ?? null;

      // Check if product already exists — match by exact name only (case-insensitive)
      const existing = await db.select({ id: productsTable.id }).from(productsTable)
        .where(ilike(productsTable.name, phone.name.trim()))
        .limit(1);

      if (existing.length > 0) {
        // Update price only for existing product
        const [product] = await db.update(productsTable)
          .set({ price: String(phone.price) })
          .where(eq(productsTable.id, existing[0].id))
          .returning();
        // Ensure product is in the correct category (junction table)
        await db.execute(sql`
          INSERT INTO product_categories (product_id, category_id)
          VALUES (${existing[0].id}, ${phone.categoryId})
          ON CONFLICT DO NOTHING
        `);
        results.push({ ...product, _action: "updated" });
        updated++;
      } else {
        // Create new product
        const [product] = await db.insert(productsTable).values({
          name: phone.name,
          nameAr: phone.nameAr || phone.name,
          description: phone.description || fallbackDesc,
          descriptionAr: phone.descriptionAr || fallbackDesc,
          price: String(phone.price),
          imageUrl: phone.imageUrl || "https://placehold.co/400x400?text=No+Image",
          images: phone.imageUrl ? [phone.imageUrl] : [],
          categoryId: phone.categoryId,
          subcategoryId,
          brand: phone.brand,
          stock: 10,
          isNew: false,
          isFeatured: false,
          badge: null,
          rating: "0",
          reviewCount: 0,
          pointsExcluded: false,
          pointsMultiplier: "1.00",
        }).returning();
        // Link product to category in junction table
        await db.insert(productCategoriesTable).values({
          productId: product.id,
          categoryId: phone.categoryId,
        }).onConflictDoNothing();
        results.push({ ...product, _action: "created" });
        created++;
      }
    }

    req.log.info({ created, updated, adminId }, "Bulk phone import completed");
    res.json({ success: true, count: results.length, created, updated, products: results });
  } catch (err) {
    req.log.error(err, "Bulk create error");
    res.status(500).json({ error: err instanceof Error ? err.message : "خطأ غير معروف" });
  }
});

router.get("/debug-key", async (req, res) => {
  try {
    const key = process.env.GEMINI_API_KEY;
    if (!key) { res.json({ status: "error", message: "GEMINI_API_KEY غير موجود" }); return; }
    const keyPreview = key.slice(0, 8) + "..." + key.slice(-4);
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${key}`);
    const data = await r.json() as { models?: { name: string }[]; error?: { message: string } };
    if (data.error) { res.json({ status: "api_error", keyPreview, error: data.error }); return; }
    const models = (data.models ?? []).map(m => m.name);
    res.json({ status: "ok", keyPreview, modelCount: models.length, models });
  } catch (err) {
    res.json({ status: "fetch_error", message: String(err) });
  }
});

export default router;
