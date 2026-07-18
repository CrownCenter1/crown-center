import { Router } from "express";
import { db } from "@workspace/db";
import {
  ordersTable, orderItemsTable, cartItemsTable, productsTable, usersTable,
  pointsTransactionsTable,
} from "@workspace/db";
import { eq, sql } from "drizzle-orm";
import { loadPointsConfig, calcRedemption, calcEarnedPoints } from "../lib/points";

async function sendTelegramAlert(orderId: number, customerName: string, phone: string, total: number, address: string) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) return;
  const text = `🛒 *طلب جديد #${orderId}*\n👤 الزبون: ${customerName}\n📞 الهاتف: ${phone}\n📍 العنوان: ${address}\n💰 الإجمالي: ${total.toLocaleString("ar-IQ")} د.ع`;
  try {
    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text, parse_mode: "Markdown" }),
    });
  } catch { /* silent fail */ }
}

const router = Router();

function getUserIdFromToken(token: string | undefined): number {
  if (!token) return 1;
  try {
    const decoded = Buffer.from(token.replace("Bearer ", ""), "base64").toString("utf-8");
    const userId = parseInt(decoded.split(":")[0]);
    return isNaN(userId) ? 1 : userId;
  } catch { return 1; }
}

async function enrichOrder(order: typeof ordersTable.$inferSelect) {
  const items = await db.select().from(orderItemsTable).where(eq(orderItemsTable.orderId, order.id));
  const enrichedItems = await Promise.all(items.map(async (item) => {
    const products = item.productId
      ? await db.select().from(productsTable).where(eq(productsTable.id, item.productId)).limit(1)
      : [];
    const p = products[0];
    return {
      id: item.id, productId: item.productId, quantity: item.quantity,
      price: parseFloat(String(item.price)), subtotal: parseFloat(String(item.subtotal)),
      product: {
        id: p?.id ?? null,
        nameAr: p?.nameAr ?? item.productName ?? "منتج محذوف",
        imageUrl: p?.imageUrl ?? item.productImage ?? "",
        name: p?.name ?? item.productName ?? "Deleted product",
        price: p ? parseFloat(String(p.price)) : parseFloat(String(item.price)),
        ...(p ? {
          description: p.description, descriptionAr: p.descriptionAr,
          originalPrice: p.originalPrice ? parseFloat(String(p.originalPrice)) : null,
          discountPercent: p.discountPercent, images: p.images, categoryId: p.categoryId,
          category: null, stock: p.stock, rating: parseFloat(String(p.rating)), reviewCount: p.reviewCount,
          isFeatured: p.isFeatured, isNew: p.isNew, brand: p.brand, createdAt: p.createdAt,
        } : {}),
      },
    };
  }));
  const users = await db.select().from(usersTable).where(eq(usersTable.id, order.userId)).limit(1);
  const u = users[0];
  return {
    id: order.id, userId: order.userId, total: parseFloat(String(order.total)),
    status: order.status, paymentMethod: order.paymentMethod, address: order.address,
    phone: order.phone, notes: order.notes, createdAt: order.createdAt,
    pointsRedeemed: order.pointsRedeemed ?? 0,
    pointsDiscount: parseFloat(String(order.pointsDiscount ?? "0")),
    pointsEarned: order.pointsEarned ?? 0,
    items: enrichedItems,
    user: u ? { id: u.id, name: u.name, email: u.email, phone: u.phone, address: u.address, role: u.role, createdAt: u.createdAt } : null,
  };
}

router.get("/", async (req, res) => {
  const userId = getUserIdFromToken(req.headers.authorization);
  const orders = await db.select().from(ordersTable).where(eq(ordersTable.userId, userId));
  res.json(await Promise.all(orders.map(enrichOrder)));
});

