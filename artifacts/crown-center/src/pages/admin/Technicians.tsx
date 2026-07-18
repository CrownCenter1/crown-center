import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import { Link } from "wouter";
import { ArrowRight, Shield, Check, X, Pause, Trash2, Eye, ChevronDown, Search, Flag, AlertTriangle } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";

const STATUS_MAP: Record<string, { label: string; color: string; bg: string }> = {
  pending:   { label: "في الانتظار", color: "text-yellow-400", bg: "bg-yellow-400/10 border-yellow-400/20" },
  approved:  { label: "معتمد",       color: "text-green-400",  bg: "bg-green-400/10 border-green-400/20" },
  rejected:  { label: "مرفوض",       color: "text-red-400",    bg: "bg-red-400/10 border-red-400/20" },
  suspended: { label: "موقوف",       color: "text-gray-400",   bg: "bg-gray-400/10 border-gray-400/20" },
};

const SERVICE_TYPES: Record<string, string> = { cameras: "كاميرات", networks: "شبكات", satellite: "ستلايت", phones: "هواتف", electricity: "كهرباء" };

interface Tech { id: number; fullName: string; phone: string; whatsapp: string; governorate: string; district: string; bio: string; serviceAreas: string; profileImageUrl?: string; idImageUrl: string; serviceType: string; status: string; rating: number; reviewCount: number; adminNotes?: string; createdAt: string; }

interface TechReport { id: number; technicianId: number; technicianName: string; reporterName?: string; reporterContact?: string; reason: string; details?: string; isReviewed: boolean; createdAt: string; }

type Tab = "technicians" | "reports";

