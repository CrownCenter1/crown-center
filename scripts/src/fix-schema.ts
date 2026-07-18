import { Client } from "pg";

async function main() {
  const databaseUrl = process.env.APP_DATABASE_URL ?? process.env.DATABASE_URL;
  if (!databaseUrl) { console.error("No DB URL"); process.exit(1); }

  const client = new Client({ connectionString: databaseUrl, ssl: { rejectUnauthorized: false } });
  await client.connect();
  console.log("Connected.");

  const queries = [
    `ALTER TABLE products ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP`,
    `ALTER TABLE products ADD COLUMN IF NOT EXISTS is_featured BOOLEAN DEFAULT false`,
    `ALTER TABLE products ADD COLUMN IF NOT EXISTS is_new BOOLEAN DEFAULT false`,
    `ALTER TABLE products ADD COLUMN IF NOT EXISTS badge TEXT`,
    `ALTER TABLE products ADD COLUMN IF NOT EXISTS wholesale_price NUMERIC(10,2)`,
    `ALTER TABLE products ADD COLUMN IF NOT EXISTS subcategory_id INTEGER`,
    `ALTER TABLE products ADD COLUMN IF NOT EXISTS discount_percent NUMERIC(5,2)`,
    `ALTER TABLE products ADD COLUMN IF NOT EXISTS original_price NUMERIC(10,2)`,
    `ALTER TABLE products ADD COLUMN IF NOT EXISTS images JSONB DEFAULT '[]'`,
  ];

  for (const q of queries) {
    try {
      await client.query(q);
      console.log("OK:", q.slice(0, 60));
    } catch (e) {
      console.log("Skip:", (e as Error).message.slice(0, 80));
    }
  }

  const cols = await client.query(`SELECT column_name FROM information_schema.columns WHERE table_name='products' ORDER BY ordinal_position`);
  console.log("\nProducts columns now:", cols.rows.map((r: {column_name: string}) => r.column_name).join(", "));

  const count = await client.query(`SELECT COUNT(*) FROM products WHERE deleted_at IS NULL`);
  console.log("Active products:", count.rows[0].count);

  await client.end();
  console.log("Done.");
}

main().catch(e => { console.error(e.message); process.exit(1); });
