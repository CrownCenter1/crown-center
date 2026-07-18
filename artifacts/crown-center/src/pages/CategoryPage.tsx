import { useState, useMemo } from "react";
import { useRoute } from "wouter";
import { useListProducts, useListCategories } from "@workspace/api-client-react";
import { useQuery } from "@tanstack/react-query";
import ProductCard from "@/components/ProductCard";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "wouter";
import { ArrowRight, MessageCircle, SlidersHorizontal, X } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import { useScrollRestoration } from "@/hooks/useScrollRestoration";

const WHATSAPP_NUMBER = "9647758967361";

interface Subcategory { id: number; nameAr: string; slug: string; categoryId: number; imageUrl: string; }

export default function CategoryPage() {
  const [, params] = useRoute("/category/:slug");
  const slug = params?.slug ?? "";
  const [selectedSubcategoryId, setSelectedSubcategoryId] = useState<number | null>(null);
  const [sort, setSort] = useState("newest");
  const [minPrice, setMinPrice] = useState(0);
  const [maxPrice, setMaxPrice] = useState(500000);
  const [filterOpen, setFilterOpen] = useState(false);

  const { data: categories } = useListCategories();
  const category = categories?.find(c => c.slug === slug);

  const { data: subcategories = [] } = useQuery<Subcategory[]>({
    queryKey: ["subcategories", category?.id],
    queryFn: async () => {
      if (!category?.id) return [];
      const res = await apiFetch(`/api/subcategories?categoryId=${category.id}`);
      return res.json();
    },
    enabled: !!category?.id,
  });

  const { data: products, isLoading } = useListProducts({
    category: slug,
    sort: sort as "newest" | "price_asc" | "price_desc" | "rating" | undefined,
  } as Parameters<typeof useListProducts>[0]);

  useScrollRestoration(!isLoading);

  type ProductWithSub = typeof products extends (infer T)[] | undefined ? T & { subcategoryId?: number | null } : never;

  const filteredProducts = useMemo(() => {
    let list = (products ?? []) as unknown as (ProductWithSub & { price: number | string })[];
    if (selectedSubcategoryId !== null) {
      list = list.filter(p => (p as unknown as ProductWithSub).subcategoryId === selectedSubcategoryId);
    }
    list = list.filter(p => {
      const price = Number(p.price);
      return price >= minPrice && price <= maxPrice;
    });
    return list;
  }, [products, selectedSubcategoryId, minPrice, maxPrice]);

  const hasActiveFilters = minPrice > 0 || maxPrice < 500000;

  const resetFilters = () => { setMinPrice(0); setMaxPrice(500000); };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href="/" className="hover:text-amber-400">الرئيسية</Link>
        <ArrowRight className="w-3 h-3" />
        <span className="text-gray-300">{category?.nameAr ?? slug}</span>
      </div>

      <div className="mb-6 flex items-center justify-between gap-3 flex-wrap">
        <h1 className="text-3xl font-bold text-white">{category?.nameAr ?? slug}</h1>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className={`border-gray-700 gap-1.5 text-sm ${filterOpen ? "border-amber-400/60 text-amber-400" : "text-gray-300"}`}
            onClick={() => setFilterOpen(!filterOpen)}
          >
            <SlidersHorizontal className="w-4 h-4" />
            فلترة
            {hasActiveFilters && <span className="w-2 h-2 rounded-full bg-amber-400 inline-block" />}
          </Button>
          <Select value={sort} onValueChange={setSort}>
            <SelectTrigger className="w-40 bg-[#111] border-gray-700 text-white text-sm h-9">
              <SelectValue placeholder="ترتيب" />
            </SelectTrigger>
            <SelectContent className="bg-[#111] border-gray-700">
              <SelectItem value="newest">الأحدث</SelectItem>
              <SelectItem value="price_asc">السعر: من الأقل</SelectItem>
              <SelectItem value="price_desc">السعر: من الأعلى</SelectItem>
              <SelectItem value="rating">الأعلى تقييماً</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Filter Panel */}
      {filterOpen && (
        <div className="luxury-card rounded-2xl p-5 mb-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-white font-bold">نطاق السعر</h3>
            {hasActiveFilters && (
              <button onClick={resetFilters} className="text-xs text-gray-500 hover:text-amber-400 flex items-center gap-1">
                <X className="w-3 h-3" /> مسح
              </button>
            )}
          </div>
          <div className="space-y-5">
            <div>
              <div className="flex justify-between text-sm text-gray-400 mb-2">
                <span>الحد الأدنى</span>
                <span className="text-amber-400 font-semibold">{minPrice.toLocaleString("en-US")} د.ع</span>
              </div>
              <Slider
                value={[minPrice]}
                onValueChange={(vals) => setMinPrice(Math.min(vals[0], maxPrice - 1000))}
                min={0}
                max={10000000}
                step={1000}
              />
            </div>
            <div>
              <div className="flex justify-between text-sm text-gray-400 mb-2">
                <span>الحد الأقصى</span>
                <span className="text-amber-400 font-semibold">{maxPrice.toLocaleString("en-US")} د.ع</span>
              </div>
              <Slider
                value={[maxPrice]}
                onValueChange={(vals) => setMaxPrice(Math.max(vals[0], minPrice + 1000))}
                min={0}
                max={10000000}
                step={1000}
              />
            </div>
          </div>
        </div>
      )}

      {/* Subcategory Pills */}
      {subcategories.length > 0 && (
        <div className="flex gap-2 overflow-x-auto mb-6 pb-1 scrollbar-hide" style={{scrollbarWidth:"none"}}>
          <button
            onClick={() => setSelectedSubcategoryId(null)}
            className={`shrink-0 px-4 py-2 rounded-xl text-sm font-medium transition-all ${selectedSubcategoryId === null ? "bg-amber-400 text-black" : "bg-[#111] text-gray-400 border border-gray-700 hover:text-white hover:border-gray-500"}`}
          >
            الكل
          </button>
          {subcategories.map(sub => (
            <button
              key={sub.id}
              onClick={() => setSelectedSubcategoryId(sub.id === selectedSubcategoryId ? null : sub.id)}
              className={`shrink-0 px-4 py-2 rounded-xl text-sm font-medium transition-all ${selectedSubcategoryId === sub.id ? "bg-amber-400 text-black" : "bg-[#111] text-gray-400 border border-gray-700 hover:text-white hover:border-gray-500"}`}
            >
              {sub.nameAr}
            </button>
          ))}
        </div>
      )}

      {isLoading ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-72 rounded-2xl" />)}
        </div>
      ) : filteredProducts?.length === 0 ? (
        <div className="text-center py-24">
          <p className="text-gray-500 text-lg">لا توجد منتجات في هذا القسم</p>
          {hasActiveFilters && (
            <button onClick={resetFilters} className="mt-3 text-amber-400 text-sm hover:underline">مسح الفلاتر</button>
          )}
          <br />
          <Link href="/products" className="text-amber-400 mt-4 inline-block hover:underline">تصفح جميع المنتجات</Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {filteredProducts?.map((p) => <ProductCard key={p.id} product={p as never} />)}
        </div>
      )}

      {/* WhatsApp Contact Card */}
      <div className="relative overflow-hidden rounded-2xl border border-[rgba(201,162,39,0.2)] bg-gradient-to-l from-[#0d1a0d] via-[#0a0f0a] to-[#0a0a0a] p-6 mt-10 flex flex-col md:flex-row items-center gap-5">
        <div className="absolute -top-10 -left-10 w-40 h-40 bg-green-500/5 rounded-full blur-3xl pointer-events-none" />
        <div className="w-14 h-14 rounded-2xl bg-green-500/15 flex items-center justify-center shrink-0">
          <MessageCircle className="w-7 h-7 text-green-400" />
        </div>
        <div className="flex-1 text-center md:text-right">
          <p className="text-white font-bold text-base md:text-lg">لم تجد المنتج الذي تبحث عنه؟ راسلنا وسنوفّره لك</p>
        </div>
        <a
          href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
            `مرحباً مركز كراون 👋\nأبحث عن منتج في قسم: ${category?.nameAr ?? slug}`
          )}`}
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0 flex items-center gap-2 px-6 py-3 bg-green-500 hover:bg-green-400 text-white font-bold rounded-2xl transition-all shadow-lg shadow-green-500/20 text-sm"
        >
          <MessageCircle className="w-4 h-4" />
          راسلنا الآن
        </a>
      </div>
    </div>
  );
}
