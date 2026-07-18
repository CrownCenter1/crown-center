import { useState } from "react";
import { useRoute } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import { Link } from "wouter";
import { Shield, Phone, MessageCircle, MapPin, Star, ArrowRight, Camera, Send, Flag, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";

const SERVICE_TYPES: Record<string, string> = { cameras: "كاميرات المراقبة", networks: "الشبكات والإنترنت", satellite: "الستلايت", phones: "صيانة الهواتف", electricity: "الكهرباء" };

interface TechnicianFull {
  id: number; fullName: string; phone: string; whatsapp: string; governorate: string;
  district: string; address: string; bio: string; serviceAreas: string;
  profileImageUrl?: string; worksImages: string[]; serviceType: string;
  status: string; rating: number; reviewCount: number;
  reviews: { id: number; userName: string; rating: number; comment?: string; createdAt: string }[];
}

export default function TechnicianDetail() {
  const [, params] = useRoute("/technicians/:id");
  const id = parseInt(params?.id ?? "0");
  const { toast } = useToast();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewName, setReviewName] = useState(user?.name ?? "");
  const [reviewComment, setReviewComment] = useState("");
  const [hoverRating, setHoverRating] = useState(0);
  const [showReport, setShowReport] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [reportDetails, setReportDetails] = useState("");
  const [reportSent, setReportSent] = useState(false);

  const { data: tech, isLoading } = useQuery<TechnicianFull>({
    queryKey: ["technician", id],
    queryFn: async () => { const res = await apiFetch(`/api/technicians/${id}`); return res.json(); },
    enabled: !!id,
  });

  const submitReport = useMutation({
    mutationFn: async () => {
      const res = await apiFetch(`/api/technicians/${id}/report`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reporterName: user?.name, reason: reportReason, details: reportDetails }),
      });
      if (!res.ok) throw new Error("فشل إرسال البلاغ");
      return res.json();
    },
    onSuccess: () => {
      setReportSent(true);
    },
    onError: () => toast({ title: "حدث خطأ أثناء إرسال البلاغ", variant: "destructive" }),
  });

  const addReview = useMutation({
    mutationFn: async () => {
      const res = await apiFetch(`/api/technicians/${id}/reviews`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ userName: reviewName, rating: reviewRating, comment: reviewComment, userId: user?.id }) });
      if (!res.ok) throw new Error("فشل إرسال التقييم");
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "تم إرسال تقييمك بنجاح" });
      setReviewComment("");
      queryClient.invalidateQueries({ queryKey: ["technician", id] });
    },
    onError: () => toast({ title: "حدث خطأ", variant: "destructive" }),
  });

  if (isLoading) return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      <Skeleton className="h-48 rounded-2xl" />
      <Skeleton className="h-32 rounded-2xl" />
      <Skeleton className="h-48 rounded-2xl" />
    </div>
  );

  if (!tech || tech.status === "pending" || tech.status === "rejected") {
    return <div className="text-center py-24 text-gray-500">الفني غير موجود أو غير معتمد</div>;
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <div className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href="/" className="hover:text-amber-400">الرئيسية</Link>
        <ArrowRight className="w-3 h-3" />
        <Link href="/technicians" className="hover:text-amber-400">فنيو التنصيب</Link>
        <ArrowRight className="w-3 h-3" />
        <span className="text-gray-300">{tech.fullName}</span>
      </div>

      {/* Profile Card */}
      <div className="luxury-card rounded-2xl p-6 mb-6">
        <div className="flex flex-col md:flex-row gap-6">
          <div className="w-24 h-24 md:w-32 md:h-32 rounded-2xl overflow-hidden border-2 border-amber-400/40 bg-gray-800 shrink-0">
            {tech.profileImageUrl
              ? <img src={tech.profileImageUrl} alt={tech.fullName} className="w-full h-full object-cover" />
              : <div className="w-full h-full flex items-center justify-center text-4xl font-black text-amber-400">{tech.fullName[0]}</div>}
          </div>
          <div className="flex-1">
            <div className="flex items-start justify-between gap-4 flex-wrap">
              <div>
                <h1 className="text-2xl font-black text-white mb-1">{tech.fullName}</h1>
                <div className="flex items-center gap-2 mb-2">
                  <Shield className="w-4 h-4 text-amber-400" />
                  <span className="text-amber-400 text-sm font-bold">فني معتمد من مركز كراون</span>
                </div>
                <div className="flex items-center gap-1 text-gray-400 text-sm mb-1">
                  <MapPin className="w-4 h-4 text-gray-500" />
                  {tech.governorate} — {tech.district}
                </div>
                <p className="text-gray-500 text-sm">{tech.address}</p>
              </div>
              <span className="px-3 py-1.5 rounded-full bg-amber-400/10 border border-amber-400/20 text-amber-400 text-sm font-semibold">
                {SERVICE_TYPES[tech.serviceType] ?? tech.serviceType}
              </span>
            </div>

            <div className="flex items-center gap-3 mt-4">
              <div className="flex items-center gap-1">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star key={i} className={`w-4 h-4 ${i < Math.round(tech.rating) ? "text-amber-400 fill-amber-400" : "text-gray-700"}`} />
                ))}
              </div>
              <span className="text-amber-400 font-bold">{tech.rating > 0 ? tech.rating.toFixed(1) : "جديد"}</span>
              <span className="text-gray-500 text-sm">({tech.reviewCount} تقييم)</span>
            </div>

            <div className="flex flex-wrap gap-3 mt-5">
              <a href={`tel:${tech.phone}`}
                className="flex items-center gap-2 px-5 py-2.5 bg-blue-500 hover:bg-blue-400 text-white font-bold rounded-xl transition-all text-sm">
                <Phone className="w-4 h-4" /> اتصال
              </a>
              <a href={`https://wa.me/${tech.whatsapp.replace(/\D/g, "")}`} target="_blank" rel="noopener noreferrer"
                className="flex items-center gap-2 px-5 py-2.5 bg-green-500 hover:bg-green-400 text-white font-bold rounded-xl transition-all text-sm">
                <MessageCircle className="w-4 h-4" /> واتساب
              </a>
              <button onClick={() => setShowReport(true)}
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-red-500/30 text-red-400 hover:bg-red-500/10 transition-all text-sm font-medium">
                <Flag className="w-3.5 h-3.5" /> إبلاغ
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-6 mb-6">
        {/* Bio */}
        <div className="luxury-card rounded-2xl p-5">
          <h3 className="text-white font-bold mb-3">نبذة عن الفني</h3>
          <p className="text-gray-400 leading-relaxed text-sm">{tech.bio}</p>
        </div>

        {/* Service Areas */}
        <div className="luxury-card rounded-2xl p-5">
          <h3 className="text-white font-bold mb-3 flex items-center gap-2">
            <MapPin className="w-4 h-4 text-amber-400" /> مناطق الخدمة
          </h3>
          <p className="text-gray-400 text-sm leading-relaxed">{tech.serviceAreas}</p>
        </div>
      </div>

      {/* Works Gallery */}
      {tech.worksImages && tech.worksImages.length > 0 && (
        <div className="luxury-card rounded-2xl p-5 mb-6">
          <h3 className="text-white font-bold mb-4 flex items-center gap-2">
            <Camera className="w-4 h-4 text-amber-400" /> معرض الأعمال
          </h3>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {tech.worksImages.map((img, i) => (
              <div key={i} className="aspect-square rounded-xl overflow-hidden border border-gray-800">
                <img src={img} alt={`عمل ${i + 1}`} className="w-full h-full object-cover hover:scale-105 transition-transform" />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Reviews */}
      <div className="luxury-card rounded-2xl p-5 mb-6">
        <h3 className="text-white font-bold mb-5">التقييمات ({tech.reviewCount})</h3>
        {tech.reviews.length === 0 ? (
          <p className="text-gray-500 text-center py-6 text-sm">لا توجد تقييمات بعد — كن أول من يقيّم</p>
        ) : (
          <div className="space-y-4 mb-6">
            {tech.reviews.map(r => (
              <div key={r.id} className="border-b border-gray-800 pb-4 last:border-0 last:pb-0">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-white font-semibold text-sm">{r.userName}</span>
                  <div className="flex items-center gap-1">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star key={i} className={`w-3.5 h-3.5 ${i < r.rating ? "text-amber-400 fill-amber-400" : "text-gray-700"}`} />
                    ))}
                  </div>
                </div>
                {r.comment && <p className="text-gray-400 text-sm">{r.comment}</p>}
              </div>
            ))}
          </div>
        )}

        {/* Add Review Form */}
        <div className="border-t border-gray-800 pt-5">
          <h4 className="text-white font-bold mb-4">أضف تقييمك</h4>
          <div className="space-y-4">
            <div>
              <label className="text-gray-400 text-sm mb-1 block">الاسم</label>
              <input value={reviewName} onChange={e => setReviewName(e.target.value)} placeholder="اسمك"
                className="w-full bg-[#111] border border-gray-700 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-amber-400/50" />
            </div>
            <div>
              <label className="text-gray-400 text-sm mb-2 block">التقييم</label>
              <div className="flex gap-1">
                {Array.from({ length: 5 }).map((_, i) => (
                  <button key={i} onMouseEnter={() => setHoverRating(i + 1)} onMouseLeave={() => setHoverRating(0)} onClick={() => setReviewRating(i + 1)}>
                    <Star className={`w-7 h-7 transition-colors ${i < (hoverRating || reviewRating) ? "text-amber-400 fill-amber-400" : "text-gray-700"}`} />
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="text-gray-400 text-sm mb-1 block">تعليق (اختياري)</label>
              <textarea value={reviewComment} onChange={e => setReviewComment(e.target.value)} rows={3} placeholder="شارك تجربتك مع الفني..."
                className="w-full bg-[#111] border border-gray-700 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-amber-400/50 resize-none" />
            </div>
            <Button onClick={() => { if (!reviewName.trim()) { toast({ title: "أدخل اسمك", variant: "destructive" }); return; } addReview.mutate(); }}
              disabled={addReview.isPending}
              className="bg-amber-400 text-black hover:bg-amber-300 font-bold rounded-xl gap-2">
              <Send className="w-4 h-4" />
              {addReview.isPending ? "جاري الإرسال..." : "إرسال التقييم"}
            </Button>
          </div>
        </div>
      </div>

      {/* Report Modal */}
      {showReport && (
        <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center p-0 md:p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
          <div className="bg-[#0c0c0c] border border-gray-800 rounded-t-2xl md:rounded-2xl w-full max-w-md p-6 max-h-[88dvh] overflow-y-auto pb-24 md:pb-6">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-white font-bold text-lg flex items-center gap-2">
                <Flag className="w-5 h-5 text-red-400" /> إبلاغ عن الفني
              </h3>
              <button onClick={() => { setShowReport(false); setReportSent(false); setReportReason(""); setReportDetails(""); }}
                className="text-gray-500 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            {reportSent ? (
              <div className="text-center py-6">
                <div className="text-4xl mb-3">✅</div>
                <p className="text-white font-bold mb-1">تم إرسال البلاغ بنجاح</p>
                <p className="text-gray-400 text-sm">سيتم مراجعة البلاغ من قِبَل الإدارة في أقرب وقت</p>
                <Button onClick={() => { setShowReport(false); setReportSent(false); }} className="mt-5 bg-amber-400 text-black hover:bg-amber-300 font-bold rounded-xl">
                  حسناً
                </Button>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <label className="text-gray-400 text-sm mb-2 block">سبب الإبلاغ <span className="text-red-400">*</span></label>
                  <select value={reportReason} onChange={e => setReportReason(e.target.value)}
                    className="w-full bg-[#111] border border-gray-700 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-red-500/50">
                    <option value="">— اختر السبب —</option>
                    <option value="بيانات مزيفة أو مضللة">بيانات مزيفة أو مضللة</option>
                    <option value="سلوك غير لائق">سلوك غير لائق</option>
                    <option value="رقم هاتف خاطئ أو لا يرد">رقم هاتف خاطئ أو لا يرد</option>
                    <option value="عمل رديء أو غير احترافي">عمل رديء أو غير احترافي</option>
                    <option value="نصب واحتيال">نصب واحتيال</option>
                    <option value="أخرى">أخرى</option>
                  </select>
                </div>
                <div>
                  <label className="text-gray-400 text-sm mb-1 block">تفاصيل إضافية (اختياري)</label>
                  <textarea value={reportDetails} onChange={e => setReportDetails(e.target.value)} rows={3}
                    placeholder="اشرح ما حدث بإيجاز..."
                    className="w-full bg-[#111] border border-gray-700 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-red-500/50 resize-none" />
                </div>
                <div className="flex gap-3 pt-1">
                  <Button onClick={() => { setShowReport(false); setReportReason(""); setReportDetails(""); }}
                    variant="outline" className="flex-1 border-gray-700 text-gray-400 hover:text-white rounded-xl">
                    إلغاء
                  </Button>
                  <Button onClick={() => { if (!reportReason) { toast({ title: "يرجى اختيار سبب البلاغ", variant: "destructive" }); return; } submitReport.mutate(); }}
                    disabled={submitReport.isPending}
                    className="flex-1 bg-red-500 hover:bg-red-400 text-white font-bold rounded-xl">
                    {submitReport.isPending ? "جاري الإرسال..." : "إرسال البلاغ"}
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
