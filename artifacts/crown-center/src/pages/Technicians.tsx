import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useScrollRestoration } from "@/hooks/useScrollRestoration";
import { apiFetch } from "@/lib/api";
import { Link } from "wouter";
import {
  Shield, Phone, MessageCircle, MapPin, Star, Search,
  SlidersHorizontal, X, UserPlus, ChevronDown, Users,
  Award, CheckCircle, ChevronRight
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import ApplyTechnicianModal from "@/components/ApplyTechnicianModal";

const GOVERNORATES = ["بغداد","البصرة","نينوى","أربيل","النجف","كربلاء","ذي قار","ديالى","الأنبار","واسط","صلاح الدين","القادسية","بابل","ميسان","المثنى","كركوك","السليمانية","دهوك"];
const SERVICE_TYPES = [
  { value: "cameras",     label: "كاميرات المراقبة" },
  { value: "networks",    label: "الشبكات والإنترنت" },
  { value: "satellite",   label: "الستلايت" },
  { value: "phones",      label: "صيانة الهواتف" },
  { value: "electricity", label: "الكهرباء" },
];

interface Technician {
  id: number; fullName: string; phone: string; whatsapp: string;
  governorate: string; district: string; bio: string; serviceAreas: string;
  profileImageUrl?: string; serviceType: string; rating: number; reviewCount: number;
}

/* ── Animated counter ── */
function AnimatedNumber({ target, suffix = "" }: { target: number; suffix?: string }) {
  const [val, setVal] = useState(0);
  const ref = useRef(false);
  useEffect(() => {
    if (ref.current) return;
    ref.current = true;
    const dur = 1200;
    const start = Date.now();
    const tick = () => {
      const p = Math.min((Date.now() - start) / dur, 1);
      setVal(Math.floor(p * p * target));
      if (p < 1) requestAnimationFrame(tick);
      else setVal(target);
    };
    requestAnimationFrame(tick);
  }, [target]);
  return <span>{val}{suffix}</span>;
}

/* ── Star rating ── */
function StarRating({ rating, size = "sm" }: { rating: number; size?: "sm" | "xs" }) {
  const s = size === "xs" ? "w-3 h-3" : "w-3.5 h-3.5";
  return (
    <div className="flex items-center gap-0.5">
      {Array.from({ length: 5 }).map((_, i) => (
        <Star key={i} className={`${s} ${i < Math.round(rating) ? "text-amber-400 fill-amber-400" : "text-gray-700"}`} />
      ))}
    </div>
  );
}

/* ── Skeleton card ── */
function SkeletonCard() {
  return (
    <div className="rounded-2xl border border-white/5 bg-[#171717] p-5 animate-pulse">
      <div className="flex items-start gap-4 mb-4">
        <div className="w-16 h-16 rounded-full bg-gray-800 shrink-0" />
        <div className="flex-1 space-y-2">
          <div className="h-4 bg-gray-800 rounded-lg w-3/4" />
          <div className="h-3 bg-gray-800 rounded-lg w-1/2" />
          <div className="h-3 bg-gray-800 rounded-lg w-2/3" />
        </div>
      </div>
      <div className="h-3 bg-gray-800 rounded-lg mb-2" />
      <div className="h-3 bg-gray-800 rounded-lg w-4/5 mb-4" />
      <div className="flex gap-2">
        <div className="flex-1 h-9 bg-gray-800 rounded-xl" />
        <div className="flex-1 h-9 bg-gray-800 rounded-xl" />
      </div>
    </div>
  );
}

/* ── Technician card ── */
function TechnicianCard({ tech, index }: { tech: Technician; index: number }) {
  const [pressed, setPressed] = useState(false);
  const serviceLabel = SERVICE_TYPES.find(s => s.value === tech.serviceType)?.label ?? tech.serviceType;
  const initials = tech.fullName.trim().split(" ").map(w => w[0]).slice(0, 2).join("");

  return (
    <div
      className="group relative rounded-2xl border border-white/6 bg-[#171717] overflow-hidden cursor-pointer
                 hover:-translate-y-1 hover:scale-[1.01] hover:border-amber-400/25 hover:shadow-xl hover:shadow-amber-400/8
                 active:scale-[0.98] transition-all duration-300"
      style={{ animation: `luxuryFadeUp 400ms ${index * 80}ms ease both` }}
      onPointerDown={() => setPressed(true)}
      onPointerUp={() => setPressed(false)}
      onPointerLeave={() => setPressed(false)}
    >
      {/* Gold top line on hover */}
      <div className="absolute top-0 inset-x-0 h-px bg-gradient-to-l from-transparent via-amber-400/0 to-transparent
                      group-hover:via-amber-400/60 transition-all duration-300" />

      <div className="p-5">
        {/* Header row */}
        <div className="flex items-start gap-3.5 mb-4">
          {/* Avatar */}
          <div className="relative shrink-0">
            <div className="w-16 h-16 rounded-full overflow-hidden border-2 border-amber-400/20 group-hover:border-amber-400/50 transition-colors duration-300 bg-[#1f1f00]">
              {tech.profileImageUrl
                ? <img src={tech.profileImageUrl} alt={tech.fullName} className="w-full h-full object-cover" />
                : <div className="w-full h-full flex items-center justify-center text-xl font-bold text-amber-400">
                    {initials}
                  </div>}
            </div>
            {/* Verified badge */}
            <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-amber-400 flex items-center justify-center shadow-lg shadow-amber-400/30">
              <CheckCircle className="w-3 h-3 text-black fill-black" />
            </div>
          </div>

          {/* Name / badge / location */}
          <div className="flex-1 min-w-0">
            <h3 className="text-white font-bold text-base truncate group-hover:text-amber-50 transition-colors">{tech.fullName}</h3>
            <div className="flex items-center gap-1 mt-0.5">
              <Shield className="w-3 h-3 text-amber-400 shrink-0" />
              <span className="text-amber-400 text-[11px] font-semibold">معتمد من مركز كراون</span>
            </div>
            <div className="flex items-center gap-1 mt-1">
              <MapPin className="w-3 h-3 text-gray-600 shrink-0" />
              <span className="text-gray-500 text-xs truncate">{tech.governorate}{tech.district ? ` — ${tech.district}` : ""}</span>
            </div>
          </div>

          {/* Service badge */}
          <span className="shrink-0 text-[10px] px-2 py-1 rounded-full bg-amber-400/8 text-amber-400/80 border border-amber-400/15 whitespace-nowrap">
            {serviceLabel}
          </span>
        </div>

        {/* Bio */}
        {tech.bio && (
          <p className="text-gray-500 text-xs leading-relaxed mb-3 line-clamp-2">{tech.bio}</p>
        )}

        {/* Rating + service areas */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <StarRating rating={tech.rating} />
            <span className="text-gray-500 text-xs">{tech.reviewCount} تقييم</span>
          </div>
          {tech.serviceAreas && (
            <span className="text-gray-600 text-[11px] truncate max-w-[120px]">📍 {tech.serviceAreas}</span>
          )}
        </div>

        {/* Action buttons */}
        <div className="flex gap-2" onClick={e => e.stopPropagation()}>
          <a
            href={`https://wa.me/${tech.whatsapp}`}
            target="_blank" rel="noopener noreferrer"
            className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl
                       bg-green-500/10 border border-green-500/20 text-green-400 text-xs font-semibold
                       hover:bg-green-500/20 hover:border-green-500/40 active:scale-95 transition-all duration-150"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            تواصل
          </a>
          <Link href={`/technicians/${tech.id}`}
            className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl
                       bg-amber-400/8 border border-amber-400/15 text-amber-400 text-xs font-semibold
                       hover:bg-amber-400/18 hover:border-amber-400/35 active:scale-95 transition-all duration-150"
          >
            <ChevronRight className="w-3.5 h-3.5" />
            الملف الشخصي
          </Link>
        </div>
      </div>
    </div>
  );
}

/* ── Stat card ── */
function StatCard({ icon, value, label, delay }: { icon: React.ReactNode; value: React.ReactNode; label: string; delay: number }) {
  return (
    <div
      className="flex flex-col items-center gap-2 rounded-2xl border border-white/6 bg-[#171717] p-4
                 hover:border-amber-400/20 hover:-translate-y-0.5 transition-all duration-300"
      style={{ animation: `luxuryFadeUp 400ms ${delay}ms ease both` }}
    >
      <div className="w-10 h-10 rounded-xl bg-amber-400/10 border border-amber-400/15 flex items-center justify-center text-amber-400">
        {icon}
      </div>
      <p className="text-white font-bold text-xl leading-none">{value}</p>
      <p className="text-gray-500 text-[11px] text-center leading-snug">{label}</p>
    </div>
  );
}

/* ════════════════════════════════════════════════════ */
export default function Technicians() {
  const [search, setSearch]         = useState("");
  const [governorate, setGovernorate] = useState("");
  const [serviceType, setServiceType] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [showApply, setShowApply]   = useState(false);
  const { toast } = useToast();

  const { data, isLoading } = useQuery<Technician[]>({
    queryKey: ["technicians", governorate, serviceType, search],
    queryFn:  async () => {
      const params = new URLSearchParams();
      if (governorate) params.set("governorate", governorate);
      if (serviceType) params.set("serviceType", serviceType);
      if (search)      params.set("search", search);
      const res = await apiFetch(`/api/technicians?${params}`);
      return res.json();
    },
  });

  useScrollRestoration(!isLoading);

  const technicians: Technician[] = Array.isArray(data) ? data : [];

  const totalCount    = data?.length ?? 0;
  const activeFilters = (governorate ? 1 : 0) + (serviceType ? 1 : 0) + (search ? 1 : 0);

  return (
    <div className="min-h-screen bg-[#0D0D0D]" dir="rtl">
      <div className="max-w-5xl mx-auto px-4 pt-4 pb-24">

        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-xs text-gray-600 mb-5"
             style={{ animation: 'luxuryFadeUp 300ms ease both' }}>
          <Link href="/" className="hover:text-amber-400 transition-colors">الرئيسية</Link>
          <ChevronRight className="w-3 h-3" />
          <span className="text-gray-500">فنيو التنصيب</span>
        </div>

        {/* ── Hero Card ── */}
        <div
          className="relative overflow-hidden rounded-3xl border border-amber-400/15 mb-7
                     bg-gradient-to-br from-[#1a1400] via-[#100e00] to-[#0D0D0D]
                     shadow-2xl shadow-amber-400/5"
          style={{ animation: 'luxuryFadeUp 350ms 50ms ease both' }}
        >
          {/* Background glow */}
          <div className="absolute -top-20 -right-20 w-64 h-64 rounded-full bg-amber-400/6 blur-3xl pointer-events-none" />
          <div className="absolute -bottom-10 -left-10 w-48 h-48 rounded-full bg-amber-600/4 blur-2xl pointer-events-none" />

          <div className="relative p-6 md:p-8">
            {/* Icon */}
            <div className="flex justify-center mb-5">
              <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-amber-400/25 to-amber-600/10
                              border border-amber-400/30 flex items-center justify-center
                              shadow-xl shadow-amber-400/15">
                <Shield className="w-10 h-10 text-amber-400" />
              </div>
            </div>

            {/* Text */}
            <div className="text-center mb-6">
              <h1 className="text-white font-black text-2xl md:text-3xl leading-tight mb-2">
                فنيو تنصيب كاميرات المراقبة
              </h1>
              <div className="inline-flex items-center gap-1.5 bg-amber-400/10 border border-amber-400/20
                              rounded-full px-3 py-1 mb-3">
                <Award className="w-3.5 h-3.5 text-amber-400" />
                <span className="text-amber-400 text-xs font-bold">معتمدون من مركز كراون</span>
              </div>
              <p className="text-gray-400 text-sm leading-relaxed max-w-sm mx-auto">
                اعثر على فني معتمد قريب منك وتواصل معه مباشرةً خلال دقائق
              </p>
            </div>

            {/* CTA button */}
            <div className="flex justify-center">
              <button
                onClick={() => setShowApply(true)}
                className="flex items-center gap-2 px-7 py-3.5 rounded-2xl font-bold text-sm
                           bg-gradient-to-l from-amber-500 to-amber-400 text-black
                           hover:from-amber-400 hover:to-yellow-300 active:scale-95
                           shadow-lg shadow-amber-400/25 transition-all duration-200"
              >
                <UserPlus className="w-4 h-4" />
                انضم كفني معتمد
              </button>
            </div>
          </div>
        </div>

        {/* ── Stats ── */}
        <div
          className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-7"
          style={{ animation: 'luxuryFadeUp 400ms 120ms ease both' }}
        >
          <StatCard delay={100} icon={<Users className="w-5 h-5" />}
            value={isLoading ? "—" : <AnimatedNumber target={totalCount} suffix="+" />}
            label="فني معتمد" />
          <StatCard delay={150} icon={<Award className="w-5 h-5" />}
            value="100%" label="معتمدون من مركز كراون" />
          <StatCard delay={200} icon={<MapPin className="w-5 h-5" />}
            value={<AnimatedNumber target={18} />}
            label="محافظة ومنطقة" />
          <StatCard delay={250} icon={<Star className="w-5 h-5" />}
            value="4.8" label="متوسط تقييم الفنيين" />
        </div>

        {/* ── Search & Filter bar ── */}
        <div
          className="mb-5"
          style={{ animation: 'luxuryFadeUp 400ms 200ms ease both' }}
        >
          <div className="flex gap-2">
            {/* Search input */}
            <div className="relative flex-1">
              <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500 pointer-events-none" />
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="ابحث باسم الفني أو المنطقة..."
                className="w-full bg-[#171717] border border-white/8 text-white text-sm rounded-2xl
                           pr-10 pl-4 py-3 placeholder-gray-600
                           focus:outline-none focus:border-amber-400/40 focus:shadow-[0_0_0_3px_rgba(212,175,55,0.08)]
                           transition-all duration-200"
              />
              {search && (
                <button onClick={() => setSearch("")}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-600 hover:text-gray-400">
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Governorate select */}
            <div className="relative hidden md:block w-44">
              <select
                value={governorate}
                onChange={e => setGovernorate(e.target.value)}
                className="w-full appearance-none bg-[#171717] border border-white/8 text-sm text-white rounded-2xl
                           px-4 py-3 focus:outline-none focus:border-amber-400/40 transition-all duration-200 cursor-pointer"
              >
                <option value="">كل المحافظات</option>
                {GOVERNORATES.map(g => <option key={g} value={g}>{g}</option>)}
              </select>
              <ChevronDown className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500 pointer-events-none" />
            </div>

            {/* Filter toggle */}
            <button
              onClick={() => setFiltersOpen(o => !o)}
              className={`flex items-center gap-1.5 px-4 py-3 rounded-2xl text-sm font-semibold border transition-all duration-200
                ${filtersOpen || activeFilters > 0
                  ? "bg-amber-400/15 border-amber-400/40 text-amber-400"
                  : "bg-[#171717] border-white/8 text-gray-400 hover:border-amber-400/20 hover:text-amber-400"}`}
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span className="hidden sm:inline">فلتر</span>
              {activeFilters > 0 && (
                <span className="w-4 h-4 rounded-full bg-amber-400 text-black text-[10px] font-bold flex items-center justify-center">
                  {activeFilters}
                </span>
              )}
            </button>
          </div>

          {/* Expanded filters panel */}
          {filtersOpen && (
            <div
              className="mt-3 rounded-2xl border border-white/8 bg-[#171717] p-4 grid grid-cols-1 md:grid-cols-2 gap-4"
              style={{ animation: 'luxuryFadeUp 250ms ease both' }}
            >
              {/* Mobile: Governorate */}
              <div className="md:hidden">
                <label className="text-gray-500 text-xs mb-1.5 block">المحافظة</label>
                <div className="relative">
                  <select value={governorate} onChange={e => setGovernorate(e.target.value)}
                    className="w-full appearance-none bg-[#111] border border-white/8 text-white text-sm rounded-xl px-4 py-2.5
                               focus:outline-none focus:border-amber-400/40 transition-all cursor-pointer">
                    <option value="">جميع المحافظات</option>
                    {GOVERNORATES.map(g => <option key={g} value={g}>{g}</option>)}
                  </select>
                  <ChevronDown className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500 pointer-events-none" />
                </div>
              </div>

              {/* Service type */}
              <div className="md:col-span-1">
                <label className="text-gray-500 text-xs mb-1.5 block">نوع الخدمة</label>
                <div className="relative">
                  <select value={serviceType} onChange={e => setServiceType(e.target.value)}
                    className="w-full appearance-none bg-[#111] border border-white/8 text-white text-sm rounded-xl px-4 py-2.5
                               focus:outline-none focus:border-amber-400/40 transition-all cursor-pointer">
                    <option value="">جميع الخدمات</option>
                    {SERVICE_TYPES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
                  </select>
                  <ChevronDown className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500 pointer-events-none" />
                </div>
              </div>

              {/* Clear filters */}
              {(governorate || serviceType || search) && (
                <div className="md:col-span-2 flex justify-end">
                  <button
                    onClick={() => { setGovernorate(""); setServiceType(""); setSearch(""); }}
                    className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-amber-400 transition-colors"
                  >
                    <X className="w-3 h-3" /> مسح الفلاتر
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Results count */}
        {!isLoading && data && (
          <p className="text-gray-600 text-xs mb-4 px-1"
             style={{ animation: 'luxuryFadeUp 300ms 250ms ease both' }}>
            {technicians.length === 0
              ? "لا توجد نتائج"
              : `${technicians.length} فني${technicians.length !== 1 ? "" : ""} متاح`}
          </p>
        )}

        {/* ── Cards grid ── */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => <SkeletonCard key={i} />)}
          </div>
        ) : technicians.length === 0 ? (
          <div
            className="flex flex-col items-center py-24 text-center"
            style={{ animation: 'luxuryFadeUp 400ms ease both' }}
          >
            <div className="w-16 h-16 rounded-3xl bg-[#171717] border border-white/6 flex items-center justify-center mb-4">
              <Shield className="w-8 h-8 text-gray-700" />
            </div>
            <p className="text-gray-500 text-base font-semibold mb-1">لا يوجد فنيون في هذه المنطقة</p>
            <p className="text-gray-700 text-sm mb-5">جرّب تغيير الفلاتر أو ابحث في منطقة أخرى</p>
            <button
              onClick={() => setShowApply(true)}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-400/10 border border-amber-400/20
                         text-amber-400 text-sm font-semibold hover:bg-amber-400/20 transition-all active:scale-95"
            >
              <UserPlus className="w-4 h-4" />
              هل أنت فني؟ انضم الآن
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {technicians.map((tech, i) => (
              <TechnicianCard key={tech.id} tech={tech} index={i} />
            ))}
          </div>
        )}
      </div>

      {/* Modals */}
      {showApply && <ApplyTechnicianModal onClose={() => setShowApply(false)} />}
    </div>
  );
}
