import { Client } from "pg";
import { writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";

const TABLES = [
  "users",
  "categories",
  "products",
  "cart_items",
  "wishlist",
  "orders",
  "order_items",
  "reviews",
  "notifications",
];

async function main() {
  const databaseUrl = process.env.APP_DATABASE_URL ?? process.env.DATABASE_URL;
  if (!databaseUrl) {
    console.error("ERROR: APP_DATABASE_URL or DATABASE_URL is not set");
    process.exit(1);
  }

  const client = new Client({ connectionString: databaseUrl });
  await client.connect();
  console.log("Connected to database successfully");

  const backup: Record<string, unknown[]> = {};
  let totalRows = 0;

  for (const table of TABLES) {
    try {
      const result = await client.query(`SELECT * FROM ${table} ORDER BY id`);
      backup[table] = result.rows;
      totalRows += result.rows.length;
      console.log(`  ${table}: ${result.rows.length} rows`);
    } catch (err) {
      console.warn(`  ${table}: skipped (${(err as Error).message})`);
      backup[table] = [];
    }
  }

  await client.end();

  const backupsDir = join(process.cwd(), "backups");
  if (!existsSync(backupsDir)) {
    mkdirSync(backupsDir, { recursive: true });
  }

  const timestamp = new Date().toISOString().replace(/[:.]/g, "-").split(".")[0];
  const filename = join(backupsDir, `crown-backup-${timestamp}.json`);

  const output = {
    metadata: {
      project: "crown-center",
      created_at: new Date().toISOString(),
      total_rows: totalRows,
      tables: TABLES,
    },
    data: backup,
  };

  writeFileSync(filename, JSON.stringify(output, null, 2), "utf-8");

  console.log("\n========================================");
  console.log("Backup completed successfully!");
  console.log("========================================");
  console.log(`File: ${filename}`);
  console.log(`Total rows: ${totalRows}`);
  console.log(`Size: ${(Buffer.byteLength(JSON.stringify(output)) / 1024).toFixed(2)} KB`);
  console.log("\nNext step: Download this file and upload it to Google Drive");
  console.log(`(crowncenter.store@gmail.com)`);
}

main().catch((err) => {
  console.error("Backup failed:", err);
  process.exit(1);
});
