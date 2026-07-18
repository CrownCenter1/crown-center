import { Router } from "express";
import { db } from "@workspace/db";
import {
  ordersTable, orderItemsTable, productsTable, usersTable, categoriesTable,
  pointsTransactionsTable, adminActivityLogsTable,
} from "@workspace/db";
import { eq, desc, sql, and } from "drizzle-orm";
import { sendPushToUser } from "./push";
import { loadPointsConfig, calcEarnedPoints } from "../lib/points";
import { logActivity } from "../lib/activityLog";

const STATUS_PUSH: Record<string, { title: string; body: string }> = {
  confirmed: { title: "✅ تم تأكيد طلبك", body: "طلبك قيد التجهيز وسيصلك قريباً من مركز كراون" },
  shipped:   { title: "🚚 طلبك في الطريق", body: "طلبك انطلق للتوصيل، ترقّب وصوله" },
  delivered: { title: "🎉 تم توصيل طلبك", body: "وصل طلبك بسلام! شكراً لثقتك بمركز كراون" },
};

const router = Router();

// التحقق من صلاحية الأدمن — يُطبَّق على كل مسارات هذا الملف
function getUserIdFromToken(token: string | undefined): number | null {
  if (!token) return null;
  try {
    const decoded = Buffer.from(token.replace("Bearer ", ""), "base64").toString("utf-8");
    const userId = parseInt(decoded.split(":")[0]);
    return isNaN(userId) ? null : userId;
  } catch { return null; }
}

router.use(async (req, res, next) => {
  const userId = getUserIdFromToken(req.headers.authorization);
  if (!userId) { res.status(401).json({ error: "Unauthorized" }); return; }
  const u = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  if (u[0]?.role !== "admin") { res.status(403).json({ error: "Forbidden" }); return; }
  next();
});

async function enrichOrder(order: typeof ordersTable.$inferSelect) {
  const items = await db.select().from(orderItemsTable).where(eq(orderItemsTable.orderId, order.id));
  const enrichedItems = await Promise.all(items.map(async (item) => {
    const products = item.productId
      ? await db.select().from(productsTable).where(eq(productsTable.id, item.productId)).limit(1)
      : [];
    const p = products[0];
    let categoryName: string | null = null;
    if (p?.categoryId) {
      const cats = await db.select().from(categoriesTable).where(eq(categoriesTable.id, p.categoryId)).limit(1);
      categoryName = cats[0]?.nameAr ?? null;
    }
    return {
      id: item.id, productId: item.productId, quantity: item.quantity,
      price: parseFloat(String(item.price)), subtotal: parseFloat(String(item.subtotal)),
      product: {
        id: p?.id ?? null,
        nameAr: p?.nameAr ?? item.productName ?? "منتج محذوف",
        imageUrl: p?.imageUrl ?? item.productImage ?? "",
        name: p?.name ?? item.productName ?? "Deleted product",
        price: p ? parseFloat(String(p.price)) : parseFloat(String(item.price)),
        brand: p?.brand ?? null, categoryName,
      },
    };
  }));
  const users = await db.select().from(usersTable).where(eq(usersTable.id, order.userId)).limit(1);
  const u = users[0];

  // Fetch coupon info if used for this order
  let coupon: Record<string, unknown> | undefined;
  try {
    const couponResult = await db.execute(
      sql`SELECT c.code, c.discount_percent FROM coupon_uses cu JOIN coupons c ON c.id = cu.coupon_id WHERE cu.order_id = ${order.id} LIMIT 1`
    );
    coupon = couponResult.rows[0] as Record<string, unknown> | undefined;
  } catch { coupon = undefined; }

  return {
    id: order.id, userId: order.userId, total: parseFloat(String(order.total)),
    status: order.status, paymentMethod: order.paymentMethod, address: order.address,
    phone: order.phone, notes: order.notes, createdAt: order.createdAt,
    cancelReason: order.cancelReason ?? null,
    coupon: coupon ? { code: String(coupon.code), discountPercent: Number(coupon.discount_percent) } : null,
    items: enrichedItems,
    user: u ? { id: u.id, name: u.name, email: u.email, phone: u.phone, address: u.address, role: u.role, createdAt: u.createdAt } : null,
  };
}

router.get("/orders", async (_req, res) => {
  const orders = await db.select().from(ordersTable).orderBy(desc(ordersTable.createdAt));
  const enriched = await Promise.all(orders.map(enrichOrder));
  res.json(enriched);
});

router.get("/orders/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  const orders = await db.select().from(ordersTable).where(eq(ordersTable.id, id)).limit(1);
  if (orders.length === 0) { res.status(404).json({ error: "Not found" }); return; }
  res.json(await enrichOrder(orders[0]));
});