export default function AdminTechnicians() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [showIdImage, setShowIdImage] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>("technicians");

  const { data: technicians = [], isLoading } = useQuery<Tech[]>({
    queryKey: ["admin-technicians"],
    queryFn: async () => { const res = await apiFetch("/api/technicians/admin"); return res.json(); },
  });

  const { data: reports = [], isLoading: reportsLoading } = useQuery<TechReport[]>({
    queryKey: ["admin-tech-reports"],
    queryFn: async () => { const res = await apiFetch("/api/technicians/admin/reports"); return res.json(); },
  });

  const changeStatus = useMutation({
    mutationFn: async ({ id, status }: { id: number; status: string }) => {
      const res = await apiFetch(`/api/technicians/${id}/status`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) });
      if (!res.ok) throw new Error();
      return res.json();
    },
    onSuccess: (_, { status }) => {
      toast({ title: status === "approved" ? "✅ تم قبول الفني وإرسال إشعار له" : status === "rejected" ? "تم رفض الطلب" : "تم تغيير الحالة" });
      queryClient.invalidateQueries({ queryKey: ["admin-technicians"] });
    },
    onError: () => toast({ title: "حدث خطأ", variant: "destructive" }),
  });

  const deleteTech = useMutation({
    mutationFn: async (id: number) => {
      await apiFetch(`/api/technicians/${id}`, { method: "DELETE" });
    },
    onSuccess: () => {
      toast({ title: "تم حذف الفني" });
      queryClient.invalidateQueries({ queryKey: ["admin-technicians"] });
    },
    onError: () => toast({ title: "حدث خطأ", variant: "destructive" }),
  });

  const markReviewed = useMutation({
    mutationFn: async (id: number) => {
      await apiFetch(`/api/technicians/admin/reports/${id}/review`, { method: "PATCH" });
    },
    onSuccess: () => {
      toast({ title: "تم تحديد البلاغ كمراجَع" });
      queryClient.invalidateQueries({ queryKey: ["admin-tech-reports"] });
    },
    onError: () => toast({ title: "حدث خطأ", variant: "destructive" }),
  });

  const deleteReport = useMutation({
    mutationFn: async (id: number) => {
      await apiFetch(`/api/technicians/admin/reports/${id}`, { method: "DELETE" });
    },
    onSuccess: () => {
      toast({ title: "تم حذف البلاغ" });
      queryClient.invalidateQueries({ queryKey: ["admin-tech-reports"] });
    },
    onError: () => toast({ title: "حدث خطأ", variant: "destructive" }),
  });

  const filtered = technicians.filter(t => {
    if (filterStatus && t.status !== filterStatus) return false;
    if (search && !t.fullName.toLowerCase().includes(search.toLowerCase()) && !t.governorate.includes(search)) return false;
    return true;
  });

  const pending = technicians.filter(t => t.status === "pending").length;
  const unreviewed = reports.filter(r => !r.isReviewed).length;

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="flex items-center gap-3 mb-6">
        <Link href="/admin"><button className="text-gray-500 hover:text-amber-400"><ArrowRight className="w-5 h-5" /></button></Link>
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <Shield className="w-6 h-6 text-amber-400" /> إدارة الفنيين
          </h1>
          {pending > 0 && <p className="text-yellow-400 text-sm mt-0.5">{pending} طلب في انتظار المراجعة</p>}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mb-6 border-b border-gray-800">
        <button
          onClick={() => setActiveTab("technicians")}
          className={`flex items-center gap-2 px-5 py-2.5 text-sm font-bold border-b-2 transition-all -mb-px ${activeTab === "technicians" ? "border-amber-400 text-amber-400" : "border-transparent text-gray-500 hover:text-white"}`}>
          <Shield className="w-4 h-4" /> الفنيون
          {pending > 0 && <span className="bg-yellow-400 text-black text-xs font-black rounded-full px-1.5 py-0.5">{pending}</span>}
        </button>
        <button
          onClick={() => setActiveTab("reports")}
          className={`flex items-center gap-2 px-5 py-2.5 text-sm font-bold border-b-2 transition-all -mb-px ${activeTab === "reports" ? "border-red-400 text-red-400" : "border-transparent text-gray-500 hover:text-white"}`}>
          <Flag className="w-4 h-4" /> ابلاغات الفنيون
          {unreviewed > 0 && <span className="bg-red-500 text-white text-xs font-black rounded-full px-1.5 py-0.5">{unreviewed}</span>}
        </button>
      </div>

      {/* ===== TECHNICIANS TAB ===== */}
      {activeTab === "technicians" && (
        <>
          {/* Filters */}
          <div className="flex flex-wrap gap-3 mb-6">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder="بحث بالاسم أو المحافظة..."
                className="w-full bg-[#111] border border-gray-700 rounded-xl px-4 py-2.5 pr-10 text-white text-sm focus:outline-none focus:border-amber-400/50" />
            </div>
            <div className="relative">
              <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)}
                className="appearance-none bg-[#111] border border-gray-700 text-white text-sm rounded-xl px-4 py-2.5 pr-8 focus:outline-none focus:border-amber-400/50">
                <option value="">جميع الحالات</option>
                {Object.entries(STATUS_MAP).map(([v, s]) => <option key={v} value={v}>{s.label}</option>)}
              </select>
              <ChevronDown className="absolute left-2 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
            </div>
          </div>

          {/* Stats row */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
            {Object.entries(STATUS_MAP).map(([status, info]) => (
              <button key={status} onClick={() => setFilterStatus(filterStatus === status ? "" : status)}
                className={`luxury-card rounded-xl p-4 text-center border transition-all ${filterStatus === status ? "border-amber-400/50" : "border-transparent"}`}>
                <p className={`text-2xl font-black ${info.color}`}>{technicians.filter(t => t.status === status).length}</p>
                <p className="text-gray-500 text-xs mt-1">{info.label}</p>
              </button>
            ))}
          </div>

          {isLoading ? (
            <div className="space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-2xl" />)}</div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-16 text-gray-500">لا يوجد فنيون</div>
          ) : (
            <div className="space-y-3">
              {filtered.map(tech => (
                <div key={tech.id} className="luxury-card rounded-2xl p-4 border border-gray-800">
                  {/* Info row */}
                  <div className="flex items-start gap-3 mb-3">
                    <div className="w-12 h-12 rounded-xl overflow-hidden border border-gray-700 bg-gray-800 shrink-0">
                      {tech.profileImageUrl
                        ? <img src={tech.profileImageUrl} alt={tech.fullName} className="w-full h-full object-cover" />
                        : <div className="w-full h-full flex items-center justify-center text-lg font-bold text-amber-400">{tech.fullName[0]}</div>}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <h3 className="text-white font-bold text-sm">{tech.fullName}</h3>
                        <span className={`text-xs px-2 py-0.5 rounded-full border ${STATUS_MAP[tech.status]?.bg} ${STATUS_MAP[tech.status]?.color}`}>
                          {STATUS_MAP[tech.status]?.label}
                        </span>
                        <span className="text-xs px-2 py-0.5 rounded-full bg-amber-400/10 text-amber-400 border border-amber-400/20">
                          {SERVICE_TYPES[tech.serviceType] ?? tech.serviceType}
                        </span>
                      </div>
                      <p className="text-gray-500 text-xs">{tech.governorate} — {tech.district} | {tech.phone}</p>
                      <p className="text-gray-600 text-xs mt-0.5 line-clamp-1">{tech.bio}</p>
                    </div>
                  </div>

                  {/* Actions row */}
                  <div className="flex flex-wrap gap-2 pt-3 border-t border-gray-800/60">
                    <button onClick={() => setShowIdImage(tech.idImageUrl)}
                      className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg bg-[#111] border border-gray-700 text-gray-400 hover:text-white transition-colors">
                      <Eye className="w-3.5 h-3.5" /> الهوية
                    </button>
                    <Link href={`/technicians/${tech.id}`}>
                      <button className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg bg-[#111] border border-gray-700 text-gray-400 hover:text-white transition-colors">
                        <Eye className="w-3.5 h-3.5" /> عرض
                      </button>
                    </Link>
                    {tech.status !== "approved" && (
                      <button onClick={() => changeStatus.mutate({ id: tech.id, status: "approved" })}
                        className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg bg-green-500/10 border border-green-500/20 text-green-400 hover:bg-green-500/20 transition-colors">
                        <Check className="w-3.5 h-3.5" /> قبول
                      </button>
                    )}
                    {tech.status !== "rejected" && (
                      <button onClick={() => changeStatus.mutate({ id: tech.id, status: "rejected" })}
                        className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 hover:bg-red-500/20 transition-colors">
                        <X className="w-3.5 h-3.5" /> رفض
                      </button>
                    )}
                    {tech.status === "approved" && (
                      <button onClick={() => changeStatus.mutate({ id: tech.id, status: "suspended" })}
                        className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg bg-gray-500/10 border border-gray-500/20 text-gray-400 hover:bg-gray-500/20 transition-colors">
                        <Pause className="w-3.5 h-3.5" /> إيقاف
                      </button>
                    )}
                    <button onClick={() => { if (confirm(`هل تريد حذف ${tech.fullName}؟`)) deleteTech.mutate(tech.id); }}
                      className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg bg-red-900/20 border border-red-900/30 text-red-500 hover:bg-red-900/40 transition-colors mr-auto">
                      <Trash2 className="w-3.5 h-3.5" /> حذف
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* ===== REPORTS TAB ===== */}
      {activeTab === "reports" && (
        <>
          {reportsLoading ? (
            <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-2xl" />)}</div>
          ) : reports.length === 0 ? (
            <div className="text-center py-20">
              <Flag className="w-12 h-12 text-gray-700 mx-auto mb-3" />
              <p className="text-gray-500">لا توجد بلاغات حتى الآن</p>
            </div>
          ) : (
            <div className="space-y-3">
              {reports.map(report => (
                <div key={report.id} className={`luxury-card rounded-2xl p-5 border ${report.isReviewed ? "border-gray-800/40 opacity-60" : "border-red-500/20"}`}>
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="flex items-center gap-2">
                      {!report.isReviewed && <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />}
                      <div>
                        <p className="text-white font-bold text-sm">
                          بلاغ عن: <span className="text-red-400">{report.technicianName}</span>
                        </p>
                        <p className="text-gray-500 text-xs mt-0.5">
                          {report.reporterName ? `بواسطة: ${report.reporterName}` : "مجهول"} •{" "}
                          {new Date(report.createdAt).toLocaleDateString("ar-IQ")}
                        </p>
                      </div>
                    </div>
                    <span className={`text-xs px-2 py-1 rounded-full font-semibold ${report.isReviewed ? "bg-gray-700 text-gray-400" : "bg-red-500/10 border border-red-500/30 text-red-400"}`}>
                      {report.isReviewed ? "تمت المراجعة" : "جديد"}
                    </span>
                  </div>

                  <div className="bg-[#111] rounded-xl p-3 mb-3">
                    <p className="text-amber-400 text-sm font-bold mb-1">السبب: {report.reason}</p>
                    {report.details && <p className="text-gray-400 text-sm">{report.details}</p>}
                  </div>

                  <div className="flex gap-2">
                    <Link href={`/technicians/${report.technicianId}`}>
                      <button className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg bg-[#111] border border-gray-700 text-gray-400 hover:text-white transition-colors">
                        <Eye className="w-3.5 h-3.5" /> عرض الفني
                      </button>
                    </Link>
                    {!report.isReviewed && (
                      <button onClick={() => markReviewed.mutate(report.id)}
                        className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg bg-green-500/10 border border-green-500/20 text-green-400 hover:bg-green-500/20 transition-colors">
                        <Check className="w-3.5 h-3.5" /> تحديد كمراجَع
                      </button>
                    )}
                    <button onClick={() => { if (confirm("حذف هذا البلاغ؟")) deleteReport.mutate(report.id); }}
                      className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg bg-red-900/20 border border-red-900/30 text-red-500 hover:bg-red-900/40 transition-colors mr-auto">
                      <Trash2 className="w-3.5 h-3.5" /> حذف
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* ID Image Modal */}
      {showIdImage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4" onClick={() => setShowIdImage(null)}>
          <div className="relative max-w-lg w-full" onClick={e => e.stopPropagation()}>
            <button onClick={() => setShowIdImage(null)} className="absolute -top-4 -right-4 w-8 h-8 bg-red-500 rounded-full flex items-center justify-center text-white"><X className="w-4 h-4" /></button>
            <img src={showIdImage} alt="صورة الهوية" className="w-full rounded-2xl border border-gray-700" />
          </div>
        </div>
      )}
    </div>
  );
}
