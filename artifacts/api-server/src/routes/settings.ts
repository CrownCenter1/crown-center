import { Router } from "express";
import { pool } from "@workspace/db";

const router = Router();

async function ensureTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
}

router.get("/", async (_req, res) => {
  await ensureTable();
  const result = await pool.query(`SELECT key, value FROM settings`);
  const map: Record<string, string> = {};
  for (const row of result.rows as { key: string; value: string }[]) {
    map[row.key] = row.value;
  }
  res.json(map);
});

router.put("/", async (req, res) => {
  await ensureTable();
  const updates = req.body as Record<string, string>;
  for (const [key, value] of Object.entries(updates)) {
    await pool.query(
      `INSERT INTO settings (key, value, updated_at)
       VALUES ($1, $2, NOW())
       ON CONFLICT (key) DO UPDATE SET value = $2, updated_at = NOW()`,
      [key, value]
    );
  }
  const result = await pool.query(`SELECT key, value FROM settings`);
  const map: Record<string, string> = {};
  for (const row of result.rows as { key: string; value: string }[]) {
    map[row.key] = row.value;
  }
  res.json(map);
});

export default router;
