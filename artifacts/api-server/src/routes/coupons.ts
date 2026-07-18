import { Router } from "express";
import { pool } from "@workspace/db";

const router = Router();

function getUserIdFromToken(token: string | undefined): number | null {
  if (!token) return null;
  try {
    const decoded = Buffer.from(token.replace("Bearer ", ""), "base64").toString("utf-8");
    const userId = parseInt(decoded.split(":")[0]);
    return isNaN(userId) ? null : userId;
  } catch { return null; }
}

function formatCoupon(c: Record<string, unknown>, uses?: unknown[]) {
  return {
    id: c.id,
    code: c.code,
    discountPercent: c.discount_percent,
    maxUses: c.max_uses,
    usedCount: c.used_count,
    isActive: c.is_active,
    expiresAt: c.expires_at,
    minOrderAmount: c.min_order_amount ?? 0,
    createdAt: c.created_at,
    uses: uses ?? [],
  };
}

router.get("/", async (_req, res) => {
  const result = await pool.query(`
    SELECT c.*,
      COALESCE(json_agg(json_build_object('id', cu.id, 'userId', cu.user_id, 'orderId', cu.order_id, 'usedAt', cu.used_at, 'userName', u.name, 'userEmail', u.email)) FILTER (WHERE cu.id IS NOT NULL), '[]') as uses
    FROM coupons c
    LEFT JOIN coupon_uses cu ON cu.coupon_id = c.id
    LEFT JOIN users u ON u.id = cu.user_id
    GROUP BY c.id
    ORDER BY c.created_at DESC
  `);
  res.json((result.rows as Record<string, unknown>[]).map(c => formatCoupon(c, c.uses as unknown[])));
});

router.post("/", async (req, res) => {
  const { code, discountPercent, maxUses, expiresAt, minOrderAmount } = req.body;
  if (!code || !discountPercent) { res.status(400).json({ error: "code and discountPercent required" }); return; }
  const result = await pool.query(
    `INSERT INTO coupons (code, discount_percent, max_uses, expires_at, min_order_amount) VALUES ($1, $2, $3, $4, $5) RETURNING *`,
    [code.toUpperCase(), discountPercent, maxUses ?? 1, expiresAt ?? null, minOrderAmount ?? 0]
  );
  res.status(201).json(formatCoupon(result.rows[0] as Record<string, unknown>));
});

router.put("/:id/toggle", async (req, res) => {
  const id = parseInt(req.params.id);
  const result = await pool.query(`UPDATE coupons SET is_active = NOT is_active WHERE id = $1 RETURNING *`, [id]);
  if (result.rows.length === 0) { res.status(404).json({ error: "Not found" }); return; }
  res.json(formatCoupon(result.rows[0] as Record<string, unknown>));
});

router.delete("/:id", async (req, res) => {
  await pool.query(`DELETE FROM coupons WHERE id = $1`, [parseInt(req.params.id)]);
  res.status(204).end();
});

router.post("/apply", async (req, res) => {
  const { code, cartTotal } = req.body;
  const userId = getUserIdFromToken(req.headers.authorization);
  if (!code) { res.status(400).json({ error: "code required" }); return; }
  const result = await pool.query(
    `SELECT * FROM coupons WHERE UPPER(code) = UPPER($1) AND is_active = TRUE`, [code]
  );
  if (result.rows.length === 0) { res.status(404).json({ error: "الكوبون غير صالح أو منتهي الصلاحية" }); return; }
  const c = result.rows[0] as Record<string, unknown>;
  if ((c.used_count as number) >= (c.max_uses as number)) { res.status(400).json({ error: "تم استنفاد هذا الكوبون" }); return; }
  if (c.expires_at && new Date(c.expires_at as string) < new Date()) { res.status(400).json({ error: "انتهت صلاحية هذا الكوبون" }); return; }
  const minAmount = (c.min_order_amount as number) ?? 0;
  if (minAmount > 0 && cartTotal !== undefined && Number(cartTotal) < minAmount) {
    res.status(400).json({ error: `هذا الكوبون يشترط طلباً لا يقل عن ${Number(minAmount).toLocaleString("ar-IQ")} د.ع` });
    return;
  }
  if (userId) {
    const already = await pool.query(`SELECT id FROM coupon_uses WHERE coupon_id = $1 AND user_id = $2`, [c.id, userId]);
    if (already.rows.length > 0) { res.status(400).json({ error: "لقد استخدمت هذا الكوبون من قبل" }); return; }
  }
  res.json({ id: c.id, code: c.code, discountPercent: c.discount_percent, minOrderAmount: c.min_order_amount ?? 0 });
});

router.post("/redeem", async (req, res) => {
  const { code, orderId } = req.body;
  const userId = getUserIdFromToken(req.headers.authorization);
  if (!code) { res.status(400).json({ error: "code required" }); return; }
  const result = await pool.query(`SELECT * FROM coupons WHERE UPPER(code) = UPPER($1)`, [code]);
  if (result.rows.length === 0) { res.status(404).json({ error: "Not found" }); return; }
  const c = result.rows[0] as Record<string, unknown>;
  await pool.query(`UPDATE coupons SET used_count = used_count + 1 WHERE id = $1`, [c.id]);
  await pool.query(`INSERT INTO coupon_uses (coupon_id, user_id, order_id) VALUES ($1, $2, $3)`, [c.id, userId ?? 0, orderId ?? null]);
  res.json({ success: true });
});

export default router;
