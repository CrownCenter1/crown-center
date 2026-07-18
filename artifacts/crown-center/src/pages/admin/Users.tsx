import { useState, useMemo } from "react";
import { apiFetch } from "@/lib/api";
import { useListUsers, getListUsersQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import {
  User, Crown, Ban, ShieldCheck, Search, X,
  Activity, ShoppingCart, TrendingUp, Calendar, ArrowRight, ArrowUpDown,
} from "lucide-react";
import { formatPrice } from "@/lib/currency";

type UserRow = {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  address: string | null;
  role: string;
  isBanned: boolean;
  createdAt: string;
};

type OrderActivity = {
  id: number;
  total: number;
  status: string;
  paymentMethod: string;
  address: string;
  phone: string;
  createdAt: string;
  itemCount: number;
};

const STATUS_MAP: Record<string, { label: string; color: string }> = {
  pending:   { label: "في الانتظار", color: "text-yellow-400 bg-yellow-400/10 border-yellow-400/30" },
  confirmed: { label: "مؤكد",        color: "text-blue-400   bg-blue-400/10   border-blue-400/30"   },
  shipped:   { label: "تم الشحن",    color: "text-purple-400 bg-purple-400/10 border-purple-400/30" },
  delivered: { label: "تم التوصيل", color: "text-green-400  bg-green-400/10  border-green-400/30"  },
  cancelled: { label: "ملغي",        color: "text-red-400    bg-red-400/10    border-red-400/30"    },
};

function ActivityModal({ user, onClose }: { user: UserRow; onClose: () => void }) {
  const [orders, setOrders] = useState<OrderActivity[] | null>(null);
  const [loading, setLoading] = useState(true);

  useMemo(() => {
    apiFetch(`/api/users/${user.id}/activity`)
      .then((r) => r.json())
      .then((data) => { setOrders(data.orders ?? []); setLoading(false); })
      .catch(() => { setOrders([]); setLoading(false); });
  }, [user.id]);

  const totalSpent = orders?.filter(o => o.status !== "cancelled").reduce((s, o) => s + o.total, 0) ?? 0;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="luxury-card rounded-2xl w-full max-w-lg max-h-[85vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center gap-3 p-5 border-b border-gray-800 shrink-0">
          <button onClick={onClose} className="text-gray-500 hover:text-amber-400 transition-colors">
            <ArrowRight className="w-5 h-5" />
          </button>
          <div className="flex-1 min-w-0">
            <h2 className="text-white font-bold text-base truncate">{user.name}</h2>
            <p className="text-gray-500 text-xs truncate">{user.email}</p>
          </div>
          <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${user.isBanned ? "bg-red-400/20" : "bg-amber-400/20"}`}>
            <User className={`w-4 h-4 ${user.isBanned ? "text-red-400" : "text-amber-400"}`} />
          </div>
        </div>

        {/* Summary */}
        {!loading && orders && (
          <div className="grid grid-cols-3 gap-3 p-5 border-b border-gray-800 shrink-0">
            <div className="bg-[#111] rounded-xl p-3 text-center">
              <ShoppingCart className="w-4 h-4 text-amber-400 mx-auto mb-1" />
              <p className="text-white font-black text-lg">{orders.length}</p>
              <p className="text-gray-500 text-xs">طلب</p>
            </div>
            <div className="bg-[#111] rounded-xl p-3 text-center">
              <TrendingUp className="w-4 h-4 text-green-400 mx-auto mb-1" />
              <p className="text-green-400 font-black text-sm leading-tight">{formatPrice(totalSpent)}</p>
              <p className="text-gray-500 text-xs">إجمالي المشتريات</p>
            </div>
            <div className="bg-[#111] rounded-xl p-3 text-center">
              <Calendar className="w-4 h-4 text-blue-400 mx-auto mb-1" />
              <p className="text-white font-black text-xs">{new Date(user.createdAt).toLocaleDateString("ar-IQ")}</p>
              <p className="text-gray-500 text-xs">تاريخ الانضمام</p>
            </div>
          </div>
        )}

        {/* Orders List */}
        <div className="flex-1 overflow-y-auto p-5">
          <p className="text-amber-400 text-xs font-semibold mb-3">سجل الطلبات</p>
          {loading ? (
            <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-14 rounded-xl" />)}</div>
          ) : orders?.length === 0 ? (
            <div className="text-center py-10">
              <ShoppingCart className="w-10 h-10 text-gray-700 mx-auto mb-2" />
              <p className="text-gray-500 text-sm">لا توجد طلبات لهذا المستخدم</p>
            </div>
          ) : (
            <div className="space-y-2">
              {orders?.map((order) => {
                const st = STATUS_MAP[order.status] ?? STATUS_MAP.pending;
                return (
                  <div key={order.id} className="bg-[#111] rounded-xl p-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-white font-bold text-sm">طلب #{order.id}</p>
                      <p className="text-gray-500 text-xs">{order.itemCount} منتج — {new Date(order.createdAt).toLocaleDateString("ar-IQ")}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`text-xs font-semibold px-2 py-0.5 rounded-full border ${st.color}`}>{st.label}</span>
                      <span className="text-amber-400 font-bold text-sm">{formatPrice(order.total)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

type FilterMode = "all" | "banned";
type SortMode = "newest" | "oldest";

export default function AdminUsers() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: users, isLoading } = useListUsers();
  const [loadingId, setLoadingId] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FilterMode>("all");
  const [sort, setSort] = useState<SortMode>("newest");
  const [activityUser, setActivityUser] = useState<UserRow | null>(null);

  const filtered = useMemo(() => {
    let list = (users as UserRow[] | undefined) ?? [];
    if (filter === "banned") list = list.filter((u) => u.isBanned);
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (u) => u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q) || (u.phone ?? "").includes(q)
      );
    }
    list = [...list].sort((a, b) => {
      const diff = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      return sort === "newest" ? -diff : diff;
    });
    return list;
  }, [users, search, filter, sort]);

  const bannedCount = useMemo(() => ((users as UserRow[] | undefined) ?? []).filter((u) => u.isBanned).length, [users]);

  const toggleBan = async (id: number, currentlyBanned: boolean) => {
    setLoadingId(id);
    try {
      await apiFetch(`/api/users/${id}/ban`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ banned: !currentlyBanned }),
      });
      queryClient.invalidateQueries({ queryKey: getListUsersQueryKey() });
      toast({ title: currentlyBanned ? "تم رفع الحظر عن المستخدم" : "تم حظر المستخدم" });
    } catch {
      toast({ title: "حدث خطأ", variant: "destructive" });
    } finally {
      setLoadingId(null);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      {activityUser && <ActivityModal user={activityUser} onClose={() => setActivityUser(null)} />}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white">إدارة المستخدمين</h1>
          <p className="text-gray-500 text-sm mt-0.5">
            {isLoading ? "..." : `${(users as UserRow[] | undefined)?.length ?? 0} مستخدم`}
            {bannedCount > 0 && <span className="text-red-400 mr-2">• {bannedCount} محظور</span>}
          </p>
        </div>

        {/* Search */}
        <div className="relative w-full sm:w-72">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500 pointer-events-none" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث بالاسم أو البريد أو الهاتف..."
            className="bg-[#111] border-gray-700 text-white focus:border-amber-400 pr-9 text-sm"
          />
          {search && (
            <button onClick={() => setSearch("")} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Filter tabs */}
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <button
          onClick={() => setFilter("all")}
          className={`px-4 py-1.5 rounded-xl text-sm font-semibold border transition-all ${
            filter === "all"
              ? "bg-amber-400 text-black border-amber-400"
              : "bg-transparent text-gray-400 border-gray-700 hover:border-gray-500"
          }`}
        >
          جميع المستخدمين
        </button>
        <button
          onClick={() => setFilter("banned")}
          className={`px-4 py-1.5 rounded-xl text-sm font-semibold border transition-all flex items-center gap-1.5 ${
            filter === "banned"
              ? "bg-red-500 text-white border-red-500"
              : "bg-transparent text-red-400 border-red-400/40 hover:border-red-400"
          }`}
        >
          <Ban className="w-3.5 h-3.5" />
          الحسابات المحظورة
          {bannedCount > 0 && (
            <span className={`text-xs px-1.5 py-0.5 rounded-full font-black ${filter === "banned" ? "bg-white/20" : "bg-red-400/20"}`}>
              {bannedCount}
            </span>
          )}
        </button>

        {/* Sort toggle */}
        <button
          onClick={() => setSort((s) => s === "newest" ? "oldest" : "newest")}
          className="mr-auto flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-sm font-semibold border border-gray-700 text-gray-300 bg-transparent hover:border-amber-400 hover:text-amber-400 transition-all"
        >
          <ArrowUpDown className="w-3.5 h-3.5" />
          {sort === "newest" ? "الأحدث أولاً" : "الأقدم أولاً"}
        </button>
      </div>

      {/* Table */}
      {isLoading ? (
        <div className="space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-16 rounded-xl" />)}</div>
      ) : (
        <div className="luxury-card rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px]">
              <thead>
                <tr className="border-b border-gray-800">
                  <th className="text-right text-gray-400 text-sm font-semibold p-4">المستخدم</th>
                  <th className="text-right text-gray-400 text-sm font-semibold p-4">البريد الإلكتروني</th>
                  <th className="text-right text-gray-400 text-sm font-semibold p-4">الهاتف</th>
                  <th className="text-right text-gray-400 text-sm font-semibold p-4">الصلاحية</th>
                  <th className="text-right text-gray-400 text-sm font-semibold p-4">الانضمام</th>
                  <th className="text-right text-gray-400 text-sm font-semibold p-4">إجراءات</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((user) => (
                  <tr
                    key={user.id}
                    className={`border-b border-gray-800/50 transition-colors ${user.isBanned ? "bg-red-900/10" : "hover:bg-[#111]"}`}
                  >
                    {/* Name */}
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${user.isBanned ? "bg-red-400/20" : "bg-amber-400/20"}`}>
                          <User className={`w-4 h-4 ${user.isBanned ? "text-red-400" : "text-amber-400"}`} />
                        </div>
                        <div>
                          <p className="text-white text-sm font-semibold">{user.name}</p>
                          {user.isBanned && <span className="text-xs text-red-400">محظور</span>}
                        </div>
                      </div>
                    </td>

                    {/* Email */}
                    <td className="p-4">
                      <span className="text-gray-400 text-sm">{user.email}</span>
                    </td>

                    {/* Phone */}
                    <td className="p-4">
                      <span className="text-gray-400 text-sm">{user.phone ?? "—"}</span>
                    </td>

                    {/* Role */}
                    <td className="p-4">
                      {user.role === "admin" ? (
                        <span className="flex items-center gap-1 text-xs font-semibold text-blue-400 bg-blue-400/10 border border-blue-400/30 px-2 py-0.5 rounded-full w-fit whitespace-nowrap">
                          <Crown className="w-3 h-3" /> مسؤول
                        </span>
                      ) : (
                        <span className="text-xs font-semibold text-gray-400 bg-gray-400/10 border border-gray-400/30 px-2 py-0.5 rounded-full whitespace-nowrap">مستخدم</span>
                      )}
                    </td>

                    {/* Join date */}
                    <td className="p-4">
                      <span className="text-gray-500 text-xs whitespace-nowrap">{new Date(user.createdAt).toLocaleDateString("ar-IQ")}</span>
                    </td>

                    {/* Actions */}
                    <td className="p-4">
                      <div className="flex items-center gap-2">
                        {/* Activity */}
                        <button
                          onClick={() => setActivityUser(user)}
                          className="flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-lg border text-amber-400 bg-amber-400/10 border-amber-400/30 hover:bg-amber-400/20 transition-all whitespace-nowrap"
                          title="عرض نشاط المستخدم"
                        >
                          <Activity className="w-3.5 h-3.5" />
                          النشاط
                        </button>

                        {/* Ban / Unban */}
                        {user.role !== "admin" && (
                          <button
                            onClick={() => toggleBan(user.id, user.isBanned)}
                            disabled={loadingId === user.id}
                            className={`flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-lg border transition-all disabled:opacity-40 whitespace-nowrap ${
                              user.isBanned
                                ? "text-green-400 bg-green-400/10 border-green-400/30 hover:bg-green-400/20"
                                : "text-red-400 bg-red-400/10 border-red-400/30 hover:bg-red-400/20"
                            }`}
                          >
                            {user.isBanned
                              ? <><ShieldCheck className="w-3.5 h-3.5" /> فتح الحساب</>
                              : <><Ban className="w-3.5 h-3.5" /> حظر</>}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {filtered.length === 0 && (
              <div className="text-center py-12 text-gray-500">
                {search.trim()
                  ? `لا يوجد مستخدم باسم أو بريد "${search}"`
                  : filter === "banned"
                  ? "لا توجد حسابات محظورة"
                  : "لا يوجد مستخدمون"}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
