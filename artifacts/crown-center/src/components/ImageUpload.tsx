import { useRef, useState } from "react";
import { Upload, Link2, Image } from "lucide-react";
import { apiFetch } from "@/lib/api";

interface ImageUploadProps {
  value: string;
  onChange: (url: string) => void;
  label?: string;
  required?: boolean;
}

async function compressImage(file: File, maxWidth = 1400, quality = 0.82): Promise<Blob> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new window.Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        canvas.getContext("2d")!.drawImage(img, 0, 0, width, height);
        canvas.toBlob((blob) => resolve(blob!), "image/jpeg", quality);
      };
      img.src = e.target?.result as string;
    };
    reader.readAsDataURL(file);
  });
}

export default function ImageUpload({ value, onChange, label, required }: ImageUploadProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [tab, setTab] = useState<"url" | "file">("url");
  const [loading, setLoading] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [progress, setProgress] = useState("");

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) {
      alert("الصورة أكبر من 20 ميغابايت. اختر صورة أصغر.");
      return;
    }
    setLoading(true);
    setProgress("جاري ضغط الصورة...");
    try {
      const blob = await compressImage(file);
      setProgress("جاري رفع الصورة...");
      const form = new FormData();
      form.append("file", blob, "image.jpg");
      const res = await apiFetch("/api/upload-image", { method: "POST", body: form });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error((err as { error?: string }).error ?? "فشل الرفع");
      }
      const { url } = await res.json() as { url: string };
      onChange(url);
      setImgError(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "تعذر رفع الصورة";
      alert(`خطأ: ${msg}\nحاول مرة أخرى أو استخدم رابط URL.`);
    } finally {
      setLoading(false);
      setProgress("");
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <div>
      {label && <label className="text-gray-400 text-xs mb-1 block">{label}{required && " *"}</label>}

      <div className="flex gap-1 mb-2 bg-[#0a0a0a] rounded-xl p-1 w-fit">
        <button
          type="button"
          onClick={() => setTab("url")}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${tab === "url" ? "bg-amber-400 text-black" : "text-gray-400 hover:text-white"}`}
        >
          <Link2 className="w-3 h-3" />
          رابط
        </button>
        <button
          type="button"
          onClick={() => setTab("file")}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${tab === "file" ? "bg-amber-400 text-black" : "text-gray-400 hover:text-white"}`}
        >
          <Upload className="w-3 h-3" />
          رفع من الهاتف
        </button>
      </div>

      {tab === "url" ? (
        <input
          type="url"
          value={value.startsWith("data:") ? "" : value}
          onChange={(e) => { onChange(e.target.value); setImgError(false); }}
          placeholder="https://images.unsplash.com/..."
          className="w-full bg-[#111] border border-gray-700 text-white rounded-xl px-3 py-2.5 text-sm focus:border-amber-400 outline-none"
          required={required && !value}
        />
      ) : (
        <div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            onChange={handleFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => !loading && fileRef.current?.click()}
            disabled={loading}
            className="w-full flex flex-col items-center justify-center gap-2 border-2 border-dashed border-gray-700 hover:border-amber-400/60 rounded-xl py-5 text-gray-400 hover:text-amber-400 transition-all bg-[#111] disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {loading ? (
              <div className="w-5 h-5 border-2 border-amber-400 border-t-transparent rounded-full animate-spin" />
            ) : (
              <Upload className="w-6 h-6" />
            )}
            <span className="text-xs font-semibold">
              {progress || "اضغط لاختيار صورة من هاتفك"}
            </span>
            <span className="text-[10px] text-gray-600">PNG, JPG, WEBP — حتى 20 ميغابايت</span>
          </button>
        </div>
      )}

      {value && !value.startsWith("data:") && (
        <div className="mt-2 flex items-center gap-3 p-2.5 bg-[#0a0a0a] rounded-xl">
          <div className="w-16 h-12 rounded-lg overflow-hidden bg-[#111] flex items-center justify-center shrink-0">
            {imgError ? (
              <Image className="w-5 h-5 text-gray-600" />
            ) : (
              <img
                src={value}
                alt="preview"
                className="w-full h-full object-cover"
                onError={() => setImgError(true)}
                onLoad={() => setImgError(false)}
              />
            )}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-white text-xs font-semibold">تم رفع الصورة ✓</p>
            <p className="text-gray-600 text-[10px] truncate">{value}</p>
          </div>
          <button
            type="button"
            onClick={() => { onChange(""); setImgError(false); }}
            className="text-red-500 text-xs hover:text-red-400 shrink-0"
          >
            حذف
          </button>
        </div>
      )}
    </div>
  );
}
