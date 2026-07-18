import { Client } from "pg";

async function main() {
  const databaseUrl = process.env.APP_DATABASE_URL ?? process.env.DATABASE_URL;
  if (!databaseUrl) { console.error("No DB URL"); process.exit(1); }

  const client = new Client({ connectionString: databaseUrl, ssl: { rejectUnauthorized: false } });
  await client.connect();

  const tables = await client.query(`SELECT table_name FROM information_schema.tables WHERE table_schema='public' ORDER BY table_name`);
  console.log("Tables:", tables.rows.map((r: {table_name: string}) => r.table_name).join(", "));

  const products = await client.query(`SELECT COUNT(*) FROM products WHERE deleted_at IS NULL`);
  console.log("Active products:", products.rows[0].count);

  const cols = await client.query(`SELECT column_name FROM information_schema.columns WHERE table_name='products' ORDER BY ordinal_position`);
  console.log("Products columns:", cols.rows.map((r: {column_name: string}) => r.column_name).join(", "));

  await client.end();
}
main().catch(e => { console.error(e.message); process.exit(1); });
