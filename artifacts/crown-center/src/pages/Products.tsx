import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { Filter, SortAsc, X, ArrowRight } from "lucide-react";
import { Link } from "wouter";
import { useListProducts, useListCategories } from "@workspace/api-client-react";
import ProductCard from "@/components/ProductCard";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { useAuth } from "@/contexts/AuthContext";
import { useScrollRestoration } from "@/hooks/useScrollRestoration";

export default function Products() {
  const [location] = useLocation();
  const { isAdmin } = useAuth();
  const searchParams = new URLSearchParams(typeof window !== "undefined" ? window.location.search : "");

  const [search, setSearch] = useState(searchParams.get("search") ?? "");
  const [category, setCategory] = useState(searchParams.get("category") ?? "");
  const [sort, setSort] = useState("newest");
  const [maxPrice, setMaxPrice] = useState(10000);
  const [onSale, setOnSale] = useState(searchParams.get("onSale") === "true");
  const [featured, setFeatured] = useState(searchParams.get("featured") === "true");
  const [filterOpen, setFilterOpen] = useState(false);

  const { data: categories } = useListCategories();
  const { data: products, isLoading } = useListProducts({
    search: search || undefined,
    category: category || undefined,
    sort: sort as "newest" | "price_asc" | "price_desc" | "rating" | undefined,
    maxPrice: maxPrice < 10000 ? maxPrice : undefined,
    onSale: onSale || undefined,
    featured: featured || undefined,
  });

  useScrollRestoration(!isLoading);

  const selectedCat = categories?.find(c => c.slug === category);

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href="/" className="hover:text-amber-400">الرئيسية</Link>
        <ArrowRight className="w-3 h-3" />
        <span className="text-gray-300">{selectedCat ? selectedCat.nameAr : "جميع المنتجات"}</span>
      </div>
      <div className="flex flex-col md:flex-row gap-6">
        {/* Sidebar Filters */}
        <aside className={`md:w-64 shrink-0 ${filterOpen ? "block" : "hidden md:block"}`}>
          <div className="luxury-card rounded-2xl p-5 sticky top-24">
            <h3 className="text-white font-bold text-lg mb-4">تصفية النتائج</h3>

            {/* Category */}
            <div className="mb-5">
              <h4 className="text-gray-400 text-sm font-semibold mb-3">القسم</h4>
              <div className="flex flex-col gap-2">
                <button
                  onClick={() => { setCategory(""); setFilterOpen(false); }}
                  className={`text-right text-sm px-3 py-2 rounded-lg transition-colors ${!category ? "bg-amber-400/20 text-amber-400" : "text-gray-400 hover:text-white"}`}
                >
                  جميع الأقسام
                </button>
                {categories?.map((cat) => (
                  <button
                    key={cat.id}
                    onClick={() => { setCategory(cat.slug); setFilterOpen(false); }}
                    className={`text-right text-sm px-3 py-2 rounded-lg transition-colors ${category === cat.slug ? "bg-amber-400/20 text-amber-400" : "text-gray-400 hover:text-white"}`}
                  >
                    {cat.nameAr}
                  </button>
                ))}
              </div>
            </div>

            {/* Price Range */}
            <div className="mb-5">
              <h4 className="text-gray-400 text-sm font-semibold mb-3">الحد الأقصى للسعر</h4>
              <Slider
                value={[maxPrice]}
                onValueChange={(vals) => setMaxPrice(vals[0])}
                min={100}
                max={10000}
                step={100}
                className="mb-2"
              />
              <p className="text-amber-400 text-sm font-semibold">{maxPrice.toLocaleString("en-US")} د.ع</p>
            </div>

            {/* Toggles */}
            <div className="flex flex-col gap-2">
              <button
                onClick={() => { setOnSale(!onSale); setFilterOpen(false); }}
                className={`text-right text-sm px-3 py-2 rounded-lg border transition-colors ${onSale ? "border-amber-400 bg-amber-400/10 text-amber-400" : "border-gray-700 text-gray-400 hover:border-gray-500"}`}
              >
                عروض وخصومات فقط
              </button>
              <button
                onClick={() => { setFeatured(!featured); setFilterOpen(false); }}
                className={`text-right text-sm px-3 py-2 rounded-lg border transition-colors ${featured ? "border-amber-400 bg-amber-400/10 text-amber-400" : "border-gray-700 text-gray-400 hover:border-gray-500"}`}
              >
                المنتجات المميزة
              </button>
            </div>

            {/* Reset */}
            {(category || onSale || featured || maxPrice < 10000) && (
              <button
                onClick={() => { setCategory(""); setOnSale(false); setFeatured(false); setMaxPrice(10000); }}
                className="mt-4 w-full text-sm text-gray-500 hover:text-amber-400 flex items-center justify-center gap-1"
              >
                <X className="w-3 h-3" /> مسح الفلاتر
              </button>
            )}
          </div>
        </aside>

        {/* Products Grid */}
        <div className="flex-1">
          <div className="flex items-center justify-between mb-5 gap-3 flex-wrap">
            <div>
              <h1 className="text-xl font-bold text-white">
                {selectedCat ? selectedCat.nameAr : search ? `نتائج: "${search}"` : "جميع المنتجات"}
              </h1>
              {isAdmin && products && <p className="text-gray-500 text-sm">{products.length} منتج</p>}
            </div>
            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                size="sm"
                className="md:hidden border-gray-700 text-gray-300"
                onClick={() => setFilterOpen(!filterOpen)}
              >
                <Filter className="w-4 h-4 ml-1" />
                فلاتر
              </Button>
              <Select value={sort} onValueChange={setSort}>
                <SelectTrigger className="w-40 bg-[#111] border-gray-700 text-white">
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

          {isLoading ? (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              {Array.from({ length: 9 }).map((_, i) => <Skeleton key={i} className="h-72 rounded-2xl" />)}
            </div>
          ) : products?.length === 0 ? (
            <div className="text-center py-24">
              <p className="text-gray-500 text-lg mb-2">لا توجد منتجات</p>
              <p className="text-gray-600 text-sm">جرب تغيير معايير البحث</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              {products?.map((p) => <ProductCard key={p.id} product={p} />)}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
