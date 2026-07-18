import { useState, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { MapPin, Save, ExternalLink, Sparkles } from "lucide-react";
import { apiFetch } from "@/lib/api";

interface PointsConfig {
  enabled: boolean;
  earnPerIqd: number;
  earnPoints: number;
  redeemPoints: number;
  redeemIqd: number;
  minOrderToRedeem: number;
  maxDiscountPercent: number;
}

const DEFAULT_POINTS: PointsConfig = {
  enabled: true,
  earnPerIqd: 1000,
  earnPoints: 10,
  redeemPoints: 100,
  redeemIqd: 50,
  minOrderToRedeem: 10000,
  maxDiscountPercent: 5,
};

export default function AdminSettings() {
  const { toast } = useToast();
  const [locationUrl, setLocationUrl] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [points, setPoints] = useState<PointsConfig>(DEFAULT_POINTS);
  const [pointsLoading, setPointsLoading] = useState(true);
  const [pointsSaving, setPointsSaving] = useState(false);

  useEffect(() => {
    apiFetch("/api/settings")
      .then((r) => r.json())
      .then((data: Record<string, string>) => {
        setLocationUrl(data.store_location_url ?? "");
        setLoading(false);
      })
      .catch(() => setLoading(false));

    // قراءة إعدادات النقاط
    const token = localStorage.getItem("auth_token") ?? "";
    apiFetch("/api/points/admin/config", { headers: { Authorization: token } })
      .then(r => r.ok ? r.json() : null)
      .then((data: PointsConfig | null) => {
        if (data) setPoints(data);
        setPointsLoading(false);
      })
      .catch(() => setPointsLoading(false));
  }, []);

  const save = async () => {
    setSaving(true);
    try {
      await apiFetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ store_location_url: locationUrl }),
      });
      toast({ title: "تم حفظ الإعدادات بنجاح" });
    } catch {
      toast({ title: "حدث خطأ", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const savePoints = async () => {
    setPointsSaving(true);
    try {
      const token = localStorage.getItem("auth_token") ?? "";
      const r = await apiFetch("/api/points/admin/config", {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: token },
        body: JSON.stringify(points),
      });
      if (!r.ok) throw new Error();
      toast({ title: "تم حفظ إعدادات التاج" });
    } catch {
      toast({ title: "حدث خطأ في حفظ التاج", variant: "destructive" });
    } finally {
      setPointsSaving(false);
    }
  };

  // أمثلة حسابية على القيم الحالية
  const exampleOrder = 50000;
  const exampleEarn = Math.floor((exampleOrder / points.earnPerIqd) * points.earnPoints);
  const exampleMaxDiscount = Math.floor((exampleOrder * points.maxDiscountPercent) / 100);
  const exampleMaxPoints = Math.floor((exampleMaxDiscount / points.redeemIqd) * points.redeemPoints);

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-white">إعدادات المتجر</h1>
        <p className="text-gray-500 text-sm mt-1">تعديل بيانات التواصل وإعدادات نظام التاج</p>
      </div>

      {/* موقع المتجر */}
      <div className="luxury-card rounded-2xl p-6 mb-6">
        <div className="flex items-center gap-3 mb-6 pb-4 border-b border-gray-800">
          <div className="w-10 h-10 rounded-xl bg-amber-400/10 flex items-center justify-center">
            <MapPin className="w-5 h-5 text-amber-400" />
          </div>
          <div>
            <p className="text-white font-bold text-sm">موقع المتجر على الخريطة</p>
            <p className="text-gray-500 text-xs">رابط Google Maps الذي يفتح عند ضغط الزبون على الخريطة</p>
          </div>
        </div>

        {loading ? (
          <Skeleton className="h-10 rounded-xl" />
        ) : (
          <div className="space-y-3">
            <label className="text-gray-400 text-xs font-semibold">رابط Google Maps</label>
            <Input
              value={locationUrl}
              onChange={(e) => setLocationUrl(e.target.value)}
              placeholder="https://maps.google.com/?q=..."
              className="bg-[#111] border-gray-700 text-white focus:border-amber-400 text-sm"
              dir="ltr"
            />
            {locationUrl && (
              <a
                href={locationUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs text-amber-400 hover:text-amber-300 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                اختبر الرابط
              </a>
            )}
          </div>
        )}

        <div className="mt-6 pt-4 border-t border-gray-800">
          <button
            onClick={save}
            disabled={saving || loading}
            className="flex items-center gap-2 px-5 py-2.5 bg-amber-400 hover:bg-amber-300 text-black font-bold rounded-xl text-sm transition-all disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {saving ? "جاري الحفظ..." : "حفظ"}
          </button>
        </div>
      </div>

      {/* إعدادات نقاط الولاء */}
      <div className="luxury-card rounded-2xl p-6">
        <div className="flex items-center justify-between mb-6 pb-4 border-b border-gray-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-400/10 flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <p className="text-white font-bold text-sm">نظام تاج الولاء</p>
              <p className="text-gray-500 text-xs">تحكّم بكسب واستبدال التاج</p>
            </div>
          </div>
          <button
            onClick={() => setPoints({ ...points, enabled: !points.enabled })}
            disabled={pointsLoading}
            className={`relative w-12 h-6 rounded-full transition-colors ${points.enabled ? "bg-amber-400" : "bg-gray-600"}`}
          >
            <span className={`absolute top-1 w-4 h-4 rounded-full bg-white shadow transition-all ${points.enabled ? "right-1" : "left-1"}`} />
          </button>
        </div>

        {pointsLoading ? (
          <Skeleton className="h-40 rounded-xl" />
        ) : (
          <div className="space-y-5">
            {/* الكسب */}
            <div>
              <p className="text-amber-400 text-xs font-bold mb-2">قاعدة الكسب</p>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-gray-400 text-xs block mb-1">كل (د.ع)</label>
                  <Input
                    type="number"
                    value={points.earnPerIqd}
                    onChange={(e) => setPoints({ ...points, earnPerIqd: parseFloat(e.target.value) || 0 })}
                    className="bg-[#111] border-gray-700 text-white text-sm"
                  />
                </div>
                <div>
                  <label className="text-gray-400 text-xs block mb-1">= عدد التاج</label>
                  <Input
                    type="number"
                    value={points.earnPoints}
                    onChange={(e) => setPoints({ ...points, earnPoints: parseFloat(e.target.value) || 0 })}
                    className="bg-[#111] border-gray-700 text-white text-sm"
                  />
                </div>
              </div>
              <p className="text-gray-600 text-xs mt-1">مثال: كل 1000 د.ع = 10 تاج</p>
            </div>

            {/* الاستبدال */}
            <div>
              <p className="text-amber-400 text-xs font-bold mb-2">قاعدة الاستبدال</p>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-gray-400 text-xs block mb-1">كل (تاج)</label>
                  <Input
                    type="number"
                    value={points.redeemPoints}
                    onChange={(e) => setPoints({ ...points, redeemPoints: parseFloat(e.target.value) || 0 })}
                    className="bg-[#111] border-gray-700 text-white text-sm"
                  />
                </div>
                <div>
                  <label className="text-gray-400 text-xs block mb-1">= خصم (د.ع)</label>
                  <Input
                    type="number"
                    value={points.redeemIqd}
                    onChange={(e) => setPoints({ ...points, redeemIqd: parseFloat(e.target.value) || 0 })}
                    className="bg-[#111] border-gray-700 text-white text-sm"
                  />
                </div>
              </div>
              <p className="text-gray-600 text-xs mt-1">مثال: 100 تاج = 50 د.ع خصم</p>
            </div>

            {/* القيود */}
            <div>
              <p className="text-amber-400 text-xs font-bold mb-2">القيود</p>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-gray-400 text-xs block mb-1">حد أدنى للطلب (د.ع)</label>
                  <Input
                    type="number"
                    value={points.minOrderToRedeem}
                    onChange={(e) => setPoints({ ...points, minOrderToRedeem: parseFloat(e.target.value) || 0 })}
                    className="bg-[#111] border-gray-700 text-white text-sm"
                  />
                </div>
                <div>
                  <label className="text-gray-400 text-xs block mb-1">حد أقصى للخصم (%)</label>
                  <Input
                    type="number"
                    value={points.maxDiscountPercent}
                    onChange={(e) => setPoints({ ...points, maxDiscountPercent: parseFloat(e.target.value) || 0 })}
                    className="bg-[#111] border-gray-700 text-white text-sm"
                  />
                </div>
              </div>
            </div>

            {/* مثال حسابي */}
            <div className="bg-amber-400/5 border border-amber-400/20 rounded-xl p-3 text-xs leading-relaxed text-gray-300">
              <p className="text-amber-400 font-bold mb-1">📌 مثال على طلب بـ {exampleOrder.toLocaleString("ar-IQ")} د.ع</p>
              <p>• سيكسب الزبون: <span className="text-amber-300 font-bold">{exampleEarn.toLocaleString("ar-IQ")} تاج</span></p>
              <p>• أقصى خصم بالتاج: <span className="text-amber-300 font-bold">{exampleMaxDiscount.toLocaleString("ar-IQ")} د.ع</span> ({exampleMaxPoints.toLocaleString("ar-IQ")} تاج)</p>
            </div>

            <button
              onClick={savePoints}
              disabled={pointsSaving}
              className="flex items-center gap-2 px-5 py-2.5 bg-amber-400 hover:bg-amber-300 text-black font-bold rounded-xl text-sm transition-all disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              {pointsSaving ? "جاري الحفظ..." : "حفظ إعدادات التاج"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
