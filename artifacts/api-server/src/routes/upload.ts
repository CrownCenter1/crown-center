import { Router } from "express";
import multer from "multer";
import { createClient } from "@supabase/supabase-js";
import ws from "ws";

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

function getSupabase() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Supabase env vars missing");
  return createClient(url, key, {
    realtime: { transport: ws as unknown as typeof WebSocket },
  });
}

router.post("/", upload.single("file"), async (req, res) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: "لم يتم اختيار ملف" });
      return;
    }

    const supabaseUrl = process.env.SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl) {
      req.log.error("SUPABASE_URL env var is missing");
      res.status(500).json({ error: "SUPABASE_URL غير موجود في إعدادات الخادم" });
      return;
    }
    if (!supabaseKey) {
      req.log.error("SUPABASE_SERVICE_ROLE_KEY env var is missing");
      res.status(500).json({ error: "SUPABASE_SERVICE_ROLE_KEY غير موجود في إعدادات الخادم" });
      return;
    }

    const sb = getSupabase();
    const ext = req.file.originalname.split(".").pop()?.toLowerCase() ?? "jpg";
    const fileName = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;

    const { error } = await sb.storage
      .from("product-images")
      .upload(fileName, req.file.buffer, {
        contentType: req.file.mimetype,
        upsert: false,
      });

    if (error) {
      req.log.error({ supabaseError: error.message }, "Supabase upload failed");
      res.status(500).json({ error: `فشل رفع الصورة: ${error.message}` });
      return;
    }

    const { data } = sb.storage.from("product-images").getPublicUrl(fileName);
    res.json({ url: data.publicUrl });
  } catch (err) {
    req.log.error(err, "Upload route error");
    const msg = err instanceof Error ? err.message : "خطأ غير معروف";
    res.status(500).json({ error: `تعذر رفع الصورة: ${msg}` });
  }
});

export default router;
