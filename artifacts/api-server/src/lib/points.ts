/**
 * نظام النقاط — منطق الحساب والإعدادات
 *
 * الإعدادات تُخزَّن في جدول `settings` (key/value نصي) وتُحمَّل ديناميكياً.
 * جميع الحسابات تتم على السيرفر فقط — أي قيم ترسلها الواجهة تُعتبر مقترحات
 * فقط ويعاد التحقق منها هنا.
 *
 * المعادلات الافتراضية (قابلة للتعديل من لوحة الأدمن):
 *   - الكسب: كل 1000 د.ع من المنتجات (بدون توصيل) = 10 نقاط
 *   - الاستبدال: كل 100 نقطة = 50 د.ع خصم
 *   - الحد الأدنى للطلب لاستخدام النقاط: 10,000 د.ع
 *   - الحد الأقصى للخصم: 5% من إجمالي المنتجات
 */
import { pool } from "@workspace/db";

export interface PointsConfig {
  enabled: boolean;
  earnPerIqd: number;      // كل كم دينار = X نقاط (مثال: 1000)
  earnPoints: number;      // عدد النقاط لكل وحدة (مثال: 10)
  redeemPoints: number;    // كل كم نقطة (مثال: 100)
  redeemIqd: number;       // = كم دينار خصم (مثال: 50)
  minOrderToRedeem: number;// الحد الأدنى للطلب لاستخدام النقاط (د.ع)
  maxDiscountPercent: number; // الحد الأقصى للخصم بالنقاط (% من قيمة المنتجات)
}

const DEFAULT_CONFIG: PointsConfig = {
  enabled: true,
  earnPerIqd: 1000,
  earnPoints: 10,
  redeemPoints: 100,
  redeemIqd: 50,
  minOrderToRedeem: 10000,
  maxDiscountPercent: 5,
};

const SETTING_KEYS = {
  enabled: "points_enabled",
  earnPerIqd: "points_earn_per_iqd",
  earnPoints: "points_earn_points",
  redeemPoints: "points_redeem_points",
  redeemIqd: "points_redeem_iqd",
  minOrderToRedeem: "points_min_order",
  maxDiscountPercent: "points_max_discount_percent",
} as const;

/**
 * يقرأ إعدادات النقاط من جدول settings مع الرجوع للقيم الافتراضية.
 */
export async function loadPointsConfig(): Promise<PointsConfig> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  const keys = Object.values(SETTING_KEYS);
  const result = await pool.query<{ key: string; value: string }>(
    `SELECT key, value FROM settings WHERE key = ANY($1::text[])`,
    [keys]
  );
  const map: Record<string, string> = {};
  for (const row of result.rows) map[row.key] = row.value;

  const num = (k: string, def: number) => {
    const v = parseFloat(map[k] ?? "");
    return Number.isFinite(v) && v > 0 ? v : def;
  };
  return {
    enabled: (map[SETTING_KEYS.enabled] ?? String(DEFAULT_CONFIG.enabled)) !== "false",
    earnPerIqd: num(SETTING_KEYS.earnPerIqd, DEFAULT_CONFIG.earnPerIqd),
    earnPoints: num(SETTING_KEYS.earnPoints, DEFAULT_CONFIG.earnPoints),
    redeemPoints: num(SETTING_KEYS.redeemPoints, DEFAULT_CONFIG.redeemPoints),
    redeemIqd: num(SETTING_KEYS.redeemIqd, DEFAULT_CONFIG.redeemIqd),
    minOrderToRedeem: num(SETTING_KEYS.minOrderToRedeem, DEFAULT_CONFIG.minOrderToRedeem),
    maxDiscountPercent: num(SETTING_KEYS.maxDiscountPercent, DEFAULT_CONFIG.maxDiscountPercent),
  };
}

/**
 * احتساب النقاط المكتسبة من قيمة (د.ع) معيّنة مع مضاعف اختياري.
 * يتم احتساب النقاط فقط على قيمة المنتجات (يستثني التوصيل).
 */
export function calcEarnedPoints(eligibleAmountIqd: number, multiplier: number, cfg: PointsConfig): number {
  if (!cfg.enabled || eligibleAmountIqd <= 0) return 0;
  const m = Number.isFinite(multiplier) && multiplier > 0 ? multiplier : 1;
  const base = (eligibleAmountIqd / cfg.earnPerIqd) * cfg.earnPoints * m;
  return Math.floor(base);
}

/**
 * حساب الخصم بالنقاط مع تطبيق جميع الحدود الأمنية.
 * يُرجع: { allowedPoints, discountIqd, reason? }
 *
 * - يقتطع النقاط لتكون من مضاعفات `redeemPoints` (لا يُسمح بالكسور).
 * - يطبّق الحد الأدنى للطلب.
 * - يطبّق الحد الأقصى للخصم (% من قيمة المنتجات).
 * - يقتصر على رصيد العميل المتاح.
 */
export function calcRedemption(opts: {
  requestedPoints: number;
  userBalance: number;
  productsSubtotalIqd: number;
  cfg: PointsConfig;
}): { allowedPoints: number; discountIqd: number; reason?: string } {
  const { requestedPoints, userBalance, productsSubtotalIqd, cfg } = opts;

  if (!cfg.enabled) return { allowedPoints: 0, discountIqd: 0, reason: "النظام معطّل" };
  if (!requestedPoints || requestedPoints <= 0) return { allowedPoints: 0, discountIqd: 0 };
  if (productsSubtotalIqd < cfg.minOrderToRedeem) {
    return { allowedPoints: 0, discountIqd: 0, reason: `الحد الأدنى للاستخدام ${cfg.minOrderToRedeem.toLocaleString("ar-IQ")} د.ع` };
  }

  // قيود متعدّدة:
  // 1) لا يتجاوز رصيد المستخدم
  // 2) لا يتجاوز الحد الأقصى للخصم (% من قيمة المنتجات)
  const maxDiscount = Math.floor((productsSubtotalIqd * cfg.maxDiscountPercent) / 100);
  const maxPointsByDiscount = Math.floor((maxDiscount / cfg.redeemIqd) * cfg.redeemPoints);

  let allowed = Math.min(requestedPoints, userBalance, maxPointsByDiscount);
  // اقتطاع لمضاعفات redeemPoints
  allowed = Math.floor(allowed / cfg.redeemPoints) * cfg.redeemPoints;
  if (allowed <= 0) return { allowedPoints: 0, discountIqd: 0 };

  const discount = Math.floor((allowed / cfg.redeemPoints) * cfg.redeemIqd);
  return { allowedPoints: allowed, discountIqd: discount };
}
