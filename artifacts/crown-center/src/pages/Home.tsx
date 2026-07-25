import { useState, useEffect } from "react";
import { Link } from "wouter";
import { ChevronLeft, Zap, Shield, Truck, Crown, MessageCircle, Phone, MapPin, Facebook } from "lucide-react";
import { useGetNewArrivals, useListCategories } from "@workspace/api-client-react";
import { useQuery } from "@tanstack/react-query";
import { useScrollRestoration } from "@/hooks/useScrollRestoration";
import ProductCard from "@/components/ProductCard";
import { Skeleton } from "@/components/ui/skeleton";
import { apiFetch } from "@/lib/api";

function InstagramIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
      <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/>
    </svg>
  );
}

interface HeroSlide {
  id: number;
  title: string;
  subtitle: string;
  ctaText: string;
  ctaHref: string;
  imageUrl: string;
  sortOrder: number;
  isActive: boolean;
}

interface Product {
  id: number;
  nameAr: string;
  price: number;
  imageUrl: string;
  [key: string]: unknown;
}

interface Category {
  id: number;
  nameAr: string;
  slug: string;
  icon: string;
  imageUrl: string;
  sortOrder: number;
}

const fallbackSlides: HeroSlide[] = [
  {
    id: 0,
    title: "مركز كراون",
    subtitle: "تجربة تسوق فاخرة للإلكترونيات",
    ctaText: "تسوق الآن",
    ctaHref: "/products",
    imageUrl: "https://images.unsplash.com/photo-1603921326210-6edd2d60ca68?w=800&q=80",
    sortOrder: 0,
    isActive: true,
  },
];

const WHATSAPP_NUMBER = "9647758967361";
const WHATSAPP_MESSAGE = encodeURIComponent(
  "مرحباً مركز كراون 👋\nأريد الاستفسار عن منتج:\n\nاسم المنتج: \nتفاصيل المنتج: \nصورة المنتج (إن وجدت): "
);

