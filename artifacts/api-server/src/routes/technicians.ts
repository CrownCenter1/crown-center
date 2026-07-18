import { Router } from "express";
import { db } from "@workspace/db";
import { techniciansTable, technicianReviewsTable, notificationsTable, technicianReportsTable, usersTable } from "@workspace/db";
import { eq, and, ilike, or, desc, sql, count } from "drizzle-orm";
import { sendPushToUser } from "./push";

const router = Router();

function fmtTechnician(t: typeof techniciansTable.$inferSelect) {
  return {
    id: t.id,
    fullName: t.fullName,
    phone: t.phone,
    whatsapp: t.whatsapp,
    governorate: t.governorate,
    district: t.district,
    address: t.address,
    bio: t.bio,
    serviceAreas: t.serviceAreas,
    idImageUrl: t.idImageUrl,
    profileImageUrl: t.profileImageUrl,
    worksImages: t.worksImages ?? [],
    serviceType: t.serviceType,
    status: t.status,
    rating: parseFloat(String(t.rating ?? 0)),
    reviewCount: t.reviewCount,
    adminNotes: t.adminNotes,
    createdAt: t.createdAt,
  };
}

// GET /api/technicians - list approved technicians
router.get("/", async (req, res) => {
  const { governorate, district, serviceType, search } = req.query as Record<string, string>;
  const conditions = [eq(techniciansTable.status, "approved")];

  if (governorate) conditions.push(eq(techniciansTable.governorate, governorate));
  if (district) conditions.push(eq(techniciansTable.district, district));
  if (serviceType) conditions.push(eq(techniciansTable.serviceType, serviceType));
  if (search) {
    conditions.push(
      or(
        ilike(techniciansTable.fullName, `%${search}%`),
        ilike(techniciansTable.serviceAreas, `%${search}%`),
        ilike(techniciansTable.bio, `%${search}%`),
      )!
    );
  }

  const technicians = await db.select().from(techniciansTable)
    .where(and(...conditions))
    .orderBy(desc(techniciansTable.rating));

  res.json(technicians.map(fmtTechnician));
});

// GET /api/technicians/admin - all technicians for admin
router.get("/admin", async (_req, res) => {
  const technicians = await db.select().from(techniciansTable)
    .orderBy(desc(techniciansTable.createdAt));
  res.json(technicians.map(fmtTechnician));
});

// POST /api/technicians/apply - submit application
router.post("/apply", async (req, res) => {
  const { fullName, phone, whatsapp, governorate, district, address, bio, serviceAreas, idImageUrl, profileImageUrl, serviceType } = req.body as Record<string, string>;

  if (!fullName || !phone || !whatsapp || !governorate || !district || !address || !bio || !serviceAreas || !idImageUrl) {
    res.status(400).json({ error: "جميع الحقول المطلوبة يجب ملؤها" });
    return;
  }

  const [technician] = await db.insert(techniciansTable).values({
    fullName, phone, whatsapp, governorate, district, address, bio, serviceAreas,
    idImageUrl, profileImageUrl: profileImageUrl || null,
    serviceType: serviceType || "cameras",
    status: "pending",
  }).returning();

  res.json({ success: true, id: technician?.id });
});

// GET /api/technicians/:id - get single technician
router.get("/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  const [technician] = await db.select().from(techniciansTable)
    .where(eq(techniciansTable.id, id));

  if (!technician) {
    res.status(404).json({ error: "الفني غير موجود" });
    return;
  }

  const reviews = await db.select().from(technicianReviewsTable)
    .where(eq(technicianReviewsTable.technicianId, id))
    .orderBy(desc(technicianReviewsTable.createdAt));

  res.json({ ...fmtTechnician(technician), reviews });
});

// PATCH /api/technicians/:id/status - admin change status
router.patch("/:id/status", async (req, res) => {
  const id = parseInt(req.params.id);
  const { status, adminNotes } = req.body as { status: "approved" | "rejected" | "suspended" | "pending"; adminNotes?: string };

  const [updated] = await db.update(techniciansTable)
    .set({ status, adminNotes: adminNotes || null, updatedAt: new Date() })
    .where(eq(techniciansTable.id, id))
    .returning();

  if (!updated) {
    res.status(404).json({ error: "الفني غير موجود" });
    return;
  }

  // إرسال إشعار للفني فقط عند الموافقة
  if (status === "approved") {
    try {
      const title = "🏆 تم اعتمادك كفني — مركز كراون";
      const message = `مبروك ${updated.fullName}! تمت الموافقة على طلبك وأصبح اسمك يظهر في دليل الفنيين المعتمدين. شكراً لثقتك بمركز كراون.`;
      // البحث عن المستخدم بنفس رقم الهاتف
      const [user] = await db.select({ id: usersTable.id }).from(usersTable)
        .where(eq(usersTable.phone, updated.phone));
      if (user) {
        sendPushToUser(user.id, title, message, `/technicians/${id}`).catch(() => {});
      }
    } catch {}
  }

  res.json(fmtTechnician(updated));
});