router.put("/orders/:id/status", async (req, res) => {
  const id = parseInt(req.params.id);
  const { status, cancelReason } = req.body;

  // اقرأ الحالة الحالية قبل التحديث لمعرفة التحوّل
  const before = await db.select().from(ordersTable).where(eq(ordersTable.id, id)).limit(1);
  if (before.length === 0) { res.status(404).json({ error: "Not found" }); return; }
  const oldStatus = before[0].status;
  const order = before[0];

  if (status === "cancelled" && cancelReason) {
    await db.update(ordersTable).set({ status, cancelReason }).where(eq(ordersTable.id, id));
  } else {
    await db.update(ordersTable).set({ status }).where(eq(ordersTable.id, id));
  }

  // ====== منطق نقاط الولاء عند تغيير الحالة ======
  // المنح عند التوصيل (delivered) — مرّة واحدة فقط.
  // الإلغاء (cancelled): استرجاع النقاط المستخدمة + سحب النقاط الممنوحة، مرّة واحدة فقط.
  // نستخدم سجل الحركات (points_transactions) كحقيقة وحيدة لمنع التكرار حتى عند تبديل الحالة عدة مرات.
  const existingTxs = await db.select().from(pointsTransactionsTable)
    .where(eq(pointsTransactionsTable.orderId, id));
  const hasEarned   = existingTxs.some(t => t.type === "earned");
  const hasRefund   = existingTxs.some(t => t.type === "refunded");
  const hasRevoke   = existingTxs.some(t => t.type === "revoked");

  if (status === "delivered" && oldStatus !== "delivered" && !hasEarned) {
    // احسب النقاط من بنود الطلب (تجاهل المنتجات المستثناة) — مصدر الحقيقة هنا
    const cfg = await loadPointsConfig();
    const items = await db.select().from(orderItemsTable).where(eq(orderItemsTable.orderId, id));
    let earned = 0;
    for (const it of items) {
      if (!it.productId) continue;
      const ps = await db.select().from(productsTable).where(eq(productsTable.id, it.productId)).limit(1);
      const p = ps[0];
      if (!p || p.pointsExcluded) continue;
      const mult = parseFloat(String(p.pointsMultiplier ?? "1")) || 1;
      earned += calcEarnedPoints(parseFloat(String(it.subtotal)), mult, cfg);
    }
    if (earned > 0) {
      await db.update(usersTable)
        .set({ pointsBalance: sql`${usersTable.pointsBalance} + ${earned}` })
        .where(eq(usersTable.id, order.userId));
      await db.update(ordersTable).set({ pointsEarned: earned }).where(eq(ordersTable.id, id));
      await db.insert(pointsTransactionsTable).values({
        userId: order.userId, orderId: id, type: "earned",
        points: earned,
        description: `تاج من طلب #${id}`,
      });
    }
  }

  if (status === "cancelled") {
    // 1) أعِد النقاط المستخدمة — مرّة واحدة فقط
    const redeemed = order.pointsRedeemed ?? 0;
    if (redeemed > 0 && !hasRefund) {
      await db.update(usersTable)
        .set({ pointsBalance: sql`${usersTable.pointsBalance} + ${redeemed}` })
        .where(eq(usersTable.id, order.userId));
      await db.insert(pointsTransactionsTable).values({
        userId: order.userId, orderId: id, type: "refunded",
        points: redeemed,
        description: `استرجاع تاج — إلغاء طلب #${id}`,
      });
    }
    // 2) اسحب النقاط الممنوحة — مرّة واحدة فقط، مع منع الرصيد السالب
    const earned = order.pointsEarned ?? 0;
    if (earned > 0 && !hasRevoke) {
      const updated = await db.update(usersTable)
        .set({ pointsBalance: sql`${usersTable.pointsBalance} - ${earned}` })
        .where(and(eq(usersTable.id, order.userId), sql`${usersTable.pointsBalance} >= ${earned}`))
        .returning({ id: usersTable.id });
      // إن لم يكن لدى العميل رصيد كافٍ، نصفّر فقط بدلاً من ترك رصيد سالب
      if (updated.length === 0) {
        await db.update(usersTable).set({ pointsBalance: 0 }).where(eq(usersTable.id, order.userId));
      }
      await db.update(ordersTable).set({ pointsEarned: 0 }).where(eq(ordersTable.id, id));
      await db.insert(pointsTransactionsTable).values({
        userId: order.userId, orderId: id, type: "revoked",
        points: -earned,
        description: `سحب تاج — إلغاء طلب #${id}`,
      });
    }
  }
  // ================================================

  const orders = await db.select().from(ordersTable).where(eq(ordersTable.id, id)).limit(1);
  const enriched = await enrichOrder(orders[0]);
  res.json(enriched);

  const statusLabels: Record<string, string> = {
    pending: "قيد الانتظار", confirmed: "تم التأكيد", shipped: "تم الشحن",
    delivered: "تم التسليم", cancelled: "ملغي",
  };
  const statusLabel = statusLabels[status] ?? status;
  logActivity(req.headers.authorization, "تحديث حالة طلب", `طلب #${id} → ${statusLabel}`, "order", id).catch(() => {});

  const push = STATUS_PUSH[status];
  if (push && enriched.userId) {
    sendPushToUser(enriched.userId, push.title, `${push.body} (#${id})`, "/orders").catch(() => {});
  }
});

router.get("/activity-logs", async (_req, res) => {
  const logs = await db.select().from(adminActivityLogsTable).orderBy(desc(adminActivityLogsTable.createdAt)).limit(200);
  res.json(logs);
});

export default router;