const SectionRow = ({ loading, products }: { loading: boolean; products?: any[] }) => (
  loading ? (
    <div className="flex gap-2 overflow-x-auto pb-2">
      {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-44 w-32 shrink-0 rounded-xl" />)}
    </div>
  ) : (
    <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
      {products?.map((p) => (
        <div key={p.id} className="shrink-0 w-[130px]">
          <ProductCard product={p} compact />
        </div>
      ))}
    </div>
  )
);

function CategorySection({ cat, newArrivals, loadingNew }: { cat: Category; newArrivals?: any[]; loadingNew: boolean }) {
  const isNewArrivals = cat.slug === "new-arrivals";

  const { data: catProducts, isLoading: loadingCat } = useQuery<any[]>({
    queryKey: ["home-cat", cat.slug],
    queryFn: async () => {
      const res = await apiFetch(`/api/products?category=${cat.slug}&limit=10`);
      return res.json();
    },
    staleTime: 120000,
    enabled: !isNewArrivals,
  });

  const products = isNewArrivals ? newArrivals : catProducts;
  const loading = isNewArrivals ? loadingNew : loadingCat;

  if (!loading && (!products || products.length === 0)) return null;

  const viewAllHref = isNewArrivals ? "/products?isNew=true" : `/category/${cat.slug}`;

  return (
    <section className="mt-6 px-3">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-1.5">
          <h2 className="text-white font-bold text-base md:text-lg">{cat.nameAr}</h2>
        </div>
        <Link href={viewAllHref} className="text-amber-400 text-xs flex items-center gap-0.5 hover:text-amber-300">
          عرض الكل <ChevronLeft className="w-3 h-3" />
        </Link>
      </div>
      <SectionRow loading={loading} products={products} />
    </section>
  );
}

export default function Home() {
  const { data: newArrivals, isLoading: loadingNew, isError: newArrivalsError } = useGetNewArrivals();
  const { data: categories, isError: categoriesError, refetch: refetchCategories } = useListCategories();
  const [storeLocationUrl, setStoreLocationUrl] = useState("");
  const [apiError, setApiError] = useState(false);

  // Warm up Render on mount to prevent cold-start failures
  useEffect(() => {
    apiFetch("/api/healthz").catch(() => {});
  }, []);

  // Track when all main data queries have errored out
  useEffect(() => {
    if (categoriesError && newArrivalsError) setApiError(true);
    else if (!categoriesError && !newArrivalsError) setApiError(false);
  }, [categoriesError, newArrivalsError]);

  useEffect(() => {
    apiFetch("/api/settings")
      .then((r) => r.json())
      .then((d: Record<string, string>) => setStoreLocationUrl(d.store_location_url ?? ""))
      .catch(() => {});
  }, []);

  const { data: fetchedBanners, isLoading: loadingBanners } = useQuery<HeroSlide[]>({
    queryKey: ["banners"],
    queryFn: async () => { const res = await apiFetch("/api/banners"); const d = await res.json(); return Array.isArray(d) ? d : []; },
    staleTime: 60000,
  });

  useScrollRestoration(!loadingNew && !loadingBanners);

  const { data: exploreProducts, isLoading: loadingExplore } = useQuery<Product[]>({
    queryKey: ["explore"],
    queryFn: async () => { const res = await apiFetch("/api/products/explore"); const d = await res.json(); return Array.isArray(d) ? d : []; },
    staleTime: 60000,
    refetchOnWindowFocus: true,
  });

  const fetchedBannersArray = Array.isArray(fetchedBanners) ? fetchedBanners : [];
  const heroSlides = (!loadingBanners && fetchedBannersArray.length > 0) ? fetchedBannersArray : (!loadingBanners ? fallbackSlides : []);

  const [currentSlide, setCurrentSlide] = useState(0);
  const [prevSlide, setPrevSlide] = useState<number | null>(null);
  const [animating, setAnimating] = useState(false);
  const [direction, setDirection] = useState<"left" | "right">("left");
  const [touchStartX, setTouchStartX] = useState<number | null>(null);

  function goToSlide(idx: number, dir?: "left" | "right") {
    if (animating || idx === currentSlide) return;
    const d = dir ?? (idx > currentSlide ? "left" : "right");
    setDirection(d);
    setPrevSlide(currentSlide);
    setCurrentSlide(idx);
    setAnimating(true);
    setTimeout(() => { setPrevSlide(null); setAnimating(false); }, 460);
  }

  useEffect(() => { setCurrentSlide(0); setPrevSlide(null); }, [heroSlides.length]);

  useEffect(() => {
    const timer = setInterval(() => { goToSlide((currentSlide + 1) % heroSlides.length, "left"); }, 4500);
    return () => clearInterval(timer);
  }, [heroSlides.length, currentSlide, animating]);

  const slide = heroSlides[currentSlide] ?? heroSlides[0];

  const categoriesArray = Array.isArray(categories) ? (categories as unknown as Category[]) : [];
  const carouselCategories = categoriesArray.filter(c => c.slug !== "new-arrivals");
  const sortedCategories = categoriesArray.slice().sort((a, b) => a.sortOrder - b.sortOrder);

  return (
    <div className="bg-[#0a0a0a]">
      {/* Hero Slider */}
      {loadingBanners ? (
        <div className="mx-3 mt-3 rounded-2xl overflow-hidden min-h-[160px] md:min-h-[240px] bg-[#111] animate-pulse" />
      ) : (
      <section
        className="relative overflow-hidden mx-3 mt-3 rounded-2xl"
        style={{ minHeight: "160px" }}
        onTouchStart={(e) => setTouchStartX(e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (touchStartX === null) return;
          const dx = e.changedTouches[0].clientX - touchStartX;
          if (Math.abs(dx) > 50) {
            if (dx < 0) {
              goToSlide((currentSlide + 1) % heroSlides.length, "left");
            } else {
              goToSlide((currentSlide - 1 + heroSlides.length) % heroSlides.length, "right");
            }
          }
          setTouchStartX(null);
        }}
      >
        <div className="absolute inset-0">
          {prevSlide !== null && (
            <img key={`exit-${prevSlide}`} src={heroSlides[prevSlide]?.imageUrl} alt=""
              className={`absolute inset-0 w-full h-full object-cover ${direction === "left" ? "banner-exit-to-left" : "banner-exit-to-right"}`} />
          )}
          {slide && (
            <img key={`enter-${currentSlide}`} src={slide.imageUrl} alt=""
              className={`absolute inset-0 w-full h-full object-cover ${animating ? (direction === "left" ? "banner-enter-from-right" : "banner-enter-from-left") : ""}`} />
          )}
        </div>
        <div className="relative z-10 min-h-[160px] md:min-h-[240px]" />
        <div className="absolute bottom-3 left-0 right-0 flex justify-center gap-1.5 z-20">
          {heroSlides.map((_, i) => (
            <button key={i} onClick={() => goToSlide(i)}
              className={`rounded-full transition-all ${i === currentSlide ? "w-5 h-1.5 bg-amber-400" : "w-1.5 h-1.5 bg-white/40"}`} />
          ))}
        </div>
      </section>
      )}

      {/* Features Bar */}
      <section className="mx-3 mt-3 bg-[#111] rounded-2xl border border-[rgba(201,162,39,0.1)]">
        <div className="grid grid-cols-4 divide-x divide-x-reverse divide-[rgba(201,162,39,0.1)]">
          {[
            { icon: Crown, title: "جودة مضمونة", desc: "منتجات أصلية 100%" },
            { icon: Truck, title: "توصيل سريع", desc: "لجميع المحافظات" },
            { icon: Zap, title: "دفع آمن", desc: "بطرق دفع متعددة" },
            { icon: Shield, title: "ضمان أصلي", desc: "على جميع المنتجات" },
          ].map((f, i) => (
            <div key={i} className="flex flex-col items-center text-center gap-1 p-3">
              <f.icon className="w-4 h-4 md:w-5 md:h-5 text-amber-400 mb-1" />
              <p className="text-white font-semibold text-[10px] md:text-xs">{f.title}</p>
              <p className="text-gray-500 text-[9px] md:text-[10px] hidden md:block">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── الأقسام carousel (excludes new-arrivals virtual category) ── */}
      {carouselCategories.length > 0 && (
        <section className="mt-6 px-3">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-white font-bold text-base md:text-lg">الأقسام</h2>
            <Link href="/products" className="text-amber-400 text-xs flex items-center gap-0.5 hover:text-amber-300">
              عرض الكل <ChevronLeft className="w-3 h-3" />
            </Link>
          </div>
          <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
            {carouselCategories.map((cat) => {
              const imgUrl = cat.imageUrl || `https://placehold.co/200x200/111/c9a227?text=${cat.nameAr}`;
              return (
                <Link key={cat.id} href={`/category/${cat.slug}`} className="shrink-0">
                  <div className="w-16 md:w-20 rounded-xl overflow-hidden bg-[#111] border border-[rgba(201,162,39,0.12)] hover:border-amber-400/40 transition-colors cursor-pointer group">
                    <div className="h-14 md:h-16 overflow-hidden">
                      <img src={imgUrl} alt={cat.nameAr}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        onError={(e) => { (e.target as HTMLImageElement).src = `https://placehold.co/200x200/111/c9a227?text=${cat.nameAr}`; }} />
                    </div>
                    <div className="p-1.5 text-center">
                      <p className="text-white text-[10px] font-semibold leading-tight">{cat.nameAr}</p>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* ── الكل (always first, random daily order) ── */}
      <section className="mt-6 px-3">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-1.5">
            <span className="text-base">🛍️</span>
            <h2 className="text-white font-bold text-base md:text-lg">الكل</h2>
          </div>
          <Link href="/products" className="text-amber-400 text-xs flex items-center gap-0.5 hover:text-amber-300">
            عرض الكل <ChevronLeft className="w-3 h-3" />
          </Link>
        </div>
        <SectionRow loading={loadingExplore} products={exploreProducts} />
      </section>

      {/* ── Dynamic category sections (sorted by admin sortOrder) ── */}
      {sortedCategories.map((cat) => (
        <CategorySection
          key={cat.id}
          cat={cat}
          newArrivals={newArrivals as unknown as Product[]}
          loadingNew={loadingNew}
        />
      ))}


      {/* ── API Error Retry Banner ── */}
      {apiError && (
        <div className="mx-3 mt-4 rounded-2xl border border-red-800/40 bg-gradient-to-l from-[#1a0a0a] to-[#0a0a0a] p-4 flex items-center gap-4">
          <div className="flex-1">
            <p className="text-white font-bold text-sm">تعذّر تحميل المنتجات</p>
            <p className="text-gray-500 text-xs mt-0.5">تحقق من الاتصال أو أعد المحاولة</p>
          </div>
          <button
            onClick={() => { setApiError(false); refetchCategories(); window.location.reload(); }}
            className="shrink-0 px-4 py-2 bg-amber-400 text-black font-bold rounded-xl text-xs hover:bg-amber-300 transition-colors"
          >
            إعادة المحاولة
          </button>
        </div>
      )}

      {/* ── Contact Card ── */}
      <section className="mt-4 mx-3 flex flex-col gap-3">
        {/* WhatsApp */}
        <div className="relative overflow-hidden rounded-2xl border border-[rgba(201,162,39,0.2)] bg-gradient-to-l from-[#0d1a0d] via-[#0a0f0a] to-[#0a0a0a] p-5">
          <div className="absolute -top-10 -left-10 w-40 h-40 bg-green-500/5 rounded-full blur-3xl pointer-events-none" />
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-green-500/15 flex items-center justify-center shrink-0">
              <MessageCircle className="w-6 h-6 text-green-400" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-white font-bold text-sm">لم تجد منتجك هنا؟</p>
              <p className="text-gray-500 text-xs mt-0.5">راسلنا وسنوفّره لك</p>
            </div>
            <a
              href={`https://wa.me/${WHATSAPP_NUMBER}?text=${WHATSAPP_MESSAGE}`}
              target="_blank" rel="noopener noreferrer"
              className="shrink-0 flex items-center gap-2 px-4 py-2.5 bg-green-500 hover:bg-green-400 text-white font-bold rounded-xl transition-all text-xs"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              واتساب
            </a>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[rgba(201,162,39,0.1)] mt-10 bg-[#070707]">
        <div className="max-w-7xl mx-auto px-4">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-8 py-10">
            <div className="col-span-2 md:col-span-1">
              <div className="flex items-center gap-2 mb-3">
                <Crown className="w-6 h-6 text-amber-400" />
                <span className="text-lg font-bold text-amber-400">مركز كراون</span>
              </div>
              <p className="text-gray-500 text-sm">متجرك الأول للإلكترونيات الفاخرة في العراق</p>
            </div>
            <div>
              <h4 className="text-white font-semibold mb-3 text-sm">الأقسام</h4>
              <div className="flex flex-col gap-2">
                {carouselCategories.map(c => (
                  <Link key={c.id} href={`/category/${c.slug}`} className="text-gray-500 text-xs hover:text-amber-400 transition-colors">{c.nameAr}</Link>
                ))}
              </div>
            </div>
            <div>
              <h4 className="text-white font-semibold mb-3 text-sm">روابط مفيدة</h4>
              <div className="flex flex-col gap-2 text-gray-500 text-xs">
                <Link href="/products" className="hover:text-amber-400 transition-colors">جميع المنتجات</Link>
                <Link href="/cart" className="hover:text-amber-400 transition-colors">سلة المشتريات</Link>
                <Link href="/orders" className="hover:text-amber-400 transition-colors">طلباتي</Link>
                <Link href="/account" className="hover:text-amber-400 transition-colors">حسابي</Link>
              </div>
            </div>
          </div>

          <div className="border-t border-[rgba(201,162,39,0.1)] pt-8 pb-10">
            <h3 className="text-white font-bold text-xl mb-5">تواصل معنا</h3>
            <div className="border border-[rgba(201,162,39,0.3)] rounded-2xl bg-[#0d0d0d] overflow-hidden">
              <div className="flex flex-row">
                <a
                  href={storeLocationUrl || "#"}
                  target={storeLocationUrl ? "_blank" : undefined}
                  rel="noopener noreferrer"
                  className="flex flex-col items-center justify-center gap-1 px-3 py-4 w-24 sm:w-32 border-l border-[rgba(201,162,39,0.15)] shrink-0 hover:bg-[rgba(201,162,39,0.03)] transition-colors"
                  title="افتح الموقع على الخريطة"
                >
                  <div className="w-12 h-12 rounded-full bg-amber-500/10 border border-amber-500/25 flex items-center justify-center">
                    <MapPin className="w-6 h-6 text-amber-400" />
                  </div>
                  <p className="text-gray-400 text-[9px] sm:text-[10px] text-center leading-tight">كربلاء<br/>العراق</p>
                </a>
                <div className="flex-1 divide-y divide-[rgba(201,162,39,0.1)]">
                  <a href="https://wa.me/9647734563506" target="_blank" rel="noopener noreferrer"
                    className="flex items-center justify-between px-3 sm:px-5 py-3.5 hover:bg-[rgba(201,162,39,0.03)] transition-colors group">
                    <div className="text-right min-w-0">
                      <p className="text-amber-400 font-bold text-xs mb-0.5">واتساب</p>
                      <p className="text-gray-300 text-sm font-semibold">07734563506</p>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-green-500/15 border border-green-500/30 flex items-center justify-center shrink-0 mr-2">
                      <MessageCircle className="w-5 h-5 text-green-400" />
                    </div>
                  </a>
                  <a href="tel:07758967361"
                    className="flex items-center justify-between px-3 sm:px-5 py-3.5 hover:bg-[rgba(201,162,39,0.03)] transition-colors group">
                    <div className="text-right min-w-0">
                      <p className="text-amber-400 font-bold text-xs mb-0.5">للإستفسار</p>
                      <p className="text-gray-300 text-sm font-semibold">07758967361</p>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center shrink-0 mr-2">
                      <Phone className="w-5 h-5 text-amber-400" />
                    </div>
                  </a>
                  <a href="https://www.instagram.com/c.ax11?igsh=YzFnc2VqbHN4djUw" target="_blank" rel="noopener noreferrer"
                    className="flex items-center justify-between px-3 sm:px-5 py-3.5 hover:bg-[rgba(201,162,39,0.03)] transition-colors group">
                    <div className="text-right min-w-0">
                      <p className="text-amber-400 font-bold text-xs mb-0.5">إنستغرام</p>
                      <p className="text-gray-300 text-sm font-semibold">c.ax11</p>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-pink-500/20 to-purple-500/20 border border-pink-500/30 flex items-center justify-center shrink-0 mr-2">
                      <InstagramIcon className="w-5 h-5 text-pink-400" />
                    </div>
                  </a>
                  <a href="https://www.facebook.com/share/1Dka7VZJXw/" target="_blank" rel="noopener noreferrer"
                    className="flex items-center justify-between px-3 sm:px-5 py-3.5 hover:bg-[rgba(201,162,39,0.03)] transition-colors group">
                    <div className="text-right min-w-0">
                      <p className="text-amber-400 font-bold text-xs mb-0.5">فيسبوك</p>
                      <p className="text-gray-300 text-sm font-semibold">مركز كراون</p>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-blue-500/15 border border-blue-500/30 flex items-center justify-center shrink-0 mr-2">
                      <Facebook className="w-5 h-5 text-blue-400" />
                    </div>
                  </a>
                </div>
              </div>
            </div>
          </div>

          <div className="border-t border-[rgba(201,162,39,0.1)] py-6 flex flex-col items-center gap-2">
            <Crown className="w-5 h-5 text-amber-400/50" />
            <p className="text-gray-600 text-xs">© 2025 مركز كراون. جميع الحقوق محفوظة.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
