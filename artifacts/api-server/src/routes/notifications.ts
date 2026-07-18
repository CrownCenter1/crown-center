import { Router } from "express";
import { db } from "@workspace/db";
import { notificationsTable, usersTable } from "@workspace/db";
import { count, desc, eq } from "drizzle-orm";
import { sendPushToAll } from "./push";

const router = Router();

router.get("/", async (_req, res) => {
  const notifications = await db
    .select()
    .from(notificationsTable)
    .orderBy(desc(notificationsTable.sentAt));
  res.json(
    notifications.map((n) => ({
      id: n.id,
      title: n.title,
      message: n.message,
      sentAt: n.sentAt,
      recipientCount: n.recipientCount,
    }))
  );
});

router.get("/count", async (_req, res) => {
  const [result] = await db.select({ count: count() }).from(notificationsTable);
  res.json({ count: result?.count ?? 0 });
});

router.post("/", async (req, res) => {
  const { title, message } = req.body;
  if (!title || !message) {
    res.status(400).json({ error: "Title and message are required" });
    return;
  }
  const [usersCount] = await db
    .select({ count: count() })
    .from(usersTable);
  const recipientCount = usersCount?.count ?? 0;
  const [notification] = await db
    .insert(notificationsTable)
    .values({ title, message, recipientCount })
    .returning();

  sendPushToAll(title, message, "/").catch(() => {});

  res.status(201).json({
    id: notification.id,
    title: notification.title,
    message: notification.message,
    sentAt: notification.sentAt,
    recipientCount: notification.recipientCount,
  });
});

router.delete("/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  await db.delete(notificationsTable).where(eq(notificationsTable.id, id));
  res.status(204).end();
});

export default router;
