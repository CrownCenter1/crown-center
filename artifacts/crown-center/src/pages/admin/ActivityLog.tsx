import { useState, useEffect } from "react";
import { Link } from "wouter";
import { Activity, Package, ShoppingCart, Users, ChevronRight } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";

interface ActivityLogEntry {
  id: number;
  adminId: number;
  adminName: string;
  action: string;
  details: string | null;
  entityType: string | null;
  entityId: number | null;
  createdAt: string;
}

function getIcon(entityType: string | null) {
  switch (entityType) {
    case "product": return <Package className="w-4 h-4 text-purple-400" />;
    case "order": return <ShoppingCart className="w-4 h-4 text-blue-400" />;
    case "user": return <Users className="w-4 h-4 text-green-400" />;
    default: return <Activity className="w-4 h-4 text-amber-400" />;
  }
}

function getActionColor(action: string) {
  if (action.includes("حذف")) return "text-red-400";
  if (action.includes("إضافة")) return "text-green-400";
  if (action.includes("تعديل") || action.includes("تحديث")) return "text-blue-400";
  if (action.includes("حظر")) return "text-orange-400";
  return "text-amber-400";
}

function formatDate(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString("ar-IQ", {
    year: "numeric", month: "short", day: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

export default function AdminActivityLog() {
  const { token } = useAuth();
  const [logs, setLogs] = useState<ActivityLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>("all");

  useEffect(() => {
    if (!token) return;
    fetch("/api/admin/activity-logs", {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(r => r.json())
      .then(data => { setLogs(data); setLoading(false); })
      .catch(() => setLoading(false));
  }, [token]);

  const filtered = filter === "all" ? logs : logs.filter(l => l.entityType === filter);

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <div className="flex items-center gap-2 text-gray-500 text-sm mb-6">
        <Link href="/admin" className="hover:text-amber-400">لوحة التحكم</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-white">سجل النشاط</span>
      </div>

      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white">سجل النشاط</h1>
          <p className="text-gray-500 text-sm mt-1">جميع العمليات التي قام بها الأدمن</p>
        </div>
        <Activity className="w-8 h-8 text-amber-400" />
      </div>

      <div className="flex gap-2 mb-6 flex-wrap">
        {[
          { key: "all", label: "الكل" },
          { key: "product", label: "المنتجات" },
          { key: "order", label: "الطلبات" },
          { key: "user", label: "المستخدمين" },
        ].map(f => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className={`px-4 py-1.5 rounded-xl text-sm font-medium transition-colors ${
              filter === f.key
                ? "bg-amber-400 text-black"
                : "bg-white/5 text-gray-400 hover:bg-white/10"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="text-center text-gray-500 py-16">جار التحميل...</div>
      ) : filtered.length === 0 ? (
        <div className="text-center text-gray-500 py-16">
          <Activity className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p>لا يوجد نشاط مسجل بعد</p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map(log => (
            <div key={log.id} className="luxury-card rounded-xl p-4 flex items-start gap-4">
              <div className="mt-0.5 shrink-0">
                {getIcon(log.entityType)}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className={`font-semibold text-sm ${getActionColor(log.action)}`}>
                    {log.action}
                  </span>
                  <span className="text-gray-600 text-xs">•</span>
                  <span className="text-gray-400 text-xs">{log.adminName}</span>
                </div>
                {log.details && (
                  <p className="text-gray-400 text-xs mt-1">{log.details}</p>
                )}
              </div>
              <div className="shrink-0 text-gray-600 text-xs whitespace-nowrap">
                {formatDate(log.createdAt)}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