router.post("/", async (req, res) => {
  const userId = getUserIdFromToken(req.headers.authorization);
  const { paymentMethod, address, phone, notes, pointsToRedeem } = req.body;
  const cartItems = await db.select().from(cartItemsTable).where(eq(cartItemsTable.userId, userId));
  if (cartItems.length === 0) { res.status(400).json({ error: "Cart is empty" }); return; }

  // 1) احسب إجمالي المنتجات + المبلغ المؤهل للنقاط (بدون التوصيل)
  let total = 0;              // إجمالي قيمة المنتجات (سيُخصم منه أي خصم نقاط)
  let eligibleForPoints = 0;  // قيمة المنتجات غير المستثناة من النقاط
  let potentialEarn = 0;      // النقاط المتوقع كسبها (قبل تطبيق نسبة الخصم)
  const orderItemsData: Array<{
    productId: number; productName: string; productImage: string;
    quantity: number; price: string; subtotal: string;
  }> = [];

  const cfg = await loadPointsConfig();

  for (const item of cartItems) {
    const products = await db.select().from(productsTable).where(eq(productsTable.id, item.productId)).limit(1);
    if (products.length === 0) continue;
    const p = products[0];
    const price = parseFloat(String(p.price));
    const subtotal = price * item.quantity;
    total += subtotal;
    if (!p.pointsExcluded) {
      eligibleForPoints += subtotal;
      const mult = parseFloat(String(p.pointsMultiplier ?? "1")) || 1;
      potentialEarn += calcEarnedPoints(subtotal, mult, cfg);
    }
    orderItemsData.push({
      productId: item.productId, productName: p.nameAr, productImage: p.imageUrl ?? "",
      quantity: item.quantity, price: String(price), subtotal: String(subtotal),
    });
  }

  // 2) تطبيق خصم النقاط (تحقّق صارم من جهة السيرفر)
  const requested = Math.max(0, parseInt(String(pointsToRedeem ?? 0)) || 0);
  let pointsRedeemed = 0;
  let pointsDiscount = 0;
  if (requested > 0 && cfg.enabled) {
    const u = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
    const balance = u[0]?.pointsBalance ?? 0;
    const r = calcRedemption({
      requestedPoints: requested,
      userBalance: balance,
      productsSubtotalIqd: eligibleForPoints,
      cfg,
    });
    pointsRedeemed = r.allowedPoints;
    pointsDiscount = r.discountIqd;
  }

  const finalTotal = Math.max(0, total - pointsDiscount);

  // 3) إنشاء الطلب
  const [order] = await db.insert(ordersTable).values({
    userId,
    total: String(finalTotal),
    status: "pending",
    paymentMethod, address, phone, notes,
    pointsRedeemed,
    pointsDiscount: String(pointsDiscount),
    pointsEarned: 0, // سيتم منحها عند تأكيد الطلب من قِبل الأدمن
  }).returning();

  await db.insert(orderItemsTable).values(orderItemsData.map(i => ({ orderId: order.id, ...i })));
  await db.delete(cartItemsTable).where(eq(cartItemsTable.userId, userId));

  // 4) خصم النقاط المستخدمة فوراً + سجل الحركة (ذرّياً مع منع الرصيد السالب)
  if (pointsRedeemed > 0) {
    const updated = await db.update(usersTable)
      .set({ pointsBalance: sql`${usersTable.pointsBalance} - ${pointsRedeemed}` })
      .where(sql`${usersTable.id} = ${userId} AND ${usersTable.pointsBalance} >= ${pointsRedeemed}`)
      .returning({ id: usersTable.id });
    if (updated.length === 0) {
      // فشل الخصم لأن الرصيد تغيّر بين المعاينة والإنشاء — ألغِ خصم النقاط من هذا الطلب
      await db.update(ordersTable)
        .set({ pointsRedeemed: 0, pointsDiscount: "0", total: String(total) })
        .where(eq(ordersTable.id, order.id));
      pointsRedeemed = 0;
      pointsDiscount = 0;
    } else {
      await db.insert(pointsTransactionsTable).values({
        userId, orderId: order.id, type: "redeemed",
        points: -pointsRedeemed,
        description: `استخدام تاج — خصم ${pointsDiscount.toLocaleString("ar-IQ")} د.ع`,
      });
    }
  }

  // ملاحظة: النقاط المكتسبة (potentialEarn) لا تُمنح هنا.
  // تُمنح فقط عندما يصبح الطلب "delivered" — راجع admin.ts.
  void potentialEarn;

  const enriched = await enrichOrder(order);
  res.status(201).json(enriched);

  // إشعار تيليجرام للأدمن (لا يحجب)
  const userName = enriched.user?.name ?? `مستخدم #${userId}`;
  const DELIVERY_FEE = 5000;
  sendTelegramAlert(order.id, userName, phone, finalTotal + DELIVERY_FEE, address).catch(() => {});
});

router.get("/:id", async (req, res) => {
  const orders = await db.select().from(ordersTable).where(eq(ordersTable.id, parseInt(req.params.id))).limit(1);
  if (orders.length === 0) { res.status(404).json({ error: "Not found" }); return; }
  res.json(await enrichOrder(orders[0]));
});

export default router;
