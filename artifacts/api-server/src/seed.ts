import { db } from "@workspace/db";
import { categoriesTable, productsTable, usersTable } from "@workspace/db";
import crypto from "crypto";

function hashPassword(password: string): string {
  return crypto.createHash("sha256").update(password + "crown_salt_2024").digest("hex");
}

async function seed() {
  console.log("Seeding database...");

  // Insert categories
  const cats = await db.insert(categoriesTable).values([
    { name: "Smartphones", nameAr: "الهواتف الذكية", slug: "smartphones", icon: "📱", imageUrl: "", productCount: 0 },
    { name: "Accessories", nameAr: "الإكسسوارات", slug: "accessories", icon: "🎧", imageUrl: "", productCount: 0 },
    { name: "Smart Devices", nameAr: "الأجهزة الذكية", slug: "smart-devices", icon: "⌚", imageUrl: "", productCount: 0 },
    { name: "Tablets", nameAr: "الأجهزة اللوحية", slug: "tablets", icon: "💻", imageUrl: "", productCount: 0 },
    { name: "Audio", nameAr: "الصوتيات", slug: "audio", icon: "🔊", imageUrl: "", productCount: 0 },
  ]).onConflictDoNothing().returning();
  console.log(`Inserted ${cats.length} categories`);

  // Get category IDs
  const allCats = await db.select().from(categoriesTable);
  const catMap: Record<string, number> = {};
  for (const c of allCats) catMap[c.slug] = c.id;

  // Insert users
  const users = await db.insert(usersTable).values([
    {
      name: "مسؤول النظام",
      email: "admin@crown.sa",
      passwordHash: hashPassword("admin123"),
      role: "admin",
      phone: "0500000001",
      address: "الرياض، حي النزهة",
    },
    {
      name: "أحمد محمد",
      email: "user@crown.sa",
      passwordHash: hashPassword("user123"),
      role: "user",
      phone: "0500000002",
      address: "جدة، حي الحمراء",
    },
  ]).onConflictDoNothing().returning();
  console.log(`Inserted ${users.length} users`);

  // Insert products
  const products = await db.insert(productsTable).values([
    {
      name: "iPhone 15 Pro Max", nameAr: "آيفون 15 برو ماكس",
      description: "The most powerful iPhone yet", descriptionAr: "أقوى آيفون على الإطلاق بشريحة A17 Pro وكاميرا احترافية 48 ميجابيكسل وإطار من التيتانيوم",
      price: "5499.00", originalPrice: "5999.00", discountPercent: 8,
      imageUrl: "https://images.unsplash.com/photo-1696446702183-079d5e2c1a3b?w=400&h=400&fit=crop",
      brand: "Apple", categoryId: catMap["smartphones"], stock: 15, rating: "4.9", reviewCount: 128,
      isFeatured: true, isNew: true,
      images: ["https://images.unsplash.com/photo-1696446702183-079d5e2c1a3b?w=400&h=400&fit=crop"],
    },
    {
      name: "Samsung Galaxy S24 Ultra", nameAr: "سامسونج جالاكسي S24 الترا",
      description: "Galaxy AI is here", descriptionAr: "هاتف ذكي مع قلم S Pen وكاميرا 200 ميجابيكسل وذكاء اصطناعي مدمج",
      price: "4799.00", originalPrice: "5299.00", discountPercent: 9,
      imageUrl: "https://images.unsplash.com/photo-1706525440986-c7e45b47555d?w=400&h=400&fit=crop",
      brand: "Samsung", categoryId: catMap["smartphones"], stock: 20, rating: "4.8", reviewCount: 96,
      isFeatured: true, isNew: true,
      images: [],
    },
    {
      name: "iPhone 15", nameAr: "آيفون 15",
      description: "A new way to look at iPhone", descriptionAr: "آيفون 15 مع كاميرا 48 ميجابيكسل ومنفذ USB-C ولون دينامي جديد",
      price: "3499.00", originalPrice: null, discountPercent: null,
      imageUrl: "https://images.unsplash.com/photo-1695048133142-1a20484d2569?w=400&h=400&fit=crop",
      brand: "Apple", categoryId: catMap["smartphones"], stock: 30, rating: "4.7", reviewCount: 82,
      isFeatured: true, isNew: false,
      images: [],
    },
    {
      name: "Apple AirPods Pro 2", nameAr: "ابل ايربودز برو 2",
      description: "Pro-level Active Noise Cancellation", descriptionAr: "سماعات أيربودز برو الجيل الثاني مع إلغاء ضوضاء متطور وصوت مكاني",
      price: "849.00", originalPrice: "999.00", discountPercent: 15,
      imageUrl: "https://images.unsplash.com/photo-1603351154351-5e2d0600bb77?w=400&h=400&fit=crop",
      brand: "Apple", categoryId: catMap["accessories"], stock: 50, rating: "4.8", reviewCount: 215,
      isFeatured: true, isNew: false,
      images: [],
    },
    {
      name: "Apple Watch Ultra 2", nameAr: "ساعة أبل ألترا 2",
      description: "Built for extreme adventures", descriptionAr: "ساعة أبل ألترا 2 للمغامرين مع بطارية 60 ساعة وهيكل من التيتانيوم",
      price: "3299.00", originalPrice: "3599.00", discountPercent: 8,
      imageUrl: "https://images.unsplash.com/photo-1624870769680-2f48a51c6a85?w=400&h=400&fit=crop",
      brand: "Apple", categoryId: catMap["smart-devices"], stock: 12, rating: "4.9", reviewCount: 67,
      isFeatured: true, isNew: true,
      images: [],
    },
    {
      name: "Samsung Galaxy Watch 6 Classic", nameAr: "سامسونج جالاكسي ووتش 6 كلاسيك",
      description: "Classic design meets modern tech", descriptionAr: "ساعة ذكية بتصميم كلاسيكي أنيق مع حزام دوار ومتابعة صحية شاملة",
      price: "1299.00", originalPrice: "1499.00", discountPercent: 13,
      imageUrl: "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=400&h=400&fit=crop",
      brand: "Samsung", categoryId: catMap["smart-devices"], stock: 25, rating: "4.6", reviewCount: 54,
      isFeatured: false, isNew: false,
      images: [],
    },
    {
      name: "iPad Pro 12.9 M2", nameAr: "آيباد برو 12.9 M2",
      description: "Your next computer is not a computer", descriptionAr: "جهاز آيباد برو بشاشة 12.9 بوصة ورقاقة M2 وشاشة Liquid Retina XDR",
      price: "4299.00", originalPrice: null, discountPercent: null,
      imageUrl: "https://images.unsplash.com/photo-1544244015-0df4b3ffc6b0?w=400&h=400&fit=crop",
      brand: "Apple", categoryId: catMap["tablets"], stock: 8, rating: "4.9", reviewCount: 103,
      isFeatured: true, isNew: false,
      images: [],
    },
    {
      name: "Samsung Galaxy Tab S9 Ultra", nameAr: "سامسونج جالاكسي تاب S9 الترا",
      description: "Galaxy's most powerful tablet", descriptionAr: "تابلت سامسونج بشاشة 14.6 بوصة AMOLED مع قلم S Pen وأداء استثنائي",
      price: "3799.00", originalPrice: "4199.00", discountPercent: 10,
      imageUrl: "https://images.unsplash.com/photo-1561154464-82e9adf32764?w=400&h=400&fit=crop",
      brand: "Samsung", categoryId: catMap["tablets"], stock: 10, rating: "4.7", reviewCount: 79,
      isFeatured: false, isNew: true,
      images: [],
    },
    {
      name: "Sony WH-1000XM5", nameAr: "سوني WH-1000XM5",
      description: "Industry-leading noise cancelling", descriptionAr: "سماعات سوني اللاسلكية مع إلغاء ضوضاء رائد في الصناعة وجودة صوت استثنائية",
      price: "1399.00", originalPrice: "1599.00", discountPercent: 13,
      imageUrl: "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=400&h=400&fit=crop",
      brand: "Sony", categoryId: catMap["audio"], stock: 35, rating: "4.8", reviewCount: 189,
      isFeatured: false, isNew: false,
      images: [],
    },
    {
      name: "MagSafe Charger", nameAr: "شاحن ماج سيف",
      description: "Fast wireless charging", descriptionAr: "شاحن ماج سيف للآيفون مع شحن لاسلكي سريع حتى 15 واط",
      price: "149.00", originalPrice: "199.00", discountPercent: 25,
      imageUrl: "https://images.unsplash.com/photo-1626143508000-4b5904e9d198?w=400&h=400&fit=crop",
      brand: "Apple", categoryId: catMap["accessories"], stock: 100, rating: "4.5", reviewCount: 312,
      isFeatured: false, isNew: false,
      images: [],
    },
    {
      name: "Google Pixel 8 Pro", nameAr: "جوجل بيكسل 8 برو",
      description: "AI-powered smartphone", descriptionAr: "هاتف جوجل بيكسل 8 برو مع كاميرا احترافية وميزات ذكاء اصطناعي متقدمة",
      price: "3999.00", originalPrice: null, discountPercent: null,
      imageUrl: "https://images.unsplash.com/photo-1598327105854-5a1a6e6e2fa2?w=400&h=400&fit=crop",
      brand: "Google", categoryId: catMap["smartphones"], stock: 18, rating: "4.6", reviewCount: 71,
      isFeatured: false, isNew: true,
      images: [],
    },
    {
      name: "Xiaomi 14 Ultra", nameAr: "شاومي 14 الترا",
      description: "Professional mobile photography", descriptionAr: "هاتف شاومي 14 الترا مع كاميرا Leica احترافية وشحن سريع 90 واط",
      price: "3299.00", originalPrice: "3699.00", discountPercent: 11,
      imageUrl: "https://images.unsplash.com/photo-1598327105854-5a1a6e6e2fa2?w=400&h=400&fit=crop",
      brand: "Xiaomi", categoryId: catMap["smartphones"], stock: 22, rating: "4.5", reviewCount: 58,
      isFeatured: false, isNew: true,
      images: [],
    },
  ]).onConflictDoNothing().returning();
  console.log(`Inserted ${products.length} products`);

  // Update category product counts
  const { eq: eqFn } = await import("drizzle-orm");
  for (const slug of Object.keys(catMap)) {
    const catId = catMap[slug];
    const catProducts = products.filter(p => p.categoryId === catId);
    await db.update(categoriesTable).set({ productCount: catProducts.length }).where(eqFn(categoriesTable.id, catId));
  }

  console.log("Seeding complete!");
  process.exit(0);
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
