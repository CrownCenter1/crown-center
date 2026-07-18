import { Router } from "express";
import { sql } from "drizzle-orm";
import { db } from "@workspace/db";
import { ordersTable, usersTable, productsTable, orderItemsTable } from "@workspace/db";
import { count, sum, eq, desc } from "drizzle-orm";

const router = Router();

const MONTH_NAMES: Record<string, string> = {
  "01": "يناير", "02": "فبراير", "03": "مارس", "04": "أبريل",
  "05": "مايو", "06": "يونيو", "07": "يوليو", "08": "أغسطس",
  "09": "سبتمبر", "10": "أكتوبر", "11": "نوفمبر", "12": "ديسمبر",
};

router.get("/dashboard", async (_req, res) => {
  const [totalOrdersResult] = await db.select({ count: count() }).from(ordersTable);
  const [totalRevenueResult] = await db.select({ total: sum(ordersTable.total) }).from(ordersTable);
  const [totalUsersResult] = await db.select({ count: count() }).from(usersTable);
  const [totalProductsResult] = await db.select({ count: count() }).from(productsTable);
  const [pendingResult] = await db.select({ count: count() }).from(ordersTable).where(eq(ordersTable.status, "pending"));

  const recentOrders = await db.select().from(ordersTable).orderBy(desc(ordersTable.createdAt)).limit(5);

  const statuses = ["pending", "confirmed", "shipped", "delivered", "cancelled"];
  const ordersByStatus = await Promise.all(statuses.map(async (status) => {
    const [result] = await db.select({ count: count() }).from(ordersTable).where(eq(ordersTable.status, status));
    return { status, count: result?.count ?? 0 };
  }));

  const monthlyRaw = await db.execute(sql`
    SELECT
      TO_CHAR(created_at AT TIME ZONE 'UTC', 'YYYY-MM') AS month_key,
      TO_CHAR(created_at AT TIME ZONE 'UTC', 'MM') AS month_num,
      COUNT(*)::int AS order_count,
      COALESCE(SUM(total), 0)::numeric AS revenue
    FROM orders
    WHERE created_at >= NOW() - INTERVAL '12 months'
    GROUP BY month_key, month_num
    ORDER BY month_key
  `);

  const revenueByMonth = (monthlyRaw.rows as { month_key: string; month_num: string; order_count: number; revenue: string }[]).map((r) => ({
    monthKey: r.month_key,
    month: MONTH_NAMES[r.month_num] ?? r.month_key,
    orderCount: Number(r.order_count),
    revenue: parseFloat(r.revenue),
  }));

  res.json({
    totalOrders: totalOrdersResult?.count ?? 0,
    totalRevenue: parseFloat(String(totalRevenueResult?.total ?? 0)),
    totalUsers: totalUsersResult?.count ?? 0,
    totalProducts: totalProductsResult?.count ?? 0,
    pendingOrders: pendingResult?.count ?? 0,
    recentOrders: await Promise.all(recentOrders.map(async (order) => {
      const items = await db.select().from(orderItemsTable).where(eq(orderItemsTable.orderId, order.id));
      return {
        id: order.id, userId: order.userId, total: parseFloat(String(order.total)),
        status: order.status, paymentMethod: order.paymentMethod, address: order.address,
        phone: order.phone, notes: order.notes, createdAt: order.createdAt,
        items: items.map(i => ({
          id: i.id, productId: i.productId, quantity: i.quantity,
          price: parseFloat(String(i.price)), subtotal: parseFloat(String(i.subtotal)),
          product: {
            id: i.productId, name: "منتج", nameAr: "منتج", description: "", descriptionAr: "",
            price: parseFloat(String(i.price)), originalPrice: null, discountPercent: null, imageUrl: "",
            images: [], categoryId: 1, category: null, stock: 0, rating: 0, reviewCount: 0,
            isFeatured: false, isNew: false, brand: "", createdAt: new Date(),
          }
        })),
        user: null,
      };
    })),
    ordersByStatus,
    revenueByMonth,
  });
});

router.get("/top-products", async (_req, res) => {
  const products = await db.select().from(productsTable).orderBy(desc(productsTable.rating)).limit(5);
  res.json(products.map(p => ({
    id: p.id, name: p.name, nameAr: p.nameAr, description: p.description, descriptionAr: p.descriptionAr,
    price: parseFloat(String(p.price)), originalPrice: p.originalPrice ? parseFloat(String(p.originalPrice)) : null,
    discountPercent: p.discountPercent, imageUrl: p.imageUrl, images: p.images, categoryId: p.categoryId,
    category: null, stock: p.stock, rating: parseFloat(String(p.rating)), reviewCount: p.reviewCount,
    isFeatured: p.isFeatured, isNew: p.isNew, brand: p.brand, createdAt: p.createdAt,
  })));
});

export default router;
