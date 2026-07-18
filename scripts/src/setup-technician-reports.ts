import { Client } from "pg";

async function main() {
  const databaseUrl = process.env.APP_DATABASE_URL ?? process.env.DATABASE_URL;
  if (!databaseUrl) { console.error("No DB URL found"); process.exit(1); }

  const client = new Client({ connectionString: databaseUrl, ssl: { rejectUnauthorized: false } });
  await client.connect();
  console.log("Connected to database.");

  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS technician_reports (
        id SERIAL PRIMARY KEY,
        technician_id INTEGER NOT NULL REFERENCES technicians(id) ON DELETE CASCADE,
        technician_name TEXT NOT NULL,
        reporter_name TEXT,
        reporter_contact TEXT,
        reason TEXT NOT NULL,
        details TEXT,
        is_reviewed BOOLEAN NOT NULL DEFAULT false,
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      )
    `);
    console.log("✅ technician_reports table created!");
  } catch (e) {
    console.error("❌ Error:", (e as Error).message);
  }

  await client.end();
  process.exit(0);
}

main().catch((e) => { console.error(e); process.exit(1); });
