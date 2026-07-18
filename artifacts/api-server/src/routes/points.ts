/**
 * نقاط الـ API لنظام النقاط:
 *   GET  /api/points              -> رصيد العميل + الإعدادات الحالية
 *   GET  /api/points/transactions -> سجل حركات النقاط للعميل
 *   POST /api/points/preview      -> معاينة خصم النقاط قبل تأكيد الطلب
 *   GET  /api/points/admin/config -> (أدمن) قراءة الإعدادات
 *   PUT  /api/points/admin/config -> (أدمن) تعديل الإعدادات
 */
import { Router } from "express";
import { db, pool } from "@workspace/db";
import { usersTable, pointsTransactionsTable, cartItemsTable, productsTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { loadPointsConfig, calcRedemption, calcEarnedPoints, type PointsConfig } from "../lib/points";

const router = Router();

function getUserIdFromToken(token: string | undefined): number | null {
  if (!token) return null;
  try {
    const decoded = Buffer.from(token.replace("Bearer ", ""), "base64").toString("utf-8");
    const userId = parseInt(decoded.split(":")[0]);
    return isNaN(userId) ? null : userId;
  } catch { return null; }
}

async function isAdmin(userId: number | null): Promise<boolean> {
  if (!userId) return false;
  const u = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  return u[0]?.role === "admin";
}

/**
 * احتساب قيمة المنتجات المؤهلة للنقاط من سلة العميل
 * (يستثني المنتجات المعطّل عليها النظام).
 */
async function calcEligibleSubtotal(userId: number): Promise<{ subtotal: number; potentialPoints: number; cfg: PointsConfig }> {
  const cfg = await loadPointsConfig();
  const items = await db.select().from(cartItemsTable).where(eq(cartItemsTable.userId, userId));
  let subtotal = 0;
  let potentialPoints = 0;
  for (const it of items) {
    const ps = await db.select().from(productsTable).where(eq(productsTable.id, it.productId)).limit(1);
    const p = ps[0];
    if (!p) continue;
    if (p.pointsExcluded) continue;
    const price = parseFloat(String(p.price));
    const lineTotal = price * it.quantity;
    subtotal += lineTotal;
    const mult = parseFloat(String(p.pointsMultiplier ?? "1")) || 1;
    potentialPoints += calcEarnedPoints(lineTotal, mult, cfg);
  }
  return { subtotal, potentialPoints, cfg };
}

router.get("/", async (req, res) => {
  const userId = getUserIdFromToken(req.headers.authorization);
  const cfg = await loadPointsConfig();
  if (!userId) { res.json({ balance: 0, config: cfg }); return; }
  const u = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  res.json({ balance: u[0]?.pointsBalance ?? 0, config: cfg });
});

router.get("/transactions", async (req, res) => {
  const userId = getUserIdFromToken(req.headers.authorization);
  if (!userId) { res.status(401).json({ error: "Unauthorized" }); return; }
  const txs = await db.select().from(pointsTransactionsTable)
    .where(eq(pointsTransactionsTable.userId, userId))
    .orderBy(desc(pointsTransactionsTable.createdAt))
    .limit(50);
  res.json(txs);
});

router.post("/preview", async (req, res) => {
  const userId = getUserIdFromToken(req.headers.authorization);
  if (!userId) { res.status(401).json({ error: "Unauthorized" }); return; }
  const requestedPoints = Math.max(0, parseInt(String(req.body?.points ?? 0)) || 0);

  const u = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  const balance = u[0]?.pointsBalance ?? 0;
  const { subtotal, potentialPoints, cfg } = await calcEligibleSubtotal(userId);

  const result = calcRedemption({
    requestedPoints,
    userBalance: balance,
    productsSubtotalIqd: subtotal,
    cfg,
  });
  res.json({
    balance,
    eligibleSubtotal: subtotal,
    potentialEarnPoints: potentialPoints,
    config: cfg,
    ...result,
  });
});

// ==================== ADMIN ====================

router.get("/admin/config", async (req, res) => {
  const userId = getUserIdFromToken(req.headers.authorization);
  if (!await isAdmin(userId)) { res.status(403).json({ error: "Forbidden" }); return; }
  res.json(await loadPointsConfig());
});

/**
 * تعديل إعدادات النقاط لمنتج محدد (استثناء / مضاعف).
 */
router.put("/admin/product/:id", async (req, res) => {
  const userId = getUserIdFromToken(req.headers.authorization);
  if (!await isAdmin(userId)) { res.status(403).json({ error: "Forbidden" }); return; }
  const productId = parseInt(req.params.id);
  if (isNaN(productId)) { res.status(400).json({ error: "Invalid product id" }); return; }
  const body = req.body ?? {};
  const updates: { pointsExcluded?: boolean; pointsMultiplier?: string } = {};
  if (typeof body.pointsExcluded === "boolean") updates.pointsExcluded = body.pointsExcluded;
  if (body.pointsMultiplier !== undefined) {
    const m = parseFloat(String(body.pointsMultiplier));
    if (Number.isFinite(m) && m >= 0 && m <= 10) updates.pointsMultiplier = m.toFixed(2);
  }
  if (Object.keys(updates).length === 0) { res.status(400).json({ error: "No valid fields" }); return; }
  await db.update(productsTable).set(updates).where(eq(productsTable.id, productId));
  const p = await db.select().from(productsTable).where(eq(productsTable.id, productId)).limit(1);
  res.json({ id: productId, pointsExcluded: p[0]?.pointsExcluded, pointsMultiplier: p[0]?.pointsMultiplier });
});

router.put("/admin/config", async (req, res) => {
  const userId = getUserIdFromToken(req.headers.authorization);
  if (!await isAdmin(userId)) { res.status(403).json({ error: "Forbidden" }); return; }
  const body = req.body ?? {};
  const updates: [string, string][] = [];
  const map: Record<string, string> = {
    enabled: "points_enabled",
    earnPerIqd: "points_earn_per_iqd",
    earnPoints: "points_earn_points",
    redeemPoints: "points_redeem_points",
    redeemIqd: "points_redeem_iqd",
    minOrderToRedeem: "points_min_order",
    maxDiscountPercent: "points_max_discount_percent",
  };
  for (const [k, dbKey] of Object.entries(map)) {
    if (body[k] !== undefined && body[k] !== null) {
      updates.push([dbKey, String(body[k])]);
    }
  }
  for (const [k, v] of updates) {
    await pool.query(
      `INSERT INTO settings (key, value, updated_at) VALUES ($1, $2, NOW())
       ON CONFLICT (key) DO UPDATE SET value = $2, updated_at = NOW()`,
      [k, v]
    );
  }
  res.json(await loadPointsConfig());
});

export default router;
