import { useState, useRef, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { ShoppingCart, Heart, User, Search, Menu, X, Crown, ChevronDown, ChevronLeft, Bell, Shield, Phone, MessageCircle } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useGetCart, useGetWishlist, useListCategories, useListNotifications, useListProducts } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

function SearchBox({ className }: { className?: string }) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [, setLocation] = useLocation();
  const ref = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [debouncedQuery, setDebouncedQuery] = useState("");

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => setDebouncedQuery(query.trim()), 300);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [query]);

  const { data: results } = useListProducts(
    { search: debouncedQuery },
    { query: { enabled: debouncedQuery.length >= 1 } as any }
  );

  const items = ((results as Array<{ id: number; nameAr: string; price: number; imageUrl?: string }> | undefined) ?? []).slice(0, 6);

  useEffect(() => {
    setOpen(debouncedQuery.length >= 1 && items.length > 0);
  }, [debouncedQuery, items.length]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim()) {
      setLocation(`/products?search=${encodeURIComponent(query.trim())}`);
      setQuery("");
      setOpen(false);
    }
  };

  const handleSelect = (id: number) => {
    setLocation(`/products/${id}`);
    setQuery("");
    setOpen(false);
  };

  return (
    <div ref={ref} className={`relative ${className ?? ""}`}>
      <form onSubmit={handleSubmit}>
        <div className="relative w-full">
          <Input
            type="search"
            placeholder="ابحث عن منتج..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => { if (debouncedQuery && items.length > 0) setOpen(true); }}
            className="w-full bg-[#111] border-[rgba(201,162,39,0.3)] text-white placeholder:text-gray-500 pr-10 focus:border-amber-400 rounded-xl"
            data-testid="input-search"
          />
          <button type="submit" aria-label="بحث" className="absolute right-3 top-1/2 -translate-y-1/2 text-amber-400">
            <Search className="w-4 h-4" />
          </button>
        </div>
      </form>

      {open && (
        <div className="absolute top-full mt-2 right-0 left-0 bg-[#111] border border-[rgba(201,162,39,0.25)] rounded-2xl shadow-2xl z-50 overflow-hidden">
          {items.map((product) => (
            <button
              key={product.id}
              onClick={() => handleSelect(product.id)}
              className="w-full flex items-center gap-3 px-4 py-3 hover:bg-[rgba(201,162,39,0.07)] transition-colors border-b border-gray-800/50 last:border-0 text-right"
            >
              {product.imageUrl && (
                <img
                  src={product.imageUrl}
                  alt={product.nameAr}
                  className="w-10 h-10 rounded-lg object-cover shrink-0 border border-gray-700"
                />
              )}
              <div className="flex-1 min-w-0">
                <p className="text-white text-sm font-medium truncate">{product.nameAr}</p>
                <p className="text-amber-400 text-xs font-bold mt-0.5">
                  {Number(product.price).toLocaleString("en-US")} د.ع
                </p>
              </div>
            </button>
          ))}
          <button
            onClick={handleSubmit as unknown as React.MouseEventHandler}
            className="w-full px-4 py-2.5 text-center text-amber-400 text-xs hover:bg-[rgba(201,162,39,0.05)] transition-colors"
          >
            عرض جميع نتائج "{debouncedQuery}"
          </button>
        </div>
      )}
    </div>
  );
}

