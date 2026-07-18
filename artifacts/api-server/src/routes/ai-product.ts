import { Router } from "express";
import multer from "multer";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { createClient } from "@supabase/supabase-js";
import ws from "ws";

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 },
});

function getGemini() {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY غير موجود في إعدادات الخادم");
  return new GoogleGenerativeAI(key);
}

function getSupabase() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("إعدادات Supabase غير مكتملة");
  return createClient(url, key, {
    realtime: { transport: ws as unknown as typeof WebSocket },
  });
}

const EXTRACT_PROMPT =
  'استخرج من هذه الصورة معلومات المنتج. أجب بـ JSON فقط بدون أي نص إضافي: {"nameAr": "اسم المنتج بالعربي", "descriptionAr": "وصف قصير جذاب بالعربي من جملة أو جملتين", "brand": "العلامة التجارية إن وجدت أو فارغ"}';

router.post("/generate", upload.single("file"), async (req, res) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: "لم يتم اختيار ملف" });
      return;
    }

    const genAI = getGemini();
    const sb = getSupabase();

    const isPdf = req.file.mimetype === "application/pdf";
    let nameAr = "";
    let descriptionAr = "";
    let brand = "";

    if (isPdf) {
      const pdfMod = await import("pdf-parse");
      const pdfParse = (
        pdfMod as unknown as {
          default: (buf: Buffer) => Promise<{ text: string }>;
        }
      ).default ?? pdfMod;
      const pdfData = await pdfParse(req.file.buffer);
      const pdfText = pdfData.text.slice(0, 1500);

      const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash" });
      const result = await model.generateContent(
        `استخرج من هذا النص معلومات المنتج:\n${pdfText}\n\n` +
          'أجب بـ JSON فقط بدون أي نص إضافي: {"nameAr": "اسم المنتج بالعربي", "descriptionAr": "وصف قصير جذاب بالعربي", "brand": "العلامة التجارية أو فارغ"}'
      );

      try {
        const raw = result.response.text();
        const match = raw.match(/\{[\s\S]*\}/);
        const parsed = JSON.parse(match?.[0] ?? "{}");
        nameAr = parsed.nameAr ?? "";
        descriptionAr = parsed.descriptionAr ?? "";
        brand = parsed.brand ?? "";
      } catch {}

      const fileName = `ai-${Date.now()}-${Math.random().toString(36).slice(2)}.pdf`;
      const { error: upErr } = await sb.storage
        .from("product-images")
        .upload(fileName, req.file.buffer, {
          contentType: "application/pdf",
          upsert: false,
        });
      if (upErr) throw new Error(`فشل رفع الملف: ${upErr.message}`);

      const ext = "jpg";
      const imgFileName = `ai-${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
      const placeholderRes = await fetch(
        "https://placehold.co/800x800/1a1a2e/gold?text=Product"
      );
      const placeholderBuf = Buffer.from(await placeholderRes.arrayBuffer());
      await sb.storage
        .from("product-images")
        .upload(imgFileName, placeholderBuf, {
          contentType: "image/jpeg",
          upsert: false,
        });
      const { data } = sb.storage
        .from("product-images")
        .getPublicUrl(imgFileName);
      res.json({ imageUrl: data.publicUrl, nameAr, descriptionAr, brand });
      return;
    }

    const b64 = req.file.buffer.toString("base64");
    const mimeType = req.file.mimetype as
      | "image/jpeg"
      | "image/png"
      | "image/webp";

    const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash" });
    const result = await model.generateContent([
      { inlineData: { data: b64, mimeType } },
      { text: EXTRACT_PROMPT },
    ]);

    try {
      const raw = result.response.text();
      const match = raw.match(/\{[\s\S]*\}/);
      const parsed = JSON.parse(match?.[0] ?? "{}");
      nameAr = parsed.nameAr ?? "";
      descriptionAr = parsed.descriptionAr ?? "";
      brand = parsed.brand ?? "";
    } catch {}

    const ext = req.file.originalname.split(".").pop() ?? "jpg";
    const fileName = `ai-${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
    const { error: upErr } = await sb.storage
      .from("product-images")
      .upload(fileName, req.file.buffer, {
        contentType: req.file.mimetype,
        upsert: false,
      });
    if (upErr) throw new Error(`فشل رفع الصورة: ${upErr.message}`);

    const { data } = sb.storage.from("product-images").getPublicUrl(fileName);
    res.json({ imageUrl: data.publicUrl, nameAr, descriptionAr, brand });
  } catch (err) {
    req.log.error(err, "AI product generation error");
    const msg = err instanceof Error ? err.message : "خطأ غير معروف";
    res.status(500).json({ error: msg });
  }
});

export default router;
