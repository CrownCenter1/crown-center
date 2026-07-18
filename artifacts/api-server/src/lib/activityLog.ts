import { db, adminActivityLogsTable, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { logger } from "./logger";

function getUserIdFromToken(token: string | undefined): number | null {
  if (!token) return null;
  try {
    const decoded = Buffer.from(token.replace("Bearer ", ""), "base64").toString("utf-8");
    const userId = parseInt(decoded.split(":")[0]);
    return isNaN(userId) ? null : userId;
  } catch { return null; }
}

export async function logActivity(
  token: string | undefined,
  action: string,
  details?: string,
  entityType?: string,
  entityId?: number,
) {
  try {
    const adminId = getUserIdFromToken(token);
    let adminName = "النظام";
    if (adminId) {
      const users = await db.select({ name: usersTable.name }).from(usersTable).where(eq(usersTable.id, adminId)).limit(1);
      if (users[0]?.name) adminName = users[0].name;
    }
    await db.insert(adminActivityLogsTable).values({
      adminId: adminId ?? 0,
      adminName,
      action,
      details: details ?? null,
      entityType: entityType ?? null,
      entityId: entityId ?? null,
    });
  } catch (err) {
    logger.error({ err, action, entityType }, "Failed to write activity log");
  }
}
