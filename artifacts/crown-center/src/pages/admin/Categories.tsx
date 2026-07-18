import { useState } from "react";
import { Link } from "wouter";
import { Plus, Pencil, Trash2, Save, X, ChevronUp, ChevronDown } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import ImageUpload from "@/components/ImageUpload";
import { apiFetch } from "@/lib/api";

interface Category {
  id: number;
  name: string;
  nameAr: string;
  slug: string;
  icon: string;
  imageUrl: string;
  productCount: number;
  sortOrder: number;
}

const API = "/api/categories";

async function fetchCategories(): Promise<Category[]> {
  const res = await apiFetch(API);
  return res.json();
}

const emptyForm = { nameAr: "", slug: "", imageUrl: "" };

function slugify(text: string) {
  return text.toLowerCase().trim()
    .replace(/[\s_]+/g, "-")
    .replace(/[^\w-]/g, "");
}

export default function AdminCategories() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const { data: categories = [], isLoading } = useQuery({ queryKey: ["admin-categories"], queryFn: fetchCategories });

  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState(emptyForm);

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["admin-categories"] });
    qc.invalidateQueries({ queryKey: ["listCategories"] });
  };

  const createMutation = useMutation({
    mutationFn: async (data: typeof emptyForm) => {
      const res = await apiFetch(API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nameAr: data.nameAr, name: data.nameAr, slug: data.slug, icon: "", imageUrl: data.imageUrl }),
      });
      return res.json();
    },
    onSuccess: () => { invalidate(); resetForm(); toast({ title: "تمت إضافة القسم" }); },
    onError: () => toast({ title: "خطأ", description: "تعذر إضافة القسم — تأكد أن الرابط فريد", variant: "destructive" }),
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: typeof emptyForm }) => {
      const res = await apiFetch(`${API}/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nameAr: data.nameAr, name: data.nameAr, slug: data.slug, icon: "", imageUrl: data.imageUrl }),
      });
      return res.json();
    },
    onSuccess: () => { invalidate(); resetForm(); toast({ title: "تم تحديث القسم" }); },
    onError: () => toast({ title: "خطأ", description: "تعذر تحديث القسم", variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await apiFetch(`${API}/${id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "تعذر حذف القسم");
      return data;
    },
    onSuccess: () => { invalidate(); toast({ title: "تم حذف القسم" }); },
    onError: (err: Error) => toast({ title: "لا يمكن حذف القسم", description: err.message, variant: "destructive" }),
  });

  const reorderMutation = useMutation({
    mutationFn: async ({ id, direction }: { id: number; direction: "up" | "down" }) => {
      const res = await apiFetch(`${API}/${id}/reorder`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ direction }),
      });
      return res.json();
    },
    onSuccess: () => invalidate(),
  });

  function resetForm() {
    setForm(emptyForm);
    setEditId(null);
    setShowForm(false);
  }

  function startEdit(c: Category) {
    setForm({ nameAr: c.nameAr, slug: c.slug, imageUrl: c.imageUrl });
    setEditId(c.id);
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.nameAr || !form.slug) return;
    if (editId !== null) {
      updateMutation.mutate({ id: editId, data: form });
    } else {
      createMutation.mutate(form);
    }
  }

  const isPending = createMutation.isPending || updateMutation.isPending;
  const sorted = [...categories].sort((a, b) => a.sortOrder - b.sortOrder);

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Link href="/admin" className="text-gray-500 text-sm hover:text-amber-400">لوحة التحكم</Link>
            <span className="text-gray-600">/</span>
            <span className="text-white text-sm">الأقسام</span>
          </div>
          <h1 className="text-2xl font-bold text-white">إدارة الأقسام</h1>
          <p className="text-gray-500 text-sm mt-1">أضف أقساماً جديدة أو عدّل الأقسام الحالية — اضغط ▲▼ لترتيب الظهور</p>
        </div>
        <div className="flex gap-2">
          <Link href="/admin/subcategories">
            <button className="flex items-center gap-2 px-4 py-2 bg-[#111] text-amber-400 border border-amber-400/30 font-bold rounded-xl hover:bg-amber-400/10 transition-colors text-sm">
              أقسام فرعية
            </button>
          </Link>
          <button
            onClick={() => { resetForm(); setShowForm(true); }}
            className="flex items-center gap-2 px-4 py-2 bg-amber-400 text-black font-bold rounded-xl hover:bg-amber-300 transition-colors"
          >
            <Plus className="w-4 h-4" />
            قسم جديد
          </button>
        </div>
      </div>

      {/* Form */}
      {showForm && (
        <div className="luxury-card rounded-2xl p-6 mb-6 border border-amber-400/30">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-white font-bold text-lg">{editId ? "تعديل القسم" : "إضافة قسم جديد"}</h2>
            <button onClick={resetForm} className="text-gray-500 hover:text-white"><X className="w-5 h-5" /></button>
          </div>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className="text-gray-400 text-xs mb-1 block">اسم القسم (عربي) *</label>
                <input
                  required
                  value={form.nameAr}
                  onChange={e => {
                    const val = e.target.value;
                    setForm(f => ({
                      ...f,
                      nameAr: val,
                      slug: editId ? f.slug : slugify(val),
                    }));
                  }}
                  className="w-full bg-[#111] border border-gray-700 text-white rounded-xl px-3 py-2.5 text-sm focus:border-amber-400 outline-none"
                  placeholder="مثال: هواتف ذكية"
                />
              </div>
              <div>
                <label className="text-gray-400 text-xs mb-1 block">رابط القسم (slug) *</label>
                <input
                  required
                  value={form.slug}
                  onChange={e => setForm(f => ({ ...f, slug: slugify(e.target.value) }))}
                  className="w-full bg-[#111] border border-gray-700 text-white rounded-xl px-3 py-2.5 text-sm focus:border-amber-400 outline-none font-mono"
                  placeholder="smartphones"
                  dir="ltr"
                />
                <p className="text-gray-600 text-[10px] mt-1">أحرف إنجليزية وشرطة فقط — يُستخدم في رابط الصفحة</p>
              </div>
            </div>

            <ImageUpload
              value={form.imageUrl}
              onChange={(url) => setForm(f => ({ ...f, imageUrl: url }))}
              label="صورة القسم"
            />

            <div className="flex gap-3 pt-2">
              <button
                type="submit"
                disabled={isPending}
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

      {/* Categories List */}
      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-20 bg-[#111] rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : sorted.length === 0 ? (
        <div className="luxury-card rounded-2xl p-16 text-center">
          <p className="text-gray-500">لا توجد أقسام بعد. اضغط "قسم جديد" للبدء.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {sorted.map((cat, idx) => (
            <div key={cat.id} className="luxury-card rounded-2xl overflow-hidden flex items-center gap-4 p-3">
              {/* Order Buttons */}
              <div className="flex flex-col gap-1 shrink-0">
                <button
                  onClick={() => reorderMutation.mutate({ id: cat.id, direction: "up" })}
                  disabled={idx === 0 || reorderMutation.isPending}
                  className="p-1.5 rounded-lg border border-gray-700 text-gray-400 hover:text-amber-400 hover:border-amber-400/50 disabled:opacity-20 transition-all"
                  title="تقديم"
                >
                  <ChevronUp className="w-4 h-4" />
                </button>
                <button
                  onClick={() => reorderMutation.mutate({ id: cat.id, direction: "down" })}
                  disabled={idx === sorted.length - 1 || reorderMutation.isPending}
                  className="p-1.5 rounded-lg border border-gray-700 text-gray-400 hover:text-amber-400 hover:border-amber-400/50 disabled:opacity-20 transition-all"
                  title="تأخير"
                >
                  <ChevronDown className="w-4 h-4" />
                </button>
              </div>

              {/* Rank Badge */}
              <div className="w-7 h-7 rounded-full bg-amber-400/10 border border-amber-400/30 flex items-center justify-center shrink-0">
                <span className="text-amber-400 text-xs font-bold">{idx + 1}</span>
              </div>

              {/* Image */}
              <div className="w-14 h-14 rounded-xl overflow-hidden bg-[#0a0a0a] shrink-0">
                {cat.imageUrl ? (
                  <img src={cat.imageUrl} alt={cat.nameAr} className="w-full h-full object-cover"
                    onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-[#111]">
                    <span className="text-gray-600 text-xs">لا صورة</span>
                  </div>
                )}
              </div>

              {/* Info */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className="text-white font-bold text-sm">{cat.nameAr}</p>
                </div>
                <p className="text-gray-600 text-xs font-mono mt-0.5">{cat.slug}</p>
                <p className="text-gray-500 text-xs">{cat.productCount} منتج</p>
              </div>

              {/* Actions */}
              <div className="flex gap-2 shrink-0">
                <button
                  onClick={() => startEdit(cat)}
                  className="p-2 bg-amber-400 text-black rounded-xl hover:bg-amber-300 transition"
                  title="تعديل"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  onClick={() => {
                    if (confirm(`هل أنت متأكد من حذف قسم "${cat.nameAr}"؟`))
                      deleteMutation.mutate(cat.id);
                  }}
                  className="p-2 bg-red-500/80 text-white rounded-xl hover:bg-red-500 transition"
                  title="حذف"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
