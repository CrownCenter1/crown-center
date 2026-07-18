import { useState, useRef } from "react";
import { apiFetch } from "@/lib/api";
import { X, Upload, Sparkles, FileText, Image, Loader2, CheckCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

interface AIResult {
  imageUrl: string;
  nameAr: string;
  descriptionAr: string;
  brand: string;
}

interface Props {
  onApply: (result: AIResult) => void;
  onClose: () => void;
}

type Step = "upload" | "processing" | "result";

export default function AIProductModal({ onApply, onClose }: Props) {
  const [step, setStep] = useState<Step>("upload");
  const [result, setResult] = useState<AIResult | null>(null);
  const [error, setError] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const [fileName, setFileName] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  async function processFile(file: File) {
    setError("");
    setFileName(file.name);
    setStep("processing");

    try {
      const form = new FormData();
      form.append("file", file);
      const res = await apiFetch("/api/ai-product/generate", { method: "POST", body: form });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "فشل التوليد");
      }
      const data = await res.json();
      setResult(data);
      setStep("result");
    } catch (e) {
      setError(e instanceof Error ? e.message : "حدث خطأ غير متوقع");
      setStep("upload");
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) processFile(file);
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processFile(file);
  }

  function handleApply() {
    if (result) onApply(result);
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="luxury-card rounded-2xl w-full max-w-lg"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center gap-3 p-5 border-b border-gray-800">
          <div className="w-9 h-9 rounded-xl bg-amber-400/20 flex items-center justify-center">
            <Sparkles className="w-5 h-5 text-amber-400" />
          </div>
          <div className="flex-1">
            <h2 className="text-white font-bold">إضافة منتج بالذكاء الاصطناعي</h2>
            <p className="text-gray-500 text-xs">ارفع صورة أو PDF وسيتولى الذكاء الاصطناعي الباقي</p>
          </div>
          <button onClick={onClose} className="text-gray-500 hover:text-white transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5">
          {/* Step: Upload */}
          {step === "upload" && (
            <div className="space-y-4">
              <div
                onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={handleDrop}
                onClick={() => fileRef.current?.click()}
                className={`border-2 border-dashed rounded-2xl p-10 text-center cursor-pointer transition-all ${
                  dragOver ? "border-amber-400 bg-amber-400/10" : "border-gray-700 hover:border-amber-400/50 hover:bg-[#111]"
                }`}
              >
                <Upload className="w-10 h-10 text-gray-600 mx-auto mb-3" />
                <p className="text-white font-semibold mb-1">اسحب الملف هنا أو اضغط للاختيار</p>
                <div className="flex items-center justify-center gap-4 mt-3">
                  <span className="flex items-center gap-1.5 text-xs text-gray-500">
                    <Image className="w-3.5 h-3.5" /> JPG / PNG / WebP
                  </span>
                  <span className="flex items-center gap-1.5 text-xs text-gray-500">
                    <FileText className="w-3.5 h-3.5" /> PDF
                  </span>
                </div>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  className="hidden"
                  onChange={handleFileChange}
                />
              </div>

              {error && (
                <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-3 text-red-400 text-sm text-center">
                  {error}
                </div>
              )}

              <div className="bg-[#111] rounded-xl p-4 space-y-2">
                <p className="text-amber-400 text-xs font-semibold">ماذا سيفعل الذكاء الاصطناعي؟</p>
                <ul className="text-gray-400 text-xs space-y-1.5">
                  <li>• يولّد صورة تسويقية احترافية بخلفية نظيفة وإضاءة استوديو</li>
                  <li>• يستخرج اسم المنتج والوصف بالعربي تلقائياً</li>
                  <li>• أنت تضيف السعر وتختار القسم فقط</li>
                </ul>
              </div>
            </div>
          )}

          {/* Step: Processing */}
          {step === "processing" && (
            <div className="py-12 text-center space-y-4">
              <div className="relative w-16 h-16 mx-auto">
                <div className="absolute inset-0 rounded-full border-4 border-amber-400/20" />
                <div className="absolute inset-0 rounded-full border-4 border-t-amber-400 animate-spin" />
                <Sparkles className="absolute inset-0 m-auto w-7 h-7 text-amber-400" />
              </div>
              <div>
                <p className="text-white font-bold text-lg">جارٍ المعالجة...</p>
                <p className="text-gray-500 text-sm mt-1">{fileName}</p>
              </div>
              <div className="flex flex-col items-center gap-2 mt-4">
                <div className="flex items-center gap-2 text-xs text-gray-500">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  توليد الصورة الاحترافية
                </div>
                <div className="flex items-center gap-2 text-xs text-gray-500">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  استخراج معلومات المنتج
                </div>
              </div>
              <p className="text-gray-600 text-xs">قد يستغرق 20–40 ثانية</p>
            </div>
          )}

          {/* Step: Result */}
          {step === "result" && result && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-green-400 text-sm font-semibold">
                <CheckCircle className="w-4 h-4" />
                تم التوليد بنجاح
              </div>

              <div className="flex gap-4">
                <img
                  src={result.imageUrl}
                  alt="AI generated"
                  className="w-32 h-32 rounded-xl object-cover border border-gray-700 shrink-0"
                />
                <div className="flex-1 min-w-0 space-y-2">
                  <div>
                    <p className="text-gray-500 text-xs mb-0.5">اسم المنتج</p>
                    <p className="text-white text-sm font-semibold">{result.nameAr || "—"}</p>
                  </div>
                  {result.brand && (
                    <div>
                      <p className="text-gray-500 text-xs mb-0.5">العلامة التجارية</p>
                      <p className="text-amber-400 text-sm">{result.brand}</p>
                    </div>
                  )}
                  <div>
                    <p className="text-gray-500 text-xs mb-0.5">الوصف</p>
                    <p className="text-gray-300 text-xs leading-relaxed line-clamp-3">{result.descriptionAr || "—"}</p>
                  </div>
                </div>
              </div>

              <p className="text-gray-500 text-xs text-center border-t border-gray-800 pt-3">
                ستُملأ هذه البيانات تلقائياً في نموذج المنتج — أضف السعر واختر القسم فقط
              </p>

              <div className="flex gap-3">
                <Button
                  onClick={handleApply}
                  className="flex-1 bg-amber-400 text-black hover:bg-amber-300 font-bold"
                >
                  <Sparkles className="w-4 h-4 ml-1.5" />
                  تطبيق وإضافة المنتج
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => { setStep("upload"); setResult(null); }}
                  className="text-gray-400"
                >
                  إعادة
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
