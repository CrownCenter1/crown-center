import { useState } from "react";
import { Link } from "wouter";
import { Plus, Pencil, Trash2, Save, X, ChevronUp, ChevronDown } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";

interface Category {
  id: number;
  nameAr: string;
  slug: string;
}

interface Subcategory {
  id: number;
  nameAr: string;
  name: string;
  slug: string;
  categoryId: number;
  imageUrl: string;
  sortOrder: number;
}

function slugify(text: string) {
  return text.toLowerCase().trim()
    .replace(/[\s_]+/g, "-")
    .replace(/[^\w-]/g, "");
}

const emptyForm = { nameAr: "", slug: "", imageUrl: "", categoryId: 0 };

export default function AdminSubCategories() {
  const { toast } = useToast();
  const qc = useQueryClient();

  const { data: categories = [] } = useQuery<Category[]>({
    queryKey: ["admin-categories"],
    queryFn: async () => {
      const res = await apiFetch("/api/categories");
      return res.json();
    },
  });

  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState(emptyForm);

  const { data: subcategories = [], isLoading } = useQuery<Subcategory[]>({
    queryKey: ["admin-subcategories", selectedCategoryId],
    queryFn: async () => {
      const url = selectedCategoryId
        ? `/api/subcategories?categoryId=${selectedCategoryId}`
        : "/api/subcategories";
      const res = await apiFetch(url);
      return res.json();
    },
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["admin-subcategories"] });
  };

  const createMutation = useMutation({
    mutationFn: async (data: typeof emptyForm) => {
      const res = await apiFetch("/api/subcategories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nameAr: data.nameAr, name: data.nameAr, slug: data.slug, categoryId: data.categoryId, imageUrl: data.imageUrl }),
      });
      if (!res.ok) { const j = await res.json(); throw new Error(j.error ?? "خطأ"); }
      return res.json();
    },
    onSuccess: () => { invalidate(); resetForm(); toast({ title: "تمت إضافة القسم الفرعي" }); },
    onError: (err: Error) => toast({ title: "خطأ", description: err.message, variant: "destructive" }),
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: typeof emptyForm }) => {
      const res = await apiFetch(`/api/subcategories/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nameAr: data.nameAr, name: data.nameAr, slug: data.slug, imageUrl: data.imageUrl }),
      });
      if (!res.ok) { const j = await res.json(); throw new Error(j.error ?? "خطأ"); }
      return res.json();
    },
    onSuccess: () => { invalidate(); resetForm(); toast({ title: "تم تحديث القسم الفرعي" }); },
    onError: (err: Error) => toast({ title: "خطأ", description: err.message, variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await apiFetch(`/api/subcategories/${id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "تعذر الحذف");
      return data;
    },
    onSuccess: () => { invalidate(); toast({ title: "تم الحذف" }); },
    onError: (err: Error) => toast({ title: "لا يمكن الحذف", description: err.message, variant: "destructive" }),
  });

  const reorderMutation = useMutation({
    mutationFn: async ({ id, direction }: { id: number; direction: "up" | "down" }) => {
      const res = await apiFetch(`/api/subcategories/${id}/reorder`, {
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

  function startAdd() {
    resetForm();
    setForm(f => ({ ...f, categoryId: selectedCategoryId ?? (categories[0]?.id ?? 0) }));
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function startEdit(s: Subcategory) {
    setForm({ nameAr: s.nameAr, slug: s.slug, imageUrl: s.imageUrl, categoryId: s.categoryId });
    setEditId(s.id);
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.nameAr || !form.slug || !form.categoryId) return;
    if (editId !== null) {
      updateMutation.mutate({ id: editId, data: form });
    } else {
      createMutation.mutate(form);
    }
  }

  const isPending = createMutation.isPending || updateMutation.isPending;
  const sorted = [...subcategories].sort((a, b) => a.sortOrder - b.sortOrder);

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Link href="/admin" className="text-gray-500 text-sm hover:text-amber-400">لوحة التحكم</Link>
            <span className="text-gray-600">/</span>
            <Link href="/admin/categories" className="text-gray-500 text-sm hover:text-amber-400">الأقسام</Link>
            <span className="text-gray-600">/</span>
            <span className="text-white text-sm">الأقسام الفرعية</span>
          </div>
          <h1 className="text-2xl font-bold text-white">إدارة الأقسام الفرعية</h1>
          <p className="text-gray-500 text-sm mt-1">أضف أقساماً فرعية تحت كل قسم رئيسي</p>
        </div>
        <button
          onClick={startAdd}
          className="flex items-center gap-2 px-4 py-2 bg-amber-400 text-black font-bold rounded-xl hover:bg-amber-300 transition-colors"
        >
          <Plus className="w-4 h-4" />
          قسم فرعي جديد
        </button>
      </div>

      {/* Category Filter */}
      <div className="flex gap-2 flex-wrap mb-6">
        <button
          onClick={() => setSelectedCategoryId(null)}
          className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors ${selectedCategoryId === null ? "bg-amber-400 text-black" : "bg-[#111] text-gray-400 border border-gray-700 hover:text-white"}`}
        >
          جميع الأقسام
        </button>
        {categories.map(cat => (
          <button
            key={cat.id}
            onClick={() => setSelectedCategoryId(cat.id)}
            className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors ${selectedCategoryId === cat.id ? "bg-amber-400 text-black" : "bg-[#111] text-gray-400 border border-gray-700 hover:text-white"}`}
          >
            {cat.nameAr}
          </button>
        ))}
      </div>

      {/* Form */}
      {showForm && (
        <div className="luxury-card rounded-2xl p-6 mb-6 border border-amber-400/30">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-white font-bold text-lg">{editId ? "تعديل القسم الفرعي" : "إضافة قسم فرعي جديد"}</h2>
            <button onClick={resetForm} className="text-gray-500 hover:text-white"><X className="w-5 h-5" /></button>
          </div>
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Parent Category Select */}
            {!editId && (
              <div>
                <label className="text-gray-400 text-xs mb-1 block">القسم الرئيسي *</label>
                <select
                  required
                  value={form.categoryId || ""}
                  onChange={e => setForm(f => ({ ...f, categoryId: parseInt(e.target.value) }))}
                  className="w-full bg-[#111] border border-gray-700 text-white rounded-xl px-3 py-2.5 text-sm focus:border-amber-400 outline-none"
                >
                  <option value="">اختر القسم الرئيسي</option>
                  {categories.map(cat => (
                    <option key={cat.id} value={cat.id}>{cat.nameAr}</option>
                  ))}
                </select>
              </div>
            )}
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className="text-gray-400 text-xs mb-1 block">اسم القسم الفرعي (عربي) *</label>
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
                  placeholder="مثال: هواتف آبل"
                />
              </div>
              <div>
                <label className="text-gray-400 text-xs mb-1 block">رابط القسم الفرعي (slug) *</label>
                <input
                  required
                  value={form.slug}
                  onChange={e => setForm(f => ({ ...f, slug: slugify(e.target.value) }))}
                  className="w-full bg-[#111] border border-gray-700 text-white rounded-xl px-3 py-2.5 text-sm focus:border-amber-400 outline-none font-mono"
                  placeholder="apple-phones"
                  dir="ltr"
                />
              </div>
            </div>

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

      {/* Subcategories List */}
      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-20 bg-[#111] rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : sorted.length === 0 ? (
        <div className="luxury-card rounded-2xl p-16 text-center">
          <p className="text-gray-500">لا توجد أقسام فرعية بعد. اضغط "قسم فرعي جديد" للبدء.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {sorted.map((sub, idx) => {
            const parentCat = categories.find(c => c.id === sub.categoryId);
            return (
              <div key={sub.id} className="luxury-card rounded-2xl overflow-hidden flex items-center gap-4 p-3">
                {/* Order Buttons */}
                <div className="flex flex-col gap-1 shrink-0">
                  <button
                    onClick={() => reorderMutation.mutate({ id: sub.id, direction: "up" })}
                    disabled={idx === 0 || reorderMutation.isPending}
                    className="p-1.5 rounded-lg border border-gray-700 text-gray-400 hover:text-amber-400 hover:border-amber-400/50 disabled:opacity-20 transition-all"
                    title="تقديم"
                  >
                    <ChevronUp className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => reorderMutation.mutate({ id: sub.id, direction: "down" })}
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
                  {sub.imageUrl ? (
                    <img src={sub.imageUrl} alt={sub.nameAr} className="w-full h-full object-cover"
                      onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-[#111]">
                      <span className="text-gray-600 text-xs">لا صورة</span>
                    </div>
                  )}
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <p className="text-white font-bold text-sm">{sub.nameAr}</p>
                  <p className="text-gray-600 text-xs font-mono mt-0.5">{sub.slug}</p>
                  {parentCat && (
                    <span className="inline-block mt-1 text-[10px] bg-amber-400/10 text-amber-400 border border-amber-400/20 rounded-md px-1.5 py-0.5">
                      {parentCat.nameAr}
                    </span>
                  )}
                </div>

                {/* Actions */}
                <div className="flex gap-2 shrink-0">
                  <button
                    onClick={() => startEdit(sub)}
                    className="p-2 bg-amber-400 text-black rounded-xl hover:bg-amber-300 transition"
                    title="تعديل"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => {
                      if (confirm(`هل أنت متأكد من حذف "${sub.nameAr}"؟`))
                        deleteMutation.mutate(sub.id);
                    }}
                    className="p-2 bg-red-500/80 text-white rounded-xl hover:bg-red-500 transition"
                    title="حذف"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
