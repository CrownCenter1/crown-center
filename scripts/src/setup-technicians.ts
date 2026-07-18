import { Client } from "pg";

async function main() {
  const databaseUrl = process.env.APP_DATABASE_URL ?? process.env.DATABASE_URL;
  if (!databaseUrl) { console.error("No DB URL found"); process.exit(1); }

  const client = new Client({ connectionString: databaseUrl, ssl: { rejectUnauthorized: false } });
  await client.connect();
  console.log("Connected to database.");

  const queries = [
    `DO $$ BEGIN
       CREATE TYPE technician_status AS ENUM ('pending', 'approved', 'rejected', 'suspended');
     EXCEPTION WHEN duplicate_object THEN NULL;
     END $$`,
    `CREATE TABLE IF NOT EXISTS technicians (
      id SERIAL PRIMARY KEY,
      full_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      whatsapp TEXT NOT NULL,
      governorate TEXT NOT NULL,
      district TEXT NOT NULL,
      address TEXT NOT NULL,
      bio TEXT NOT NULL,
      service_areas TEXT NOT NULL,
      id_image_url TEXT NOT NULL,
      profile_image_url TEXT,
      works_images TEXT[] DEFAULT '{}',
      service_type TEXT NOT NULL DEFAULT 'cameras',
      status technician_status NOT NULL DEFAULT 'pending',
      rating NUMERIC(3,2) NOT NULL DEFAULT 0,
      review_count INTEGER NOT NULL DEFAULT 0,
      admin_notes TEXT,
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP NOT NULL DEFAULT NOW()
    )`,
    `CREATE TABLE IF NOT EXISTS technician_reviews (
      id SERIAL PRIMARY KEY,
      technician_id INTEGER NOT NULL REFERENCES technicians(id) ON DELETE CASCADE,
      user_id INTEGER,
      user_name TEXT NOT NULL,
      rating INTEGER NOT NULL,
      comment TEXT,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    )`,
  ];

  for (const q of queries) {
    try {
      await client.query(q);
      console.log("✅ OK:", q.slice(0, 60).replace(/\s+/g, " "));
    } catch (e) {
      console.error("❌ Error:", (e as Error).message);
    }
  }

  await client.end();
  console.log("\n✅ Technicians tables created successfully!");
  process.exit(0);
}

main().catch((e) => { console.error(e); process.exit(1); });