// PUT /api/technicians/:id - admin edit technician
router.put("/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  const { fullName, phone, whatsapp, governorate, district, address, bio, serviceAreas, profileImageUrl, worksImages, adminNotes } = req.body as Record<string, unknown>;

  const [updated] = await db.update(techniciansTable)
    .set({ fullName: fullName as string, phone: phone as string, whatsapp: whatsapp as string, governorate: governorate as string, district: district as string, address: address as string, bio: bio as string, serviceAreas: serviceAreas as string, profileImageUrl: profileImageUrl as string, worksImages: worksImages as string[], adminNotes: adminNotes as string, updatedAt: new Date() })
    .where(eq(techniciansTable.id, id))
    .returning();

  if (!updated) {
    res.status(404).json({ error: "الفني غير موجود" });
    return;
  }
  res.json(fmtTechnician(updated));
});

// POST /api/technicians/withdraw - technician self-withdrawal by phone
router.post("/withdraw", async (req, res) => {
  const { phone } = req.body as { phone?: string };
  if (!phone) {
    res.status(400).json({ error: "رقم الهاتف مطلوب" });
    return;
  }
  const [tech] = await db.select().from(techniciansTable)
    .where(eq(techniciansTable.phone, phone.trim()));

  if (!tech) {
    res.status(404).json({ error: "لم يتم العثور على فني مرتبط بهذا الرقم" });
    return;
  }
  await db.delete(technicianReviewsTable).where(eq(technicianReviewsTable.technicianId, tech.id));
  await db.delete(techniciansTable).where(eq(techniciansTable.id, tech.id));
  res.json({ success: true, name: tech.fullName });
});

// DELETE /api/technicians/:id - admin delete
router.delete("/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  await db.delete(technicianReviewsTable).where(eq(technicianReviewsTable.technicianId, id));
  await db.delete(techniciansTable).where(eq(techniciansTable.id, id));
  res.json({ success: true });
});

// POST /api/technicians/:id/report - submit a report
router.post("/:id/report", async (req, res) => {
  const technicianId = parseInt(req.params.id);
  const { reporterName, reporterContact, reason, details } = req.body as Record<string, string>;

  if (!reason) {
    res.status(400).json({ error: "سبب البلاغ مطلوب" });
    return;
  }
  const [tech] = await db.select({ fullName: techniciansTable.fullName })
    .from(techniciansTable).where(eq(techniciansTable.id, technicianId));

  if (!tech) {
    res.status(404).json({ error: "الفني غير موجود" });
    return;
  }

  const [report] = await db.insert(technicianReportsTable).values({
    technicianId, technicianName: tech.fullName,
    reporterName: reporterName || null, reporterContact: reporterContact || null,
    reason, details: details || null,
  }).returning();

  res.json({ success: true, id: report?.id });
});

// GET /api/technicians/admin/reports - admin view all reports
router.get("/admin/reports", async (_req, res) => {
  const reports = await db.select().from(technicianReportsTable)
    .orderBy(desc(technicianReportsTable.createdAt));
  res.json(reports);
});

// PATCH /api/technicians/admin/reports/:id/review - mark report as reviewed
router.patch("/admin/reports/:id/review", async (req, res) => {
  const id = parseInt(req.params.id);
  await db.update(technicianReportsTable).set({ isReviewed: true }).where(eq(technicianReportsTable.id, id));
  res.json({ success: true });
});

// DELETE /api/technicians/admin/reports/:id - delete report
router.delete("/admin/reports/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  await db.delete(technicianReportsTable).where(eq(technicianReportsTable.id, id));
  res.json({ success: true });
});

// POST /api/technicians/:id/reviews - add review
router.post("/:id/reviews", async (req, res) => {
  const technicianId = parseInt(req.params.id);
  const { userId, userName, rating, comment } = req.body as { userId?: number; userName: string; rating: number | string; comment?: string };

  if (!userName || !rating || Number(rating) < 1 || Number(rating) > 5) {
    res.status(400).json({ error: "بيانات التقييم غير صحيحة" });
    return;
  }

  const [review] = await db.insert(technicianReviewsTable).values({
    technicianId, userId: userId ?? null, userName, rating: parseInt(String(rating)), comment: comment ?? null,
  }).returning();

  const [avg] = await db.select({
    avg: sql<number>`ROUND(AVG(rating)::numeric, 2)`,
    count: sql<number>`COUNT(*)`,
  }).from(technicianReviewsTable).where(eq(technicianReviewsTable.technicianId, technicianId));

  await db.update(techniciansTable)
    .set({ rating: String(avg?.avg ?? 0), reviewCount: Number(avg?.count ?? 0) })
    .where(eq(techniciansTable.id, technicianId));

  res.json(review);
});

export default router;
