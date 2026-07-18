import { useState } from "react";
import { Ticket, Plus, Trash2, ToggleLeft, ToggleRight, Users, ChevronDown, ChevronUp } from "lucide-react";
import { useQueryClient, useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { formatPrice } from "@/lib/currency";

type CouponUse = { id: number; userId: number; orderId: number | null; usedAt: string; userName: string; userEmail: string };
type Coupon = {
  id: number; code: string; discountPercent: number; maxUses: number;
  usedCount: number; isActive: boolean; expiresAt: string | null;
  minOrderAmount: number; createdAt: string; uses: CouponUse[];
};

const COUPONS_KEY = ["admin-coupons"];

function useCoupons() {
  return useQuery<Coupon[]>({
    queryKey: COUPONS_KEY,
    queryFn: async () => {
      const res = await apiFetch("/api/coupons");
      return res.json();
    },
  });
}

export default function AdminCoupons() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: coupons, isLoading } = useCoupons();
  const [form, setForm] = useState({ code: "", discountPercent: "", maxUses: "1", expiresAt: "", minOrderAmount: "0" });
  const [submitting, setSubmitting] = useState(false);
  const [expandedId, setExpandedId] = useState<number | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiFetch("/api/coupons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: form.code,
          discountPercent: parseInt(form.discountPercent),
          maxUses: parseInt(form.maxUses),
          expiresAt: form.expiresAt || null,
          minOrderAmount: parseInt(form.minOrderAmount) || 0,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error ?? "حدث خطأ");
      }
      queryClient.invalidateQueries({ queryKey: COUPONS_KEY });
      setForm({ code: "", discountPercent: "", maxUses: "1", expiresAt: "", minOrderAmount: "0" });
      toast({ title: "تم إنشاء الكوبون بنجاح" });
    } catch (err: unknown) {
      toast({ title: (err as Error).message ?? "حدث خطأ", variant: "destructive" });
    } finally { setSubmitting(false); }
  };

  const handleDelete = async (id: number) => {
    await apiFetch(`/api/coupons/${id}`, { method: "DELETE" });
    queryClient.invalidateQueries({ queryKey: COUPONS_KEY });
    toast({ title: "تم حذف الكوبون" });
  };

  const handleToggle = async (id: number) => {
    await apiFetch(`/api/coupons/${id}/toggle`, { method: "PUT" });
    queryClient.invalidateQueries({ queryKey: COUPONS_KEY });
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold text-white mb-6 flex items-center gap-2">
        <Ticket className="w-6 h-6 text-amber-400" /> كوبونات الخصم
      </h1>

      {/* Create Form */}
      <div className="luxury-card rounded-2xl p-6 mb-6">
        <h3 className="text-white font-bold mb-4 flex items-center gap-2">
          <Plus className="w-5 h-5 text-amber-400" /> إنشاء كوبون جديد
        </h3>
        <form onSubmit={handleCreate} className="grid grid-cols-2 md:grid-cols-3 gap-3">
          <div className="col-span-2 md:col-span-1">
            <label className="text-gray-400 text-xs mb-1 block">كود الخصم *</label>
            <Input
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
              required placeholder="CROWN20"
              className="bg-[#111] border-gray-700 text-white focus:border-amber-400 font-mono uppercase"
            />
          </div>
          <div>
            <label className="text-gray-400 text-xs mb-1 block">نسبة الخصم % *</label>
            <Input
              type="number" min={1} max={100} value={form.discountPercent}
              onChange={(e) => setForm({ ...form, discountPercent: e.target.value })}
              required placeholder="20"
              className="bg-[#111] border-gray-700 text-white focus:border-amber-400"
            />
          </div>
          <div>
            <label className="text-gray-400 text-xs mb-1 block">عدد الاستخدامات *</label>
            <Input
              type="number" min={1} value={form.maxUses}
              onChange={(e) => setForm({ ...form, maxUses: e.target.value })}
              required
              className="bg-[#111] border-gray-700 text-white focus:border-amber-400"
            />
          </div>

          {/* Min order amount — full-row with explanation */}
          <div className="col-span-2 md:col-span-3">
            <label className="text-gray-400 text-xs mb-1 block">
              الحد الأدنى للطلب (د.ع) — اكتب 0 لعدم وجود حد أدنى
            </label>
            <div className="flex items-center gap-3">
              <Input
                type="number" min={0} step={1000} value={form.minOrderAmount}
                onChange={(e) => setForm({ ...form, minOrderAmount: e.target.value })}
                placeholder="0"
                className="bg-[#111] border-gray-700 text-white focus:border-amber-400 max-w-[200px]"
              />
              {parseInt(form.minOrderAmount) > 0 && (
                <span className="text-amber-400 text-sm">
                  لن يُطبَّق على طلبات أقل من {formatPrice(parseInt(form.minOrderAmount))}
                </span>
              )}
              {parseInt(form.minOrderAmount) === 0 && (
                <span className="text-gray-500 text-sm">يشمل جميع المبالغ</span>
              )}
            </div>
          </div>

          <div>
            <label className="text-gray-400 text-xs mb-1 block">تاريخ الانتهاء</label>
            <Input
              type="date" value={form.expiresAt}
              onChange={(e) => setForm({ ...form, expiresAt: e.target.value })}
              className="bg-[#111] border-gray-700 text-white focus:border-amber-400"
            />
          </div>

          <div className="col-span-2 md:col-span-3">
            <Button type="submit" disabled={submitting} className="bg-amber-400 text-black hover:bg-amber-300 font-bold">
              <Plus className="w-4 h-4 ml-2" />
              {submitting ? "جارٍ الإنشاء..." : "إنشاء الكوبون"}
            </Button>
          </div>
        </form>
      </div>

      {/* List */}
      <div className="space-y-3">
        {isLoading ? (
          Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-xl" />)
        ) : coupons?.length === 0 ? (
          <div className="luxury-card rounded-2xl p-8 text-center text-gray-500">لا توجد كوبونات بعد</div>
        ) : (
          coupons?.map((c) => (
            <div key={c.id} className={`luxury-card rounded-2xl overflow-hidden ${!c.isActive ? "opacity-60" : ""}`}>
              <div className="p-4 flex items-center gap-4 flex-wrap">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-3 flex-wrap">
                    <span className="text-amber-400 font-mono font-bold text-lg tracking-widest">{c.code}</span>
                    <span className="text-green-400 text-sm font-semibold bg-green-400/10 border border-green-400/30 px-2 py-0.5 rounded-full">
                      خصم {c.discountPercent}%
                    </span>
                    {c.minOrderAmount > 0 && (
                      <span className="text-orange-400 text-xs bg-orange-400/10 border border-orange-400/30 px-2 py-0.5 rounded-full">
                        حد أدنى {formatPrice(c.minOrderAmount)}
                      </span>
                    )}
                    {!c.isActive && (
                      <span className="text-gray-500 text-xs bg-gray-700/50 border border-gray-600 px-2 py-0.5 rounded-full">معطّل</span>
                    )}
                  </div>
                  <div className="flex items-center gap-4 mt-1 text-xs text-gray-500 flex-wrap">
                    <span className="flex items-center gap-1">
                      <Users className="w-3 h-3" /> {c.usedCount} / {c.maxUses} استخدام
                    </span>
                    {c.expiresAt && <span>ينتهي: {new Date(c.expiresAt).toLocaleDateString("ar-IQ")}</span>}
                    <span>أُنشئ: {new Date(c.createdAt).toLocaleDateString("ar-IQ")}</span>
                  </div>
                  <div className="mt-2 h-1.5 bg-gray-700 rounded-full max-w-[200px]">
                    <div
                      className="h-full bg-amber-400 rounded-full transition-all"
                      style={{ width: `${Math.min(100, (c.usedCount / c.maxUses) * 100)}%` }}
                    />
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {c.uses.length > 0 && (
                    <button
                      onClick={() => setExpandedId(expandedId === c.id ? null : c.id)}
                      className="text-gray-400 hover:text-white transition-colors flex items-center gap-1 text-xs"
                    >
                      <Users className="w-4 h-4" />
                      {expandedId === c.id ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                    </button>
                  )}
                  <button
                    onClick={() => handleToggle(c.id)}
                    className={`flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border transition-all ${
                      c.isActive
                        ? "text-yellow-400 bg-yellow-400/10 border-yellow-400/30 hover:bg-yellow-400/20"
                        : "text-green-400 bg-green-400/10 border-green-400/30 hover:bg-green-400/20"
                    }`}
                  >
                    {c.isActive
                      ? <><ToggleRight className="w-4 h-4" /> إيقاف</>
                      : <><ToggleLeft className="w-4 h-4" /> تفعيل</>}
                  </button>
                  <button
                    onClick={() => handleDelete(c.id)}
                    className="text-red-400 hover:text-red-300 transition-colors"
                    title="حذف"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {expandedId === c.id && c.uses.length > 0 && (
                <div className="border-t border-gray-800 px-4 py-3">
                  <p className="text-gray-400 text-xs font-semibold mb-2">الأشخاص الذين استخدموا الكوبون:</p>
                  <div className="space-y-1.5">
                    {c.uses.map((use) => (
                      <div key={use.id} className="flex items-center justify-between text-xs">
                        <div>
                          <span className="text-white">{use.userName}</span>
                          <span className="text-gray-500 mr-2">{use.userEmail}</span>
                        </div>
                        <div className="flex items-center gap-3 text-gray-500">
                          {use.orderId && <span>طلب #{use.orderId}</span>}
                          <span>{new Date(use.usedAt).toLocaleDateString("ar-IQ")}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
