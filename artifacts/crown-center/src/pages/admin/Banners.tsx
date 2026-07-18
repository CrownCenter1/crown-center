import { useState } from "react";
import { Link } from "wouter";
import { Plus, Trash2, Eye, EyeOff, ArrowUp, ArrowDown, Save, X, Image } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import ImageUpload from "@/components/ImageUpload";
import { apiFetch } from "@/lib/api";

interface Banner {
  id: number;
  title: string;
  subtitle: string;
  ctaText: string;
  ctaHref: string;
  imageUrl: string;
  sortOrder: number;
  isActive: boolean;
}

const API = "/api/banners";

async function fetchBanners(): Promise<Banner[]> {
  const res = await apiFetch(`${API}/all`);
  return res.json();
}

const emptyForm = {
  imageUrl: "",
  isActive: true,
};

export default function AdminBanners() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const { data: banners = [], isLoading } = useQuery({ queryKey: ["admin-banners"], queryFn: fetchBanners });

  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState(emptyForm);

  const invalidate = () => qc.invalidateQueries({ queryKey: ["admin-banners"] });

  const createMutation = useMutation({
    mutationFn: async (data: typeof emptyForm & { sortOrder: number }) => {
      const res = await apiFetch(API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: " ",
          subtitle: " ",
          ctaText: " ",
          ctaHref: "/products",
          imageUrl: data.imageUrl,
          sortOrder: data.sortOrder,
          isActive: data.isActive,
        }),
      });
      return res.json();
    },
    onSuccess: () => { invalidate(); resetForm(); toast({ title: "تمت إضافة الصورة" }); },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data, existing }: { id: number; data: typeof emptyForm; existing: Banner }) => {
      const res = await apiFetch(`${API}/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...existing,
          imageUrl: data.imageUrl,
          isActive: data.isActive,
        }),
      });
      return res.json();
    },
    onSuccess: () => { invalidate(); resetForm(); toast({ title: "تم تحديث الصورة" }); },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiFetch(`${API}/${id}`, { method: "DELETE" });
    },
    onSuccess: () => { invalidate(); toast({ title: "تم الحذف" }); },
  });

  const toggleMutation = useMutation({
    mutationFn: async (banner: Banner) => {
      const res = await apiFetch(`${API}/${banner.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...banner, isActive: !banner.isActive }),
      });
      return res.json();
    },
    onSuccess: () => invalidate(),
  });

  const reorderMutation = useMutation({
    mutationFn: async ({ id, newOrder, data }: { id: number; newOrder: number; data: Banner }) => {
      const res = await apiFetch(`${API}/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, sortOrder: newOrder }),
      });
      return res.json();
    },
    onSuccess: () => invalidate(),
  });

  const [editingBanner, setEditingBanner] = useState<Banner | null>(null);

  function resetForm() {
    setForm(emptyForm);
    setEditId(null);
    setEditingBanner(null);
    setShowForm(false);
  }

  function startEdit(b: Banner) {
    setForm({ imageUrl: b.imageUrl, isActive: b.isActive });
    setEditId(b.id);
    setEditingBanner(b);
    setShowForm(true);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.imageUrl) return;
    if (editId !== null && editingBanner) {
      updateMutation.mutate({ id: editId, data: form, existing: editingBanner });
    } else {
      createMutation.mutate({ ...form, sortOrder: banners.length });
    }
  }

  function moveUp(idx: number) {
    if (idx === 0) return;
    const curr = banners[idx];
    const prev = banners[idx - 1];
    reorderMutation.mutate({ id: curr.id, newOrder: prev.sortOrder, data: curr });
    reorderMutation.mutate({ id: prev.id, newOrder: curr.sortOrder, data: prev });
  }

  function moveDown(idx: number) {
    if (idx === banners.length - 1) return;
    const curr = banners[idx];
    const next = banners[idx + 1];
    reorderMutation.mutate({ id: curr.id, newOrder: next.sortOrder, data: curr });
    reorderMutation.mutate({ id: next.id, newOrder: curr.sortOrder, data: next });
  }

  const isPending = createMutation.isPending || updateMutation.isPending;

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Link href="/admin" className="text-gray-500 text-sm hover:text-amber-400">لوحة التحكم</Link>
            <span className="text-gray-600">/</span>
            <span className="text-white text-sm">البنرات الرئيسية</span>
          </div>
          <h1 className="text-2xl font-bold text-white">صور البنر الرئيسي</h1>
          <p className="text-gray-500 text-sm mt-1">ارفع صور البانر المتحرك على الصفحة الرئيسية</p>
        </div>
        <button
          onClick={() => { resetForm(); setShowForm(true); }}
          className="flex items-center gap-2 px-4 py-2 bg-amber-400 text-black font-bold rounded-xl hover:bg-amber-300 transition-colors"
        >
          <Plus className="w-4 h-4" />
          إضافة صورة
        </button>
      </div>

      {/* Add / Edit Form */}
      {showForm && (
        <div className="luxury-card rounded-2xl p-6 mb-6 border border-amber-400/30">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-white font-bold text-lg">{editId ? "تعديل الصورة" : "إضافة صورة جديدة"}</h2>
            <button onClick={resetForm} className="text-gray-500 hover:text-white"><X className="w-5 h-5" /></button>
          </div>
          <form onSubmit={handleSubmit} className="space-y-4">
            <ImageUpload
              value={form.imageUrl}
              onChange={(url) => setForm(f => ({ ...f, imageUrl: url }))}
              label="صورة البنر"
              required
            />

            <div className="flex items-center gap-3">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={e => setForm(f => ({ ...f, isActive: e.target.checked }))}
                  className="w-4 h-4 accent-amber-400"
                />
                <span className="text-gray-300 text-sm">تفعيل (تظهر على الموقع)</span>
              </label>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="submit"
                disabled={isPending || !form.imageUrl}
                className="flex items-center gap-2 px-5 py-2.5 bg-amber-400 text-black font-bold rounded-xl hover:bg-amber-300 disabled:opacity-50 transition-colors"
              >
                <Save className="w-4 h-4" />
                {isPending ? "جاري الحفظ..." : "حفظ"}
              </button>
              <button type="button" onClick={resetForm} className="px-4 py-2.5 text-gray-400 border border-gray-700 rounded-xl hover:text-white transition-colors text-sm">
                إلغاء
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Banners Grid */}
      {isLoading ? (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-40 bg-[#111] rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : banners.length === 0 ? (
        <div className="luxury-card rounded-2xl p-16 text-center">
          <Image className="w-14 h-14 text-gray-700 mx-auto mb-3" />
          <p className="text-gray-500 font-semibold">لا توجد صور بعد</p>
          <p className="text-gray-600 text-sm mt-1">اضغط "إضافة صورة" للبدء</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          {banners.map((banner, idx) => (
            <div
              key={banner.id}
              className={`relative group luxury-card rounded-2xl overflow-hidden transition-all ${!banner.isActive ? "opacity-40" : ""}`}
            >
              {/* Image */}
              <div className="aspect-video w-full bg-[#0a0a0a]">
                <img
                  src={banner.imageUrl}
                  alt=""
                  className="w-full h-full object-cover"
                  onError={(e) => { (e.target as HTMLImageElement).src = "https://placehold.co/400x225/111/c9a227?text=صورة"; }}
                />
              </div>

              {/* Overlay actions on hover */}
              <div className="absolute inset-0 bg-black/70 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-2">
                <div className="flex gap-2">
                  <button
                    onClick={() => moveUp(idx)}
                    disabled={idx === 0}
                    className="p-2 bg-white/10 hover:bg-white/20 rounded-lg text-white disabled:opacity-20 transition"
                    title="تحريك لليسار"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => moveDown(idx)}
                    disabled={idx === banners.length - 1}
                    className="p-2 bg-white/10 hover:bg-white/20 rounded-lg text-white disabled:opacity-20 transition"
                    title="تحريك لليمين"
                  >
                    <ArrowDown className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => toggleMutation.mutate(banner)}
                    className={`p-2 rounded-lg transition ${banner.isActive ? "bg-green-500/20 text-green-400 hover:bg-green-500/30" : "bg-white/10 text-gray-400 hover:bg-white/20"}`}
                    title={banner.isActive ? "إخفاء" : "إظهار"}
                  >
                    {banner.isActive ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                  </button>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => startEdit(banner)}
                    className="px-3 py-1.5 bg-amber-400 text-black text-xs font-bold rounded-lg hover:bg-amber-300 transition"
                  >
                    تغيير الصورة
                  </button>
                  <button
                    onClick={() => { if (confirm("حذف هذه الصورة؟")) deleteMutation.mutate(banner.id); }}
                    className="p-1.5 bg-red-500/20 text-red-400 hover:bg-red-500/30 rounded-lg transition"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Order badge */}
              <div className="absolute top-2 right-2 w-6 h-6 bg-black/60 rounded-full flex items-center justify-center text-amber-400 text-xs font-bold">
                {idx + 1}
              </div>

              {/* Hidden badge */}
              {!banner.isActive && (
                <div className="absolute top-2 left-2 bg-gray-800/90 text-gray-400 text-[10px] px-2 py-0.5 rounded-full">مخفية</div>
              )}
            </div>
          ))}
        </div>
      )}

      <p className="text-gray-600 text-xs text-center mt-6">
        الرقم يمثل ترتيب الصورة في البانر — مرّر على الصورة للخيارات
      </p>
    </div>
  );
}
