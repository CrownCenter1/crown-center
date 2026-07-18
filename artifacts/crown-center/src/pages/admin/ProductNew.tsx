import { useState } from "react";
import { useLocation } from "wouter";
import { ArrowRight, Sparkles } from "lucide-react";
import CategoryDropdown from "@/components/CategoryDropdown";
import { useCreateProduct, useListCategories, getListProductsQueryKey } from "@workspace/api-client-react";
import { useQueryClient, useQuery } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Link } from "wouter";
import ImageUpload from "@/components/ImageUpload";
import { apiFetch } from "@/lib/api";
import AIProductModal from "@/components/AIProductModal";

interface Subcategory { id: number; nameAr: string; slug: string; categoryId: number; }

export default function AdminProductNew() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: categories } = useListCategories();
  const [showAIModal, setShowAIModal] = useState(false);
  const createProduct = useCreateProduct({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListProductsQueryKey() });
        setLocation("/admin/products");
        toast({ title: "تم إضافة المنتج بنجاح" });
      },
      onError: (err: unknown) => {
        const msg = (err as { message?: string })?.message ?? "";
        toast({ title: "خطأ", description: msg || "تعذر إضافة المنتج، تحقق من جميع الحقول", variant: "destructive" });
      },
    },
  });

  const [form, setForm] = useState({
    name: "", nameAr: "", description: "", descriptionAr: "",
    price: "", originalPrice: "", wholesalePrice: "", imageUrl: "", brand: "",
    categoryIds: [] as number[], subcategoryId: null as number | null,
    stock: "10", badge: "",
    rating: "0", reviewCount: "0",
    images: [] as string[],
    isNew: false,
  });

  const primaryCategoryId = form.categoryIds[0] ?? null;
  const { data: subcategories = [] } = useQuery<Subcategory[]>({
    queryKey: ["subcategories-for-cat", primaryCategoryId],
    queryFn: async () => {
      if (!primaryCategoryId) return [];
      const res = await apiFetch(`/api/subcategories?categoryId=${primaryCategoryId}`);
      return res.json();
    },
    enabled: !!primaryCategoryId,
  });

  function toggleCategory(id: number) {
    setForm(f => {
      const has = f.categoryIds.includes(id);
      return { ...f, categoryIds: has ? f.categoryIds.filter(c => c !== id) : [...f.categoryIds, id] };
    });
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (form.categoryIds.length === 0) {
      toast({ title: "خطأ", description: "اختر قسماً واحداً على الأقل", variant: "destructive" });
      return;
    }
    createProduct.mutate({
      data: {
        name: form.name, nameAr: form.nameAr, description: form.description || form.descriptionAr,
        descriptionAr: form.descriptionAr, price: parseFloat(form.price),
        originalPrice: form.originalPrice ? parseFloat(form.originalPrice) : null,
        wholesalePrice: form.wholesalePrice ? parseFloat(form.wholesalePrice) : null,
        imageUrl: form.imageUrl, brand: form.brand,
        categoryId: form.categoryIds[0],
        categoryIds: form.categoryIds,
        subcategoryId: form.subcategoryId ?? undefined,
        stock: parseInt(form.stock), badge: form.badge || null,
        images: form.images,
        rating: parseFloat(form.rating) || 0,
        reviewCount: parseInt(form.reviewCount) || 0,
        isFeatured: false,
        isNew: form.isNew,
      } as Parameters<typeof createProduct.mutate>[0]["data"],
    });
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <div className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href="/admin/products" className="hover:text-amber-400">المنتجات</Link>
        <ArrowRight className="w-3 h-3" />
        <span className="text-gray-300">منتج جديد</span>
      </div>

      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-white">إضافة منتج جديد</h1>
        <button
          type="button"
          onClick={() => setShowAIModal(true)}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-400/10 border border-amber-400/30 text-amber-400 hover:bg-amber-400/20 transition-all text-sm font-semibold"
        >
          <Sparkles className="w-4 h-4" />
          إضافة بالذكاء الاصطناعي
        </button>
      </div>

      {showAIModal && (
        <AIProductModal
          onClose={() => setShowAIModal(false)}
          onApply={(result) => {
            setForm((f) => ({
              ...f,
              nameAr: result.nameAr || f.nameAr,
              name: result.nameAr || f.name,
              descriptionAr: result.descriptionAr || f.descriptionAr,
              description: result.descriptionAr || f.description,
              brand: result.brand || f.brand,
              imageUrl: result.imageUrl,
            }));
            setShowAIModal(false);
            toast({ title: "✨ تم ملء البيانات تلقائياً", description: "أضف السعر واختر القسم ثم احفظ" });
          }}
        />
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="luxury-card rounded-2xl p-5 space-y-4">
          <h3 className="text-white font-bold">معلومات المنتج</h3>
          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <label className="text-gray-400 text-sm mb-1.5 block">اسم المنتج (عربي) *</label>
              <Input value={form.nameAr} onChange={(e) => setForm({ ...form, nameAr: e.target.value, name: e.target.value })} required className="bg-[#111] border-gray-700 text-white focus:border-amber-400" placeholder="اسم المنتج بالعربي" />
            </div>
            <div>
              <label className="text-gray-400 text-sm mb-1.5 block">اسم المنتج (إنجليزي)</label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="bg-[#111] border-gray-700 text-white focus:border-amber-400" placeholder="Product name in English" />
            </div>
          </div>
          <div>
            <label className="text-gray-400 text-sm mb-1.5 block">الوصف (عربي) *</label>
            <Textarea value={form.descriptionAr} onChange={(e) => setForm({ ...form, descriptionAr: e.target.value, description: e.target.value })} required rows={3} className="bg-[#111] border-gray-700 text-white focus:border-amber-400 resize-none" placeholder="وصف المنتج" />
          </div>
          <div>
            <label className="text-gray-400 text-sm mb-1.5 block">العلامة التجارية *</label>
            <Input value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} required className="bg-[#111] border-gray-700 text-white focus:border-amber-400" placeholder="مثال: Samsung, Apple" />
          </div>
        </div>

        <div className="luxury-card rounded-2xl p-5 space-y-4">
          <h3 className="text-white font-bold">السعر والمخزون</h3>
          <div className="grid md:grid-cols-3 gap-4">
            <div>
              <label className="text-gray-400 text-sm mb-1.5 block">السعر الحالي *</label>
              <Input type="text" inputMode="decimal" value={form.price ? Number(form.price).toLocaleString("en-US") : ""} onChange={(e) => setForm({ ...form, price: e.target.value.replace(/,/g, "") })} required className="bg-[#111] border-gray-700 text-white focus:border-amber-400" placeholder="0" />
            </div>
            <div>
              <label className="text-gray-400 text-sm mb-1.5 block">السعر الأصلي</label>
              <Input type="text" inputMode="decimal" value={form.originalPrice ? Number(form.originalPrice).toLocaleString("en-US") : ""} onChange={(e) => setForm({ ...form, originalPrice: e.target.value.replace(/,/g, "") })} className="bg-[#111] border-gray-700 text-white focus:border-amber-400" placeholder="قبل الخصم" />
            </div>
            <div>
              <label className="text-gray-400 text-sm mb-1.5 block">الكمية *</label>
              <Input type="text" inputMode="numeric" value={form.stock ? Number(form.stock).toLocaleString("en-US") : ""} onChange={(e) => setForm({ ...form, stock: e.target.value.replace(/,/g, "") })} required className="bg-[#111] border-gray-700 text-white focus:border-amber-400" placeholder="0" />
            </div>
          </div>
          <div className="border border-dashed border-amber-400/30 rounded-xl p-4 bg-amber-400/5">
            <label className="text-amber-400 text-sm mb-1.5 block font-semibold">سعر الجملة <span className="text-amber-400/60 text-xs font-normal">(للأدمن فقط — لا يظهر للزبائن)</span></label>
            <Input type="text" inputMode="decimal" value={form.wholesalePrice ? Number(form.wholesalePrice).toLocaleString("en-US") : ""} onChange={(e) => setForm({ ...form, wholesalePrice: e.target.value.replace(/,/g, "") })} className="bg-[#0a0a0a] border-amber-400/30 text-white focus:border-amber-400" placeholder="0" />
          </div>
          <div className="grid grid-cols-2 gap-4 pt-1 border-t border-gray-800">
            <div>
              <label className="text-gray-400 text-sm mb-1.5 block">التقييم <span className="text-gray-600 text-xs">(0 — 5)</span></label>
              <Input type="number" value={form.rating} onChange={(e) => setForm({ ...form, rating: e.target.value })} min="0" max="5" step="0.1" className="bg-[#111] border-gray-700 text-white focus:border-amber-400" placeholder="0.0" />
              {parseFloat(form.rating) > 0 && (
                <div className="flex items-center gap-0.5 mt-1.5">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <span key={i} className={`text-base ${i < Math.round(parseFloat(form.rating)) ? "text-amber-400" : "text-gray-600"}`}>★</span>
                  ))}
                </div>
              )}
            </div>
            <div>
              <label className="text-gray-400 text-sm mb-1.5 block">عدد المراجعات</label>
              <Input type="number" value={form.reviewCount} onChange={(e) => setForm({ ...form, reviewCount: e.target.value })} min="0" className="bg-[#111] border-gray-700 text-white focus:border-amber-400" placeholder="0" />
              <p className="text-gray-600 text-xs mt-1">النجوم لا تظهر إن كان 0</p>
            </div>
          </div>
        </div>

        <div className="luxury-card rounded-2xl p-5 space-y-4">
          <h3 className="text-white font-bold">الصورة والأقسام</h3>
          <ImageUpload
            value={form.imageUrl}
            onChange={(url) => setForm({ ...form, imageUrl: url })}
            label="الصورة الرئيسية"
            required
          />

          {/* Multi-category selector */}
          <CategoryDropdown
            categories={categories as any}
            selectedIds={form.categoryIds}
            onChange={(ids) => setForm((f) => ({ ...f, categoryIds: ids, subcategoryId: null }))}
          />

          {/* Subcategory selector */}
          {subcategories.length > 0 && (
            <div>
              <label className="text-gray-400 text-sm mb-1.5 block">القسم الفرعي <span className="text-gray-600">(اختياري)</span></label>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setForm(f => ({ ...f, subcategoryId: null }))}
                  className={`px-3 py-1.5 rounded-lg text-sm transition-colors ${form.subcategoryId === null ? "bg-amber-400 text-black font-bold" : "bg-[#111] text-gray-400 border border-gray-700 hover:text-white"}`}
                >
                  بدون قسم فرعي
                </button>
                {subcategories.map(sub => (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setForm(f => ({ ...f, subcategoryId: sub.id }))}
                    className={`px-3 py-1.5 rounded-lg text-sm transition-colors ${form.subcategoryId === sub.id ? "bg-amber-400 text-black font-bold" : "bg-[#111] text-gray-400 border border-gray-700 hover:text-white"}`}
                  >
                    {sub.nameAr}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <label className="text-gray-400 text-sm mb-1.5 block">بطاقة المنتج <span className="text-gray-600">(تظهر في زاوية الصورة)</span></label>
            <Input
              value={form.badge}
              onChange={(e) => setForm({ ...form, badge: e.target.value })}
              className="bg-[#111] border-gray-700 text-white focus:border-amber-400"
              placeholder="مثال: منتج جديد، مستخدم، بالة... (اتركه فارغاً إن لم تحتج)"
              maxLength={20}
            />
            {form.badge && (
              <div className="mt-2 flex items-center gap-2">
                <span className="text-gray-500 text-xs">معاينة:</span>
                <span className="bg-amber-400 text-black text-xs font-bold px-2 py-0.5 rounded-md">{form.badge}</span>
              </div>
            )}
          </div>
          <div className="flex items-center justify-between pt-3 border-t border-gray-800">
            <div>
              <p className="text-white text-sm font-medium">وصل حديثاً 🆕</p>
              <p className="text-gray-500 text-xs mt-0.5">يظهر المنتج في قسم "وصل حديثاً" في الصفحة الرئيسية</p>
            </div>
            <button
              type="button"
              onClick={() => setForm({ ...form, isNew: !form.isNew })}
              className={`relative w-12 h-6 rounded-full transition-colors duration-200 focus:outline-none ${form.isNew ? "bg-amber-400" : "bg-gray-700"}`}
            >
              <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform duration-200 ${form.isNew ? "translate-x-1" : "translate-x-6"}`} />
            </button>
          </div>
        </div>

        <div className="flex gap-3">
          <Button type="submit" disabled={createProduct.isPending || form.categoryIds.length === 0 || !form.imageUrl} className="bg-amber-400 text-black hover:bg-amber-300 font-bold px-8" data-testid="button-save-product">
            {createProduct.isPending ? "جارٍ الحفظ..." : "حفظ المنتج"}
          </Button>
          <Link href="/admin/products">
            <Button variant="ghost" type="button" className="text-gray-400">إلغاء</Button>
          </Link>
        </div>
      </form>
    </div>
  );
}
