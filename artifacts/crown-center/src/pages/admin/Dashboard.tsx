import { Link } from "wouter";
import { Package, Users, ShoppingCart, AlertCircle, Image, LayoutGrid, Ticket, BarChart2, Bell, Settings, Activity, Smartphone, Trash2, Shield } from "lucide-react";
import { useGetDashboardStats } from "@workspace/api-client-react";
import { formatNumber } from "@/lib/currency";

export default function AdminDashboard() {
  const { data: stats, isLoading } = useGetDashboardStats();

  const navItems = [
    { href: "/admin/statistics", label: "الإحصائيات", icon: BarChart2, color: "text-amber-400", bg: "bg-amber-400/10", border: "border-amber-400/20", desc: "تقارير الطلبات والإيرادات" },
    { href: "/admin/orders", label: "إدارة الطلبات", icon: ShoppingCart, color: "text-blue-400", bg: "bg-blue-400/10", border: "border-blue-400/20", desc: "متابعة وتحديث الطلبات" },
    { href: "/admin/products", label: "المنتجات", icon: Package, color: "text-purple-400", bg: "bg-purple-400/10", border: "border-purple-400/20", desc: "إضافة وتعديل المنتجات" },
    { href: "/admin/categories", label: "الأقسام", icon: LayoutGrid, color: "text-cyan-400", bg: "bg-cyan-400/10", border: "border-cyan-400/20", desc: "إدارة أقسام المتجر" },
    { href: "/admin/banners", label: "البنرات", icon: Image, color: "text-pink-400", bg: "bg-pink-400/10", border: "border-pink-400/20", desc: "إدارة بنرات الصفحة الرئيسية" },
    { href: "/admin/users", label: "المستخدمين", icon: Users, color: "text-green-400", bg: "bg-green-400/10", border: "border-green-400/20", desc: "عرض بيانات الزبائن" },
    { href: "/admin/notifications", label: "الإشعارات", icon: Bell, color: "text-orange-400", bg: "bg-orange-400/10", border: "border-orange-400/20", desc: "إرسال إشعارات للزبائن" },
    { href: "/admin/coupons", label: "الكوبونات", icon: Ticket, color: "text-rose-400", bg: "bg-rose-400/10", border: "border-rose-400/20", desc: "إدارة رموز الخصم" },
    { href: "/admin/settings", label: "الإعدادات", icon: Settings, color: "text-gray-300", bg: "bg-gray-400/10", border: "border-gray-400/20", desc: "موقع المتجر وإعدادات التواصل" },
    { href: "/admin/activity", label: "سجل النشاط", icon: Activity, color: "text-yellow-400", bg: "bg-yellow-400/10", border: "border-yellow-400/20", desc: "مراقبة جميع عمليات الأدمن" },
    { href: "/admin/phone-import", label: "استيراد أسعار الهواتف", icon: Smartphone, color: "text-blue-400", bg: "bg-blue-400/10", border: "border-blue-400/20", desc: "رفع PDF يومي وإضافة الهواتف تلقائياً بالذكاء الاصطناعي" },
    { href: "/admin/trash", label: "سلة المحذوفات", icon: Trash2, color: "text-red-400", bg: "bg-red-400/10", border: "border-red-400/20", desc: "استرداد المنتجات المحذوفة خلال 7 أيام" },
    { href: "/admin/technicians", label: "الفنيون المعتمدون", icon: Shield, color: "text-amber-400", bg: "bg-amber-400/10", border: "border-amber-400/20", desc: "إدارة فنيي تنصيب الكاميرات والخدمات" },
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl md:text-3xl font-bold text-white">لوحة التحكم</h1>
        <p className="text-gray-500 text-sm mt-1">مركز كراون للإلكترونيات</p>
      </div>

      {/* Pending Orders Alert */}
      {!isLoading && stats && stats.pendingOrders > 0 && (
        <div className="luxury-card rounded-2xl p-4 mb-6 border-yellow-400/30 bg-yellow-400/5 flex items-center gap-3">
          <AlertCircle className="w-5 h-5 text-yellow-400 shrink-0" />
          <p className="text-yellow-400 text-sm font-semibold">
            يوجد {formatNumber(stats.pendingOrders)} طلب في انتظار المراجعة
          </p>
          <Link href="/admin/orders" className="text-yellow-400 text-sm underline hover:no-underline mr-auto">
            مراجعة الطلبات
          </Link>
        </div>
      )}

      {/* Nav Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {navItems.map((item) => {
          const isOrders = item.href === "/admin/orders";
          const pendingCount = isOrders && stats?.pendingOrders ? stats.pendingOrders : 0;
          return (
            <Link key={item.href} href={item.href}>
              <div className={`relative luxury-card rounded-2xl p-5 cursor-pointer hover:border-opacity-50 transition-all hover:scale-[1.02] border ${item.border} h-full`}>
                {pendingCount > 0 && (
                  <span className="absolute top-3 left-3 min-w-[22px] h-[22px] px-1.5 bg-red-500 text-white text-xs font-black rounded-full flex items-center justify-center shadow-lg shadow-red-500/30 animate-pulse">
                    {pendingCount}
                  </span>
                )}
                <div className={`w-10 h-10 rounded-xl ${item.bg} flex items-center justify-center mb-3`}>
                  <item.icon className={`w-5 h-5 ${item.color}`} />
                </div>
                <p className="text-white font-bold text-sm mb-1">{item.label}</p>
                <p className="text-gray-600 text-xs leading-relaxed">{item.desc}</p>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
