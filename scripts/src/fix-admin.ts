import pg from "pg";

const { Client } = pg;

const client = new Client({ connectionString: process.env.APP_DATABASE_URL });
await client.connect();

// Show current state first
const { rows: before } = await client.query("SELECT id, name, email, role FROM users ORDER BY id");
console.log("Users before:", JSON.stringify(before, null, 2));

// Get IDs of non-admin users
const { rows: nonAdmins } = await client.query(
  "SELECT id FROM users WHERE email != 'crowncenter.store@gmail.com'"
);
const ids = nonAdmins.map((r: { id: number }) => r.id);
console.log("Non-admin user IDs to delete:", ids);

if (ids.length > 0) {
  // Delete order items linked to their orders
  await client.query(
    `DELETE FROM order_items WHERE order_id IN (SELECT id FROM orders WHERE user_id = ANY($1::int[]))`,
    [ids]
  );
  console.log("Deleted order items for non-admin users");

  // Delete orders for non-admin users
  await client.query("DELETE FROM orders WHERE user_id = ANY($1::int[])", [ids]);
  console.log("Deleted orders for non-admin users");

  // Now delete the users
  const { rowCount } = await client.query(
    "DELETE FROM users WHERE email != 'crowncenter.store@gmail.com'"
  );
  console.log(`Deleted ${rowCount} non-admin users`);
}

// Show final state
const { rows: after } = await client.query("SELECT id, name, email, role FROM users ORDER BY id");
console.log("Final users:", JSON.stringify(after, null, 2));

await client.end();
process.exit(0);
