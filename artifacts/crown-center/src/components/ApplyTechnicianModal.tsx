import { useState } from "react";
import { X, Upload, CheckCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { apiFetch } from "@/lib/api";

const GOVERNORATES = ["بغداد","البصرة","نينوى","أربيل","النجف","كربلاء","ذي قار","ديالى","الأنبار","واسط","صلاح الدين","القادسية","بابل","ميسان","المثنى","كركوك","السليمانية","دهوك"];
const SERVICE_TYPES = [{ value: "cameras", label: "كاميرات المراقبة" }, { value: "networks", label: "الشبكات والإنترنت" }, { value: "satellite", label: "الستلايت" }, { value: "phones", label: "صيانة الهواتف" }, { value: "electricity", label: "الكهرباء" }];

interface Props { onClose: () => void; }

async function uploadImage(file: File): Promise<string> {
  const formData = new FormData();
  formData.append("file", file);
  const res = await apiFetch("/api/upload-image", { method: "POST", body: formData });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error ?? "فشل رفع الصورة");
  }
  const data = await res.json();
  return data.url as string;
}

export default function ApplyTechnicianModal({ onClose }: Props) {
  const { toast } = useToast();
  const [step, setStep] = useState<"form" | "success">("form");
  const [loading, setLoading] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [idImageFile, setIdImageFile] = useState<File | null>(null);
  const [profileImageFile, setProfileImageFile] = useState<File | null>(null);

  const [form, setForm] = useState({
    fullName: "", phone: "", whatsapp: "", governorate: "", district: "", address: "",
    bio: "", serviceAreas: "", serviceType: "cameras",
  });

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  const handleSubmit = async () => {
    const required = ["fullName", "phone", "whatsapp", "governorate", "district", "address", "bio", "serviceAreas"] as const;
    for (const k of required) {
      if (!form[k].trim()) { toast({ title: "يرجى ملء جميع الحقول المطلوبة", variant: "destructive" }); return; }
    }
    if (!idImageFile) { toast({ title: "يرجى رفع صورة الهوية", variant: "destructive" }); return; }
    if (!agreed) { toast({ title: "يرجى الموافقة على الشروط", variant: "destructive" }); return; }

    setLoading(true);
    try {
      const idImageUrl = await uploadImage(idImageFile);
      const profileImageUrl = profileImageFile ? await uploadImage(profileImageFile) : undefined;

      const res = await apiFetch("/api/technicians/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, idImageUrl, profileImageUrl }),
      });
      if (!res.ok) throw new Error("فشل الإرسال");
      setStep("success");
    } catch {
      toast({ title: "حدث خطأ أثناء الإرسال", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center p-0 md:p-4 bg-black/70 backdrop-blur-sm overflow-y-auto">
      <div className="bg-[#0f0f0f] border border-gray-800 rounded-t-2xl md:rounded-2xl w-full max-w-lg max-h-[90dvh] overflow-y-auto pb-24 md:pb-6">
        <div className="flex items-center justify-between p-5 border-b border-gray-800 sticky top-0 bg-[#0f0f0f] z-10">
          <h2 className="text-white font-bold text-lg">طلب الانضمام كفني</h2>
          <button onClick={onClose} className="text-gray-500 hover:text-white"><X className="w-5 h-5" /></button>
        </div>

        {step === "success" ? (
          <div className="p-8 text-center">
            <CheckCircle className="w-16 h-16 text-green-400 mx-auto mb-4" />
            <h3 className="text-white text-xl font-bold mb-2">تم إرسال طلبك بنجاح!</h3>
            <p className="text-gray-400 text-sm mb-6">سيراجع فريق مركز كراون طلبك وسيتم إشعارك خلال 24-48 ساعة.</p>
            <Button onClick={onClose} className="bg-amber-400 text-black hover:bg-amber-300 font-bold rounded-xl">حسناً</Button>
          </div>
        ) : (
          <div className="p-5 space-y-4">
            <Field label="الاسم الكامل *" value={form.fullName} onChange={v => set("fullName", v)} placeholder="محمد أحمد الخفاجي" />
            <Field label="رقم الهاتف *" value={form.phone} onChange={v => set("phone", v)} placeholder="07xxxxxxxxx" type="tel" />
            <Field label="رقم واتساب *" value={form.whatsapp} onChange={v => set("whatsapp", v)} placeholder="9647xxxxxxxxx" type="tel" />

            <div className="grid grid-cols-2 gap-3">
              <SelectField label="المحافظة *" value={form.governorate} onChange={v => set("governorate", v)} options={GOVERNORATES.map(g => ({ value: g, label: g }))} placeholder="اختر المحافظة" />
              <Field label="القضاء *" value={form.district} onChange={v => set("district", v)} placeholder="القضاء" />
            </div>

            <Field label="العنوان التفصيلي *" value={form.address} onChange={v => set("address", v)} placeholder="الحي / الشارع / المبنى" />
            <SelectField label="نوع الخدمة *" value={form.serviceType} onChange={v => set("serviceType", v)} options={SERVICE_TYPES} placeholder="اختر الخدمة" />
            <TextareaField label="نبذة قصيرة *" value={form.bio} onChange={v => set("bio", v)} placeholder="خبرتك ومؤهلاتك..." />
            <TextareaField label="المناطق التي تخدمها *" value={form.serviceAreas} onChange={v => set("serviceAreas", v)} placeholder="مثال: الكرادة، المنصور، الرصافة..." />

            {/* ID Image */}
            <div>
              <label className="text-gray-400 text-sm mb-2 block">صورة الهوية *</label>
              <label className="flex items-center gap-3 border border-dashed border-gray-700 rounded-xl p-4 cursor-pointer hover:border-amber-400/50 transition-colors">
                <Upload className="w-5 h-5 text-gray-500 shrink-0" />
                <div className="flex-1 min-w-0">
                  {idImageFile ? <p className="text-amber-400 text-sm truncate">{idImageFile.name}</p> : <p className="text-gray-500 text-sm">اضغط لرفع صورة الهوية</p>}
                </div>
                <input type="file" accept="image/*" className="hidden" onChange={e => setIdImageFile(e.target.files?.[0] ?? null)} />
              </label>
            </div>

            {/* Profile Image */}
            <div>
              <label className="text-gray-400 text-sm mb-2 block">صورة شخصية (اختياري)</label>
              <label className="flex items-center gap-3 border border-dashed border-gray-700 rounded-xl p-4 cursor-pointer hover:border-amber-400/50 transition-colors">
                <Upload className="w-5 h-5 text-gray-500 shrink-0" />
                <div className="flex-1 min-w-0">
                  {profileImageFile ? <p className="text-amber-400 text-sm truncate">{profileImageFile.name}</p> : <p className="text-gray-500 text-sm">اضغط لرفع صورة شخصية</p>}
                </div>
                <input type="file" accept="image/*" className="hidden" onChange={e => setProfileImageFile(e.target.files?.[0] ?? null)} />
              </label>
            </div>

            {/* Terms */}
            <label className="flex items-start gap-3 cursor-pointer">
              <div onClick={() => setAgreed(!agreed)} className={`mt-0.5 w-5 h-5 rounded border-2 shrink-0 flex items-center justify-center transition-colors ${agreed ? "bg-amber-400 border-amber-400" : "border-gray-600"}`}>
                {agreed && <svg className="w-3 h-3 text-black" fill="currentColor" viewBox="0 0 20 20"><path d="M16.707 5.293a1 1 0 00-1.414 0L8 12.586 4.707 9.293a1 1 0 00-1.414 1.414l4 4a1 1 0 001.414 0l8-8a1 1 0 000-1.414z" /></svg>}
              </div>
              <p className="text-gray-400 text-sm leading-relaxed">أوافق على شروط وأحكام الانضمام كفني معتمد في مركز كراون، وأؤكد أن جميع المعلومات صحيحة.</p>
            </label>

            <Button onClick={handleSubmit} disabled={loading} className="w-full bg-amber-400 text-black hover:bg-amber-300 font-bold py-3 rounded-xl">
              {loading ? "جاري الإرسال..." : "إرسال طلب الانضمام"}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

function Field({ label, value, onChange, placeholder, type = "text" }: { label: string; value: string; onChange: (v: string) => void; placeholder: string; type?: string }) {
  return (
    <div>
      <label className="text-gray-400 text-sm mb-1.5 block">{label}</label>
      <input type={type} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
        className="w-full bg-[#111] border border-gray-700 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-amber-400/50" />
    </div>
  );
}

function TextareaField({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div>
      <label className="text-gray-400 text-sm mb-1.5 block">{label}</label>
      <textarea value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} rows={3}
        className="w-full bg-[#111] border border-gray-700 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-amber-400/50 resize-none" />
    </div>
  );
}

function SelectField({ label, value, onChange, options, placeholder }: { label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; placeholder: string }) {
  return (
    <div>
      <label className="text-gray-400 text-sm mb-1.5 block">{label}</label>
      <select value={value} onChange={e => onChange(e.target.value)}
        className="w-full bg-[#111] border border-gray-700 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-amber-400/50">
        <option value="">{placeholder}</option>
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );
}