export default function Navbar() {
  const [location, setLocation] = useLocation();
  const { user, isAdmin, isAuthenticated } = useAuth();
  const isAdminPage = location.startsWith("/admin");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);

  const { data: cart } = useGetCart();
  const { data: wishlist } = useGetWishlist();
  const { data: categories } = useListCategories();
  const { data: notifications } = useListNotifications();

  const cartCount = cart?.itemCount ?? 0;
  const wishlistCount = wishlist?.length ?? 0;
  const notifCount = notifications?.length ?? 0;

  const [seenCount, setSeenCount] = useState<number>(() => {
    const saved = localStorage.getItem("crown_seen_notif_count");
    return saved ? parseInt(saved) : 0;
  });
  const unreadCount = Math.max(0, notifCount - seenCount);

  const handleNotifOpen = () => {
    setNotifOpen(!notifOpen);
    if (!notifOpen && notifCount > seenCount) {
      setSeenCount(notifCount);
      localStorage.setItem("crown_seen_notif_count", String(notifCount));
    }
  };

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (mobileOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => { document.body.style.overflow = ""; };
  }, [mobileOpen]);

  // أغلق القائمة تلقائياً عند الانتقال لصفحة أخرى
  useEffect(() => {
    setMobileOpen(false);
    setCategoriesOpen(false);
    setNotifOpen(false);
  }, [location]);

  return (
    <>
    <nav className="sticky top-0 z-50 bg-[#0a0a0a] border-b border-[rgba(201,162,39,0.2)] backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4">
        <div className="flex items-center justify-between h-16 gap-4">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2 shrink-0">
            <Crown className="w-7 h-7 text-amber-400" />
            <div className="flex flex-col leading-none">
              <span className="text-xl font-bold font-['Cairo']">
                <span className="text-amber-400">مركز </span>
                <span className="gold-shimmer font-black">كراون</span>
              </span>
              <span className="text-[9px] tracking-[0.18em] text-gray-500 font-light uppercase mt-0.5 select-none">
                crown center
              </span>
            </div>
          </Link>

          {/* Search - desktop */}
          <div className={`flex-1 max-w-xl ${isAdminPage ? "hidden" : "hidden md:block"}`}>
            <SearchBox />
          </div>

          {/* Icons */}
          <div className="flex items-center gap-1">
            {/* Notification Bell */}
            <div className="relative" ref={notifRef}>
              <Button
                variant="ghost"
                size="icon"
                aria-label="الإشعارات"
                className="relative text-gray-300 hover:text-amber-400"
                onClick={handleNotifOpen}
                data-testid="button-notifications"
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[10px] font-bold rounded-full min-w-[1rem] h-4 flex items-center justify-center px-1 animate-pulse">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </Button>

              {notifOpen && (
                <div className="fixed top-16 left-2 right-2 md:absolute md:top-full md:left-auto md:right-0 md:w-80 mt-0 md:mt-2 bg-[#111] border border-[rgba(201,162,39,0.25)] rounded-2xl shadow-2xl z-50 overflow-hidden">
                  <div className="flex items-center justify-between px-4 py-3 border-b border-gray-800">
                    <span className="text-white font-bold text-sm">الإشعارات</span>
                    <Link href="/notifications" onClick={() => setNotifOpen(false)} className="text-amber-400 text-xs hover:text-amber-300">
                      عرض الكل
                    </Link>
                  </div>
                  <div className="max-h-80 overflow-y-auto">
                    {!notifications || notifications.length === 0 ? (
                      <div className="px-4 py-8 text-center text-gray-500 text-sm">لا توجد إشعارات</div>
                    ) : (
                      notifications.slice(0, 5).map((n, i) => (
                        <div
                          key={n.id}
                          className={`px-4 py-3 border-b border-gray-800/50 last:border-0 ${i >= seenCount - (notifCount - notifications.length) ? "bg-amber-400/5" : ""}`}
                        >
                          <p className="text-white text-sm font-semibold mb-0.5">{n.title}</p>
                          <p className="text-gray-400 text-xs line-clamp-2">{n.message}</p>
                          <p className="text-gray-600 text-xs mt-1">
                            {new Date(n.sentAt).toLocaleDateString("ar-IQ")}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                  <Link href="/notifications" onClick={() => setNotifOpen(false)}>
                    <div className="px-4 py-2.5 text-center text-amber-400 text-sm border-t border-gray-800 hover:bg-amber-400/5 transition-colors">
                      عرض جميع الإشعارات
                    </div>
                  </Link>
                </div>
              )}
            </div>

            <Link href="/wishlist" className="hidden md:block">
              <Button variant="ghost" size="icon" aria-label="المفضلة" className="relative text-gray-300 hover:text-amber-400" data-testid="link-wishlist">
                <Heart className="w-5 h-5" />
                {wishlistCount > 0 && (
                  <span className="absolute -top-1 -right-1 bg-amber-400 text-black text-xs rounded-full w-4 h-4 flex items-center justify-center font-bold">{wishlistCount}</span>
                )}
              </Button>
            </Link>
            <Link href="/cart" className="hidden md:block">
              <Button variant="ghost" size="icon" aria-label="سلة التسوق" className="relative text-gray-300 hover:text-amber-400" data-testid="link-cart">
                <ShoppingCart className="w-5 h-5" />
                {cartCount > 0 && (
                  <span className="absolute -top-1 -right-1 bg-amber-400 text-black text-xs rounded-full w-4 h-4 flex items-center justify-center font-bold">{cartCount}</span>
                )}
              </Button>
            </Link>
            <Link href={isAuthenticated ? "/account" : "/auth/login"} className="hidden md:block">
              <Button variant="ghost" size="icon" aria-label="حسابي" className="text-gray-300 hover:text-amber-400" data-testid="link-account">
                <User className="w-5 h-5" />
              </Button>
            </Link>
            <Button variant="ghost" size="icon" aria-label={mobileOpen ? "إغلاق القائمة" : "فتح القائمة"} className="md:hidden text-gray-300" onClick={() => setMobileOpen(!mobileOpen)}>
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </Button>
          </div>
        </div>

        {/* Categories nav - desktop */}
        <div className={`items-center gap-6 pb-3 text-sm ${isAdminPage ? "hidden" : "hidden md:flex"}`}>
          <Link href="/products" className="text-gray-300 hover:text-amber-400 transition-colors">جميع المنتجات</Link>
          <div className="relative" onMouseEnter={() => setCategoriesOpen(true)} onMouseLeave={() => setCategoriesOpen(false)}>
            <button className="flex items-center gap-1 text-gray-300 hover:text-amber-400 transition-colors">
              الأقسام <ChevronDown className="w-3 h-3" />
            </button>
            {categoriesOpen && categories && (
              <div className="absolute top-full right-0 mt-1 w-48 bg-[#111] border border-[rgba(201,162,39,0.2)] rounded-xl shadow-xl z-50">
                {(categories as Array<{ id: number; slug: string; nameAr: string }>).map((cat) => (
                  <Link key={cat.id} href={`/category/${cat.slug}`}
                    className="block px-4 py-2.5 text-gray-300 hover:text-amber-400 hover:bg-[rgba(201,162,39,0.05)] transition-colors first:rounded-t-xl last:rounded-b-xl">
                    {cat.nameAr}
                  </Link>
                ))}
              </div>
            )}
          </div>
          <Link href="/products?onSale=true" className="text-amber-400 font-semibold hover:text-amber-300 transition-colors">العروض</Link>
          <Link href="/technicians" className="flex items-center gap-1.5 text-gray-300 hover:text-amber-400 transition-colors">
            <Shield className="w-3.5 h-3.5 text-amber-400" />
            فنيو التنصيب
          </Link>
          {isAdmin && (
            <Link href="/admin" className="text-blue-400 hover:text-blue-300 transition-colors">لوحة التحكم</Link>
          )}
        </div>

        {/* Mobile search */}
        <div className={`pb-3 ${isAdminPage ? "hidden" : "md:hidden"}`}>
          <SearchBox />
        </div>
      </div>

    </nav>

      {/* ─── Luxury Mobile Drawer ─── */}
      {mobileOpen && (
        <>
          {/* Backdrop */}
          <div
            className="md:hidden fixed inset-0 z-40 bg-black/65 backdrop-blur-sm"
            style={{ animation: 'luxuryFadeIn 300ms ease forwards' }}
            onClick={() => setMobileOpen(false)}
          />

          {/* Drawer Panel — slides from right */}
          <div
            className="md:hidden fixed top-0 right-0 h-full w-[82vw] max-w-[340px] z-50 flex flex-col overflow-hidden"
            dir="rtl"
            style={{ animation: 'luxurySlideIn 300ms cubic-bezier(0.16, 1, 0.3, 1) forwards' }}
          >
            {/* Background */}
            <div className="absolute inset-0 bg-[#080808]" />
            <div className="absolute inset-0 border-l border-amber-400/12" />
            {/* Top gold line */}
            <div className="absolute top-0 inset-x-0 h-px bg-gradient-to-l from-transparent via-amber-400/70 to-transparent" />

            {/* Relative content wrapper */}
            <div className="relative flex flex-col h-full">

              {/* ── Header ── */}
              <div className="px-4 pt-5 pb-5 bg-gradient-to-b from-[#110f00]/70 to-transparent">
                {/* Top row: close button right-aligned */}
                <div className="flex items-center justify-end mb-4">
                  <button
                    onClick={() => setMobileOpen(false)}
                    className="w-9 h-9 rounded-full border border-amber-400/35 bg-amber-400/10 flex items-center justify-center text-amber-400 hover:bg-amber-400/20 active:scale-90 transition-all duration-150"
                    aria-label="إغلاق القائمة"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Logo block */}
                <div className="flex flex-col items-center gap-1.5 text-center">
                  <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-400/20 to-amber-600/8 border border-amber-400/20 flex items-center justify-center mb-1 shadow-lg shadow-amber-400/10">
                    <Crown className="w-7 h-7 text-amber-400" />
                  </div>
                  <span className="text-white font-bold text-lg tracking-wide">مركز كراون</span>
                  <span className="text-[9px] tracking-[0.22em] text-amber-400/40 uppercase">CROWN CENTER</span>
                  <p className="text-gray-500 text-xs mt-1">مرحباً بك في مركز كراون ✨</p>
                </div>
              </div>

              {/* ── Search ── */}
              <div className="px-4 pb-3">
                <SearchBox />
              </div>

              {/* Divider */}
              <div className="mx-4 h-px bg-gradient-to-l from-transparent via-amber-400/15 to-transparent mb-1" />

              {/* ── Scrollable content ── */}
              <div className="flex-1 overflow-y-auto px-4 py-4 pb-28 flex flex-col gap-4">

                {/* الخدمات */}
                <div style={{ animation: 'luxuryFadeUp 350ms 60ms ease both' }}>
                  <p className="text-amber-400/40 text-[9px] font-bold tracking-[0.2em] uppercase mb-2.5 px-1">الخدمات</p>
                  <div className="rounded-2xl overflow-hidden border border-amber-400/12 bg-[#0f0e00]/50">
                    <Link href="/technicians" onClick={() => setMobileOpen(false)}
                      className="flex items-center gap-3 px-4 py-3.5 group active:scale-[0.98] transition-all duration-120 hover:bg-amber-400/8">
                      <div className="w-8 h-8 rounded-xl bg-amber-400/15 flex items-center justify-center shrink-0 group-hover:bg-amber-400/25 transition-colors">
                        <Shield className="w-4 h-4 text-amber-400 group-hover:-translate-x-0.5 transition-transform duration-150" />
                      </div>
                      <span className="flex-1 text-gray-300 text-sm group-hover:text-white transition-colors">فنيو تنصيب كاميرات المراقبة</span>
                      <ChevronLeft className="w-3.5 h-3.5 text-gray-700 group-hover:text-amber-400 group-hover:-translate-x-0.5 transition-all duration-150 shrink-0" />
                    </Link>
                  </div>
                </div>

                {/* الحساب */}
                <div style={{ animation: 'luxuryFadeUp 350ms 130ms ease both' }}>
                  <p className="text-amber-400/40 text-[9px] font-bold tracking-[0.2em] uppercase mb-2.5 px-1">الحساب</p>
                  <div className="rounded-2xl overflow-hidden border border-amber-400/10 bg-[#111]/60 divide-y divide-amber-400/6">
                    {/* الإشعارات */}
                    <Link href="/notifications" onClick={() => setMobileOpen(false)}
                      className="flex items-center gap-3 px-4 py-3.5 group active:scale-[0.98] transition-all duration-120 hover:bg-amber-400/8">
                      <div className="w-8 h-8 rounded-xl bg-[#1c1c1c] flex items-center justify-center shrink-0 group-hover:bg-amber-400/15 transition-colors">
                        <Bell className="w-4 h-4 text-gray-400 group-hover:text-amber-400 group-hover:-translate-x-0.5 transition-all duration-150" />
                      </div>
                      <span className="flex-1 text-gray-300 text-sm group-hover:text-white transition-colors">الإشعارات</span>
                      {unreadCount > 0 && (
                        <span className="bg-amber-400 text-black text-[10px] font-bold rounded-full min-w-[1.2rem] h-5 flex items-center justify-center px-1.5 shadow-[0_0_8px_rgba(251,191,36,0.5)] animate-pulse">
                          {unreadCount}
                        </span>
                      )}
                      <ChevronLeft className="w-3.5 h-3.5 text-gray-700 group-hover:text-amber-400 group-hover:-translate-x-0.5 transition-all duration-150 shrink-0" />
                    </Link>
                    {/* المفضلة */}
                    <Link href="/wishlist" onClick={() => setMobileOpen(false)}
                      className="flex items-center gap-3 px-4 py-3.5 group active:scale-[0.98] transition-all duration-120 hover:bg-amber-400/8">
                      <div className="w-8 h-8 rounded-xl bg-[#1c1c1c] flex items-center justify-center shrink-0 group-hover:bg-amber-400/15 transition-colors">
                        <Heart className="w-4 h-4 text-gray-400 group-hover:text-amber-400 group-hover:-translate-x-0.5 transition-all duration-150" />
                      </div>
                      <span className="flex-1 text-gray-300 text-sm group-hover:text-white transition-colors">المفضلة</span>
                      <ChevronLeft className="w-3.5 h-3.5 text-gray-700 group-hover:text-amber-400 group-hover:-translate-x-0.5 transition-all duration-150 shrink-0" />
                    </Link>
                    {/* السلة */}
                    <Link href="/cart" onClick={() => setMobileOpen(false)}
                      className="flex items-center gap-3 px-4 py-3.5 group active:scale-[0.98] transition-all duration-120 hover:bg-amber-400/8">
                      <div className="w-8 h-8 rounded-xl bg-[#1c1c1c] flex items-center justify-center shrink-0 group-hover:bg-amber-400/15 transition-colors">
                        <ShoppingCart className="w-4 h-4 text-gray-400 group-hover:text-amber-400 group-hover:-translate-x-0.5 transition-all duration-150" />
                      </div>
                      <span className="flex-1 text-gray-300 text-sm group-hover:text-white transition-colors">السلة</span>
                      {cartCount > 0 && (
                        <span className="bg-amber-400 text-black text-[10px] font-bold rounded-full min-w-[1.2rem] h-5 flex items-center justify-center px-1.5 shadow-[0_0_8px_rgba(251,191,36,0.5)] animate-pulse">
                          {cartCount}
                        </span>
                      )}
                      <ChevronLeft className="w-3.5 h-3.5 text-gray-700 group-hover:text-amber-400 group-hover:-translate-x-0.5 transition-all duration-150 shrink-0" />
                    </Link>
                  </div>
                </div>

                {/* التواصل */}
                <div style={{ animation: 'luxuryFadeUp 350ms 210ms ease both' }}>
                  <p className="text-amber-400/40 text-[9px] font-bold tracking-[0.2em] uppercase mb-2.5 px-1">التواصل</p>
                  <div className="rounded-2xl overflow-hidden border border-amber-400/10 bg-[#111]/60 divide-y divide-amber-400/6">
                    {/* واتساب */}
                    <a href="https://wa.me/9647734563506" target="_blank" rel="noopener noreferrer"
                      className="flex items-center gap-3 px-4 py-3.5 group active:scale-[0.98] transition-all duration-120 hover:bg-amber-400/8">
                      <div className="w-8 h-8 rounded-xl bg-green-500/10 flex items-center justify-center shrink-0 group-hover:bg-green-500/20 transition-colors">
                        <MessageCircle className="w-4 h-4 text-green-400 group-hover:-translate-x-0.5 transition-transform duration-150" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-gray-300 text-sm group-hover:text-white transition-colors">واتساب</p>
                        <p className="text-gray-600 text-[11px]">07734563506</p>
                      </div>
                      <ChevronLeft className="w-3.5 h-3.5 text-gray-700 group-hover:text-amber-400 group-hover:-translate-x-0.5 transition-all shrink-0" />
                    </a>
                    {/* قناة واتساب */}
                    <a href="https://whatsapp.com/channel/0029Vb8jBCSI7Be9JU7zzv38" target="_blank" rel="noopener noreferrer"
                      className="flex items-center gap-3 px-4 py-3.5 group active:scale-[0.98] transition-all duration-120 hover:bg-amber-400/8">
                      <div className="w-8 h-8 rounded-xl bg-green-500/10 flex items-center justify-center shrink-0 group-hover:bg-green-500/20 transition-colors">
                        <MessageCircle className="w-4 h-4 text-green-500 group-hover:-translate-x-0.5 transition-transform duration-150" />
                      </div>
                      <span className="flex-1 text-gray-300 text-sm group-hover:text-white transition-colors">قناة واتساب</span>
                      <ChevronLeft className="w-3.5 h-3.5 text-gray-700 group-hover:text-amber-400 group-hover:-translate-x-0.5 transition-all shrink-0" />
                    </a>
                    {/* للاستفسار */}
                    <a href="tel:07758967361"
                      className="flex items-center gap-3 px-4 py-3.5 group active:scale-[0.98] transition-all duration-120 hover:bg-amber-400/8">
                      <div className="w-8 h-8 rounded-xl bg-amber-400/10 flex items-center justify-center shrink-0 group-hover:bg-amber-400/20 transition-colors">
                        <Phone className="w-4 h-4 text-amber-400 group-hover:-translate-x-0.5 transition-transform duration-150" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-gray-300 text-sm group-hover:text-white transition-colors">للاستفسار</p>
                        <p className="text-gray-600 text-[11px]">07758967361</p>
                      </div>
                      <ChevronLeft className="w-3.5 h-3.5 text-gray-700 group-hover:text-amber-400 group-hover:-translate-x-0.5 transition-all shrink-0" />
                    </a>
                    {/* إنستغرام */}
                    <a href="https://www.instagram.com/c.ax11?igsh=YzFnc2VqbHN4djUw" target="_blank" rel="noopener noreferrer"
                      className="flex items-center gap-3 px-4 py-3.5 group active:scale-[0.98] transition-all duration-120 hover:bg-amber-400/8">
                      <div className="w-8 h-8 rounded-xl bg-pink-500/10 flex items-center justify-center shrink-0 group-hover:bg-pink-500/20 transition-colors">
                        <span className="text-sm">📸</span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-gray-300 text-sm group-hover:text-white transition-colors">إنستغرام</p>
                        <p className="text-gray-600 text-[11px]">c.ax11</p>
                      </div>
                      <ChevronLeft className="w-3.5 h-3.5 text-gray-700 group-hover:text-amber-400 group-hover:-translate-x-0.5 transition-all shrink-0" />
                    </a>
                    {/* فيسبوك */}
                    <a href="https://www.facebook.com/share/1Dka7VZJXw/" target="_blank" rel="noopener noreferrer"
                      className="flex items-center gap-3 px-4 py-3.5 group active:scale-[0.98] transition-all duration-120 hover:bg-amber-400/8">
                      <div className="w-8 h-8 rounded-xl bg-blue-500/10 flex items-center justify-center shrink-0 group-hover:bg-blue-500/20 transition-colors">
                        <span className="text-sm">👥</span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-gray-300 text-sm group-hover:text-white transition-colors">فيسبوك</p>
                        <p className="text-gray-600 text-[11px]">مركز كراون</p>
                      </div>
                      <ChevronLeft className="w-3.5 h-3.5 text-gray-700 group-hover:text-amber-400 group-hover:-translate-x-0.5 transition-all shrink-0" />
                    </a>
                  </div>
                </div>

                {/* الإدارة */}
                {isAdmin && (
                  <div style={{ animation: 'luxuryFadeUp 350ms 290ms ease both' }}>
                    <div className="h-px bg-gradient-to-l from-transparent via-amber-400/10 to-transparent mb-4" />
                    <p className="text-amber-400/40 text-[9px] font-bold tracking-[0.2em] uppercase mb-2.5 px-1">الإدارة</p>
                    <div className="rounded-2xl overflow-hidden border border-blue-500/15 bg-blue-500/5">
                      <Link href="/admin" onClick={() => setMobileOpen(false)}
                        className="flex items-center gap-3 px-4 py-3.5 group active:scale-[0.98] transition-all duration-120 hover:bg-blue-500/10">
                        <div className="w-8 h-8 rounded-xl bg-blue-500/15 flex items-center justify-center shrink-0">
                          <User className="w-4 h-4 text-blue-400 group-hover:-translate-x-0.5 transition-transform duration-150" />
                        </div>
                        <span className="flex-1 text-blue-300 text-sm group-hover:text-blue-200 transition-colors">لوحة التحكم</span>
                        <ChevronLeft className="w-3.5 h-3.5 text-blue-700 group-hover:text-blue-400 group-hover:-translate-x-0.5 transition-all shrink-0" />
                      </Link>
                    </div>
                  </div>
                )}

              </div>{/* end scrollable */}
            </div>{/* end relative content */}

            {/* Bottom gold line */}
            <div className="absolute bottom-0 inset-x-0 h-px bg-gradient-to-l from-transparent via-amber-400/40 to-transparent" />
          </div>{/* end drawer panel */}
        </>
      )}

    </>
  );
}