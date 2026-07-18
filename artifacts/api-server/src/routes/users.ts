import { Router } from "express";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { logActivity } from "../lib/activityLog";

const router = Router();

function getUserIdFromToken(token: string | undefined): number | null {
  if (!token) return null;
  try {
    const decoded = Buffer.from(token.replace("Bearer ", ""), "base64").toString("utf-8");
    const userId = parseInt(decoded.split(":")[0]);
    return isNaN(userId) ? null : userId;
  } catch {
    return null;
  }
}

function formatRow(row: typeof usersTable.$inferSelect) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone ?? null,
    address: row.address ?? null,
    role: row.role,
    isBanned: row.isBanned,
    createdAt: row.createdAt,
  };
}

router.get("/", async (_req, res) => {
  const rows = await db.select().from(usersTable).orderBy(usersTable.createdAt);
  res.json(rows.map(formatRow));
});

router.get("/me", async (req, res) => {
  const token = req.headers.authorization;
  const userId = getUserIdFromToken(token);
  if (!userId) { res.status(401).json({ error: "Unauthorized" }); return; }
  const rows = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  if (rows.length === 0) { res.status(404).json({ error: "Not found" }); return; }
  res.json(formatRow(rows[0]));
});

router.put("/me", async (req, res) => {
  const token = req.headers.authorization;
  const userId = getUserIdFromToken(token);
  if (!userId) { res.status(401).json({ error: "Unauthorized" }); return; }
  const { name, phone, address } = req.body;
  const updated = await db
    .update(usersTable)
    .set({ name: name ?? undefined, phone: phone ?? null, address: address ?? null })
    .where(eq(usersTable.id, userId))
    .returning();
  if (updated.length === 0) { res.status(404).json({ error: "Not found" }); return; }
  res.json(formatRow(updated[0]));
});

router.get("/:id/activity", async (req, res) => {
  const id = parseInt(req.params.id);
  const { pool } = await import("@workspace/db");
  const ordersResult = await pool.query(
    `SELECT o.id, o.total, o.status, o.payment_method, o.address, o.phone, o.created_at,
            COUNT(oi.id) as item_count
     FROM orders o
     LEFT JOIN order_items oi ON oi.order_id = o.id
     WHERE o.user_id = $1
     GROUP BY o.id
     ORDER BY o.created_at DESC`,
    [id]
  );
  res.json({
    orders: (ordersResult.rows as Record<string, unknown>[]).map((r) => ({
      id: r.id,
      total: parseFloat(String(r.total)),
      status: r.status,
      paymentMethod: r.payment_method,
      address: r.address,
      phone: r.phone,
      createdAt: r.created_at,
      itemCount: Number(r.item_count),
    })),
  });
});

router.put("/:id/ban", async (req, res) => {
  const id = parseInt(req.params.id);
  const { banned } = req.body;
  const updated = await db
    .update(usersTable)
    .set({ isBanned: banned === true })
    .where(eq(usersTable.id, id))
    .returning();
  if (updated.length === 0) { res.status(404).json({ error: "Not found" }); return; }
  const action = banned === true ? "حظر مستخدم" : "رفع حظر مستخدم";
  logActivity(req.headers.authorization, action, `المستخدم: ${updated[0].name} (${updated[0].email})`, "user", id).catch(() => {});
  res.json(formatRow(updated[0]));
});

export default router;
