import { Router } from "express";
import { db } from "@workspace/db";
import { reviewsTable, productsTable } from "@workspace/db";
import { eq, avg, count } from "drizzle-orm";

const router = Router();

function getUserIdFromToken(token: string | undefined): number {
  if (!token) return 1;
  try {
    const decoded = Buffer.from(token.replace("Bearer ", ""), "base64").toString("utf-8");
    const userId = parseInt(decoded.split(":")[0]);
    return isNaN(userId) ? 1 : userId;
  } catch { return 1; }
}

router.get("/:productId", async (req, res) => {
  const productId = parseInt(req.params.productId);
  const reviews = await db.select().from(reviewsTable).where(eq(reviewsTable.productId, productId));
  res.json(reviews.map(r => ({
    id: r.id, productId: r.productId, userId: r.userId, userName: r.userName,
    rating: r.rating, comment: r.comment, createdAt: r.createdAt,
  })));
});

router.post("/:productId", async (req, res) => {
  const productId = parseInt(req.params.productId);
  const userId = getUserIdFromToken(req.headers.authorization);
  const { rating, comment } = req.body;
  const [review] = await db.insert(reviewsTable).values({
    productId, userId, userName: "مستخدم كراون", rating, comment,
  }).returning();
  
  const stats = await db.select({
    avgRating: avg(reviewsTable.rating),
    totalCount: count(reviewsTable.id),
  }).from(reviewsTable).where(eq(reviewsTable.productId, productId));
  
  if (stats[0]) {
    await db.update(productsTable).set({
      rating: String(parseFloat(String(stats[0].avgRating ?? 0)).toFixed(2)),
      reviewCount: stats[0].totalCount,
    }).where(eq(productsTable.id, productId));
  }
  
  res.status(201).json({
    id: review.id, productId: review.productId, userId: review.userId, userName: review.userName,
    rating: review.rating, comment: review.comment, createdAt: review.createdAt,
  });
});

export default router;
