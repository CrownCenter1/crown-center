import { useState } from "react";
import { Link } from "wouter";
import { formatPrice, formatNumber } from "@/lib/currency";
import { TrendingUp, Package, Users, ShoppingCart, CalendarDays, ChevronDown, ArrowRight } from "lucide-react";
import { useGetDashboardStats, useGetTopProducts } from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell, Legend,
} from "recharts";

const STATUS_MAP: Record<string, { label: string; color: string }> = {
  pending:   { label: "انتظار",   color: "#f59e0b" },
  confirmed: { label: "مؤكد",     color: "#3b82f6" },
  shipped:   { label: "شُحن",     color: "#8b5cf6" },
  delivered: { label: "وُصّل",    color: "#10b981" },
  cancelled: { label: "ملغي",     color: "#ef4444" },
};

type MonthStat = { monthKey?: string; month: string; orderCount?: number; revenue: number; };

const CustomTooltipRevenue = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-[#111] border border-gray-700 rounded-xl p-3 text-sm shadow-xl">
      <p className="text-gray-400 mb-1">{label}</p>
      {payload.map((p: any) => (
        <p key={p.name} style={{ color: p.color }} className="font-bold">
          {p.name === "revenue" ? formatPrice(p.value) : `${p.value} طلب`}
        </p>
      ))}
    </div>
  );
};

export default function AdminStatistics() {
  const { data: stats, isLoading } = useGetDashboardStats();
  const { data: topProducts, isLoading: loadingProducts } = useGetTopProducts();

  const months: MonthStat[] = (stats?.revenueByMonth as MonthStat[] | undefined) ?? [];
  const [selectedMonthKey, setSelectedMonthKey] = useState<string | null>(null);

  const selectedMonth: MonthStat | null =
    selectedMonthKey
      ? (months.find((m) => m.monthKey === selectedMonthKey) ?? null)
      : months[months.length - 1] ?? null;

  const statusData = ((stats?.ordersByStatus as { status: string; count: number }[] | undefined) ?? [])
    .filter(s => s.count > 0)
    .map(s => ({ name: STATUS_MAP[s.status]?.label ?? s.status, value: s.count, color: STATUS_MAP[s.status]?.color ?? "#888" }));

  const chartData = months.map(m => ({ month: m.month, revenue: m.revenue, orders: m.orderCount ?? 0 }));

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <Link href="/admin">
          <button className="text-gray-500 hover:text-amber-400 transition-colors">
            <ArrowRight className="w-5 h-5" />
          </button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-white">الإحصائيات</h1>
          <p className="text-gray-500 text-sm mt-0.5">تحليل شامل لأداء المتجر</p>
        </div>
      </div>

      {/* Overall Stats Cards */}
      {isLoading ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-2xl" />)}
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          {[
            { label: "إجمالي الطلبيات", value: formatNumber(stats?.totalOrders ?? 0), icon: ShoppingCart, color: "text-amber-400", bg: "bg-amber-400/10" },
            { label: "إجمالي الإيرادات", value: formatPrice(stats?.totalRevenue ?? 0), icon: TrendingUp, color: "text-green-400", bg: "bg-green-400/10" },
            { label: "المستخدمين", value: formatNumber(stats?.totalUsers ?? 0), icon: Users, color: "text-blue-400", bg: "bg-blue-400/10" },
            { label: "المنتجات", value: formatNumber(stats?.totalProducts ?? 0), icon: Package, color: "text-purple-400", bg: "bg-purple-400/10" },
          ].map((stat, i) => (
            <div key={i} className="luxury-card rounded-2xl p-5">
              <div className={`w-10 h-10 rounded-xl ${stat.bg} flex items-center justify-center mb-3`}>
                <stat.icon className={`w-5 h-5 ${stat.color}`} />
              </div>
              <p className="text-gray-500 text-xs mb-1">{stat.label}</p>
              <p className={`text-2xl font-black ${stat.color}`}>{stat.value}</p>
            </div>
          ))}
        </div>
      )}

      {/* Revenue Area Chart */}
      <div className="luxury-card rounded-2xl p-5 mb-6">
        <h3 className="text-white font-bold mb-4 flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-amber-400" />
          الإيرادات الشهرية (آخر 12 شهر)
        </h3>
        {isLoading ? (
          <Skeleton className="h-52 rounded-xl" />
        ) : chartData.length === 0 ? (
          <p className="text-gray-500 text-center py-10 text-sm">لا توجد بيانات بعد</p>
        ) : (
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={chartData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
              <defs>
                <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#c9a227" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#c9a227" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1f1f1f" />
              <XAxis dataKey="month" tick={{ fill: "#6b7280", fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: "#6b7280", fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={(v) => v >= 1000 ? `${(v/1000).toFixed(0)}k` : v} />
              <Tooltip content={<CustomTooltipRevenue />} />
              <Area type="monotone" dataKey="revenue" name="revenue" stroke="#c9a227" strokeWidth={2} fill="url(#colorRevenue)" dot={{ fill: "#c9a227", r: 3 }} />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Orders Bar Chart */}
      <div className="luxury-card rounded-2xl p-5 mb-6">
        <h3 className="text-white font-bold mb-4 flex items-center gap-2">
          <ShoppingCart className="w-4 h-4 text-blue-400" />
          الطلبيات الشهرية (آخر 12 شهر)
        </h3>
        {isLoading ? (
          <Skeleton className="h-52 rounded-xl" />
        ) : chartData.length === 0 ? (
          <p className="text-gray-500 text-center py-10 text-sm">لا توجد بيانات بعد</p>
        ) : (
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={chartData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1f1f1f" vertical={false} />
              <XAxis dataKey="month" tick={{ fill: "#6b7280", fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: "#6b7280", fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
              <Tooltip content={<CustomTooltipRevenue />} />
              <Bar dataKey="orders" name="orders" fill="#3b82f6" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Status Pie + Monthly Detail */}
      <div className="grid md:grid-cols-2 gap-6 mb-6">
        {/* Pie Chart - Orders by Status */}
        <div className="luxury-card rounded-2xl p-5">
          <h3 className="text-white font-bold mb-4">الطلبات حسب الحالة</h3>
          {isLoading ? (
            <Skeleton className="h-52 rounded-xl" />
          ) : statusData.length === 0 ? (
            <p className="text-gray-500 text-center py-10 text-sm">لا توجد طلبات بعد</p>
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie data={statusData} cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={3} dataKey="value">
                  {statusData.map((entry, i) => (
                    <Cell key={i} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip formatter={(value, name) => [`${value} طلب`, name]} contentStyle={{ background: "#111", border: "1px solid #333", borderRadius: 12 }} labelStyle={{ color: "#fff" }} itemStyle={{ color: "#ccc" }} />
                <Legend iconType="circle" iconSize={8} formatter={(v) => <span style={{ color: "#9ca3af", fontSize: 12 }}>{v}</span>} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Monthly Detail Selector */}
        <div className="luxury-card rounded-2xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div className="flex items-center gap-2">
              <CalendarDays className="w-5 h-5 text-amber-400" />
              <h3 className="text-white font-bold">تفاصيل الشهر</h3>
            </div>
            {!isLoading && months.length > 0 && (
              <div className="relative">
                <select
                  value={selectedMonthKey ?? selectedMonth?.monthKey ?? ""}
                  onChange={(e) => setSelectedMonthKey(e.target.value || null)}
                  className="appearance-none bg-[#111] border border-gray-700 text-white text-sm rounded-xl px-4 py-2 pr-8 focus:outline-none focus:border-amber-400 cursor-pointer"
                >
                  {months.map((m) => (
                    <option key={m.monthKey ?? m.month} value={m.monthKey ?? m.month}>{m.month}</option>
                  ))}
                </select>
                <ChevronDown className="absolute left-2 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
              </div>
            )}
          </div>
          {isLoading ? (
            <div className="grid grid-cols-2 gap-4"><Skeleton className="h-24 rounded-xl" /><Skeleton className="h-24 rounded-xl" /></div>
          ) : selectedMonth ? (
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-amber-400/5 border border-amber-400/20 rounded-xl p-4 text-center">
                <ShoppingCart className="w-6 h-6 text-amber-400 mx-auto mb-2" />
                <p className="text-gray-400 text-xs mb-1">عدد الطلبيات</p>
                <p className="text-amber-400 font-black text-3xl">{formatNumber(selectedMonth.orderCount ?? 0)}</p>
                <p className="text-gray-500 text-xs mt-1">{selectedMonth.month}</p>
              </div>
              <div className="bg-green-400/5 border border-green-400/20 rounded-xl p-4 text-center">
                <TrendingUp className="w-6 h-6 text-green-400 mx-auto mb-2" />
                <p className="text-gray-400 text-xs mb-1">الإيراد</p>
                <p className="text-green-400 font-black text-2xl leading-tight">{formatPrice(selectedMonth.revenue)}</p>
                <p className="text-gray-500 text-xs mt-1">{selectedMonth.month}</p>
              </div>
            </div>
          ) : (
            <p className="text-gray-500 text-center py-6 text-sm">لا توجد بيانات</p>
          )}
        </div>
      </div>

      {/* Recent Orders + Top Products */}
      <div className="grid md:grid-cols-2 gap-6">
        <div className="luxury-card rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-white font-bold">آخر الطلبات</h3>
            <Link href="/admin/orders" className="text-amber-400 text-sm hover:text-amber-300">عرض الكل</Link>
          </div>
          {isLoading ? (
            <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-12" />)}</div>
          ) : stats?.recentOrders?.length === 0 ? (
            <p className="text-gray-500 text-center py-8 text-sm">لا توجد طلبات بعد</p>
          ) : (
            <div className="space-y-3">
              {stats?.recentOrders?.map((order) => (
                <Link key={order.id} href={`/orders/${order.id}`}>
                  <div className="flex items-center justify-between p-3 bg-[#111] rounded-xl hover:bg-[#151515] transition-colors">
                    <div>
                      <p className="text-white text-sm font-bold">#{order.id}</p>
                      <p className="text-gray-500 text-xs">{order.paymentMethod === "cash_on_delivery" ? "دفع عند الاستلام" : "دفع إلكتروني"}</p>
                    </div>
                    <div className="text-left">
                      <p className="text-amber-400 text-sm font-bold">{formatPrice(order.total)}</p>
                      <p className="text-xs px-2 py-0.5 rounded-full inline-block" style={{ background: `${STATUS_MAP[order.status]?.color}20`, color: STATUS_MAP[order.status]?.color }}>
                        {STATUS_MAP[order.status]?.label ?? order.status}
                      </p>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="luxury-card rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-white font-bold">أعلى المنتجات تقييماً</h3>
            <Link href="/admin/products" className="text-amber-400 text-sm hover:text-amber-300">إدارة</Link>
          </div>
          {loadingProducts ? (
            <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-12" />)}</div>
          ) : (
            <div className="space-y-3">
              {topProducts?.map((p, i) => (
                <div key={p.id} className="flex items-center gap-3">
                  <span className="text-amber-400 font-black text-sm w-5">{i + 1}</span>
                  <img src={p.imageUrl} alt={p.nameAr} className="w-10 h-10 object-cover rounded-lg shrink-0"
                    onError={(e) => { (e.target as HTMLImageElement).src = "https://placehold.co/40x40/1a1a1a/c9a227?text=p"; }} />
                  <div className="flex-1 min-w-0">
                    <p className="text-white text-sm font-semibold truncate">{p.nameAr}</p>
                    <p className="text-gray-500 text-xs">{p.reviewCount} تقييم</p>
                  </div>
                  <p className="text-amber-400 font-bold text-sm shrink-0">{formatPrice(p.price)}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
