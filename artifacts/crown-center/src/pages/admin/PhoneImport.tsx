import { useState, useRef, useCallback } from "react";
import { Link } from "wouter";
import { ArrowRight, Upload, Loader2, Search, Trash2, CheckSquare, Square, UploadCloud, Smartphone, RefreshCw, Check } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { formatPrice } from "@/lib/currency";

const API = import.meta.env.VITE_API_URL ?? "";

interface ParsedPhone {
  id: number;
  name: string;
  nameAr: string;
  brand: string;
  storage: string;
  price: number;
  description: string;
  descriptionAr: string;
  imageUrl: string;
  categoryId: number | null;
  categoryName: string;
  selected: boolean;
}

interface Category {
  id: number;
  name: string;
  nameAr: string;
}

export default function PhoneImport() {
  const { toast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [parsing, setParsing] = useState(false);
  const [phones, setPhones] = useState<ParsedPhone[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loadingImages, setLoadingImages] = useState<Set<number>>(new Set());
  const [importing, setImporting] = useState(false);
  const [done, setDone] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [fetchingImages, setFetchingImages] = useState(false);

  const fetchImageForPhone = async (phone: ParsedPhone): Promise<{ id: number; imageUrl: string }> => {
    try {
      const res = await fetch(`${API}/api/phone-import/search-image`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phoneName: phone.name }),
      });
      const data = await res.json() as { imageUrl?: string };
      return { id: phone.id, imageUrl: data.imageUrl ?? "" };
    } catch {
      return { id: phone.id, imageUrl: "" };
    }
  };

  const handleFile = useCallback(async (file: File) => {
    if (!file.name.endsWith(".pdf")) {
      toast({ title: "خطأ", description: "يجب أن يكون الملف بصيغة PDF", variant: "destructive" });
      return;
    }
    setParsing(true);
    setPhones([]);
    setDone(false);
    try {
      const form = new FormData();
      form.append("pdf", file);
      const res = await fetch(`${API}/api/phone-import/parse-pdf`, { method: "POST", body: form });
      const data = await res.json() as { phones?: ParsedPhone[]; categories?: Category[]; error?: string };
      if (!res.ok || data.error) throw new Error(data.error ?? "فشل التحليل");
      const parsed = data.phones ?? [];
      setPhones(parsed);
      setCategories(data.categories ?? []);
      toast({ title: "تم التحليل", description: `تم استخراج ${parsed.length} هاتف — جارٍ جلب الصور...` });

      // Auto-fetch images in parallel
      if (parsed.length > 0) {
        setFetchingImages(true);
        setLoadingImages(new Set(parsed.map(p => p.id)));
        const results = await Promise.all(parsed.map(p => fetchImageForPhone(p)));
        setPhones(prev => prev.map(p => {
          const r = results.find(r => r.id === p.id);
          return r && r.imageUrl ? { ...p, imageUrl: r.imageUrl } : p;
        }));
        setLoadingImages(new Set());
        setFetchingImages(false);
        const found = results.filter(r => r.imageUrl).length;
        toast({ title: "اكتمل جلب الصور", description: `${found} من ${parsed.length} هاتف حصل على صورة` });
      }
    } catch (err) {
      toast({ title: "خطأ", description: err instanceof Error ? err.message : "فشل تحليل الـ PDF", variant: "destructive" });
    } finally {
      setParsing(false);
    }
  }, [toast]);

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  };

  const searchImage = async (phone: ParsedPhone) => {
    setLoadingImages(prev => new Set(prev).add(phone.id));
    try {
      const res = await fetch(`${API}/api/phone-import/search-image`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phoneName: phone.name }),
      });
      const data = await res.json() as { imageUrl?: string };
      if (data.imageUrl) {
        setPhones(prev => prev.map(p => p.id === phone.id ? { ...p, imageUrl: data.imageUrl! } : p));
      } else {
        toast({ title: "لم يتم العثور على صورة", description: "جرب تغيير اسم الهاتف" });
      }
    } finally {
      setLoadingImages(prev => { const s = new Set(prev); s.delete(phone.id); return s; });
    }
  };

  const searchAllImages = async () => {
    const toFetch = phones.filter(p => p.selected && !p.imageUrl);
    if (toFetch.length === 0) return;
    setFetchingImages(true);
    setLoadingImages(new Set(toFetch.map(p => p.id)));
    const results = await Promise.all(toFetch.map(p => fetchImageForPhone(p)));
    setPhones(prev => prev.map(p => {
      const r = results.find(r => r.id === p.id);
      return r && r.imageUrl ? { ...p, imageUrl: r.imageUrl } : p;
    }));
    setLoadingImages(new Set());
    setFetchingImages(false);
  };

  const updatePhone = (id: number, field: keyof ParsedPhone, value: unknown) => {
    setPhones(prev => prev.map(p => p.id === id ? { ...p, [field]: value } : p));
  };

  const toggleAll = () => {
    const allSelected = phones.every(p => p.selected);
    setPhones(prev => prev.map(p => ({ ...p, selected: !allSelected })));
  };

  const handleImport = async () => {
    const selected = phones.filter(p => p.selected);
    if (selected.length === 0) {
      toast({ title: "خطأ", description: "اختر هاتفاً واحداً على الأقل" });
      return;
    }
    const missing = selected.filter(p => !p.categoryId);
    if (missing.length > 0) {
      toast({ title: "خطأ", description: `حدد قسماً لـ ${missing.length} هاتف`, variant: "destructive" });
      return;
    }
    setImporting(true);
    try {
      const token = localStorage.getItem("token");
      const res = await fetch(`${API}/api/phone-import/bulk-create`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ phones: selected }),
      });
      const data = await res.json() as { success?: boolean; count?: number; created?: number; updated?: number; error?: string };
      if (!res.ok || data.error) throw new Error(data.error ?? "فشل الاستيراد");
      setDone(true);
      const parts = [];
      if (data.created) parts.push(`${data.created} جديد`);
      if (data.updated) parts.push(`${data.updated} تم تحديث سعره`);
      toast({ title: "تم الاستيراد بنجاح!", description: parts.length ? parts.join(" • ") : `${data.count} هاتف` });
      setPhones([]);
    } catch (err) {
      toast({ title: "خطأ", description: err instanceof Error ? err.message : "فشل الاستيراد", variant: "destructive" });
    } finally {
      setImporting(false);
    }
  };

  const selectedCount = phones.filter(p => p.selected).length;

  return (
    <div className="max-w-5xl mx-auto px-4 py-8" dir="rtl">
      <div className="flex items-center gap-3 mb-8">
        <Link href="/admin">
          <button className="w-9 h-9 rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center transition-colors">
            <ArrowRight className="w-4 h-4 text-gray-400" />
          </button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <Smartphone className="w-6 h-6 text-blue-400" />
            استيراد أسعار الهواتف
          </h1>
          <p className="text-gray-500 text-sm mt-0.5">ارفع PDF قائمة الأسعار اليومية واستورد الهواتف تلقائياً</p>
        </div>
      </div>

      {done && (
        <div className="luxury-card rounded-2xl p-6 mb-6 border-green-400/30 bg-green-400/5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-green-400/20 flex items-center justify-center">
            <Check className="w-6 h-6 text-green-400" />
          </div>
          <div>
            <p className="text-green-400 font-bold">تم الاستيراد بنجاح!</p>
            <p className="text-gray-400 text-sm">المنتجات أُضيفت للمتجر</p>
          </div>
          <button
            onClick={() => { setDone(false); if (fileRef.current) fileRef.current.value = ""; }}
            className="mr-auto text-sm text-blue-400 underline"
          >
            استيراد ملف آخر
          </button>
        </div>
      )}

      {phones.length === 0 && !parsing && (
        <div
          className={`luxury-card rounded-2xl border-2 border-dashed ${dragOver ? "border-blue-400 bg-blue-400/5" : "border-white/10"} transition-colors cursor-pointer`}
          onDragOver={e => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={onDrop}
          onClick={() => fileRef.current?.click()}
        >
          <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
            <div className="w-16 h-16 rounded-2xl bg-blue-400/10 flex items-center justify-center mb-4">
              <Upload className="w-8 h-8 text-blue-400" />
            </div>
            <p className="text-white font-bold text-lg mb-2">ارفع ملف PDF هنا</p>
            <p className="text-gray-500 text-sm mb-4">اسحب الملف وأفلته، أو اضغط لاختيار الملف</p>
            <div className="flex items-center gap-2 text-xs text-gray-600">
              <span>PDF</span>
              <span>•</span>
              <span>حتى 20MB</span>
            </div>
          </div>
          <input ref={fileRef} type="file" accept=".pdf" className="hidden" onChange={onFileChange} />
        </div>
      )}

      {parsing && (
        <div className="luxury-card rounded-2xl p-12 flex flex-col items-center justify-center gap-4">
          <div className="relative">
            <div className="w-16 h-16 rounded-full bg-blue-400/10 flex items-center justify-center">
              <Loader2 className="w-8 h-8 text-blue-400 animate-spin" />
            </div>
          </div>
          <p className="text-white font-bold text-lg">الذكاء الاصطناعي يحلل الـ PDF...</p>
          <p className="text-gray-500 text-sm">يستخرج أسماء الهواتف والأسعار</p>
        </div>
      )}

      {phones.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-3">
              <button onClick={toggleAll} className="flex items-center gap-2 text-sm text-gray-400 hover:text-white transition-colors">
                {phones.every(p => p.selected) ? <CheckSquare className="w-4 h-4 text-blue-400" /> : <Square className="w-4 h-4" />}
                تحديد الكل
              </button>
              <span className="text-gray-600 text-sm">{selectedCount} من {phones.length} هاتف محدد</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={searchAllImages}
                disabled={fetchingImages}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-purple-400/10 border border-purple-400/20 text-purple-400 text-sm hover:bg-purple-400/20 transition-colors disabled:opacity-60"
              >
                {fetchingImages ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                {fetchingImages ? "جارٍ جلب الصور..." : "جلب كل الصور"}
              </button>
              <button
                onClick={() => { setPhones([]); if (fileRef.current) fileRef.current.value = ""; }}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/5 text-gray-400 text-sm hover:bg-white/10 transition-colors"
              >
                <RefreshCw className="w-4 h-4" />
                ملف آخر
              </button>
              <button
                onClick={handleImport}
                disabled={importing || selectedCount === 0}
                className="flex items-center gap-2 px-5 py-2 rounded-xl bg-blue-500 hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-sm transition-colors"
              >
                {importing ? <Loader2 className="w-4 h-4 animate-spin" /> : <UploadCloud className="w-4 h-4" />}
                استيراد {selectedCount} هاتف
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {phones.map(phone => (
              <div key={phone.id} className={`luxury-card rounded-2xl p-4 border transition-all ${phone.selected ? "border-blue-400/30 bg-blue-400/3" : "border-white/5 opacity-60"}`}>
                <div className="flex items-start gap-4">
                  <button onClick={() => updatePhone(phone.id, "selected", !phone.selected)} className="mt-1 shrink-0">
                    {phone.selected ? <CheckSquare className="w-5 h-5 text-blue-400" /> : <Square className="w-5 h-5 text-gray-600" />}
                  </button>

                  <div className="relative w-16 h-16 shrink-0 rounded-xl overflow-hidden bg-white/5 border border-white/10">
                    {loadingImages.has(phone.id) ? (
                      <div className="w-full h-full flex items-center justify-center">
                        <Loader2 className="w-5 h-5 text-gray-500 animate-spin" />
                      </div>
                    ) : phone.imageUrl ? (
                      <img src={phone.imageUrl} alt={phone.name} className="w-full h-full object-cover" onError={() => updatePhone(phone.id, "imageUrl", "")} />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <Smartphone className="w-7 h-7 text-gray-700" />
                      </div>
                    )}
                  </div>

                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                      <div>
                        <label className="text-gray-600 text-xs mb-1 block">الاسم (EN)</label>
                        <input
                          value={phone.name}
                          onChange={e => updatePhone(phone.id, "name", e.target.value)}
                          className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-white text-sm focus:outline-none focus:border-blue-400/50"
                        />
                      </div>
                      <div>
                        <label className="text-gray-600 text-xs mb-1 block">العلامة التجارية</label>
                        <input
                          value={phone.brand}
                          onChange={e => updatePhone(phone.id, "brand", e.target.value)}
                          className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-white text-sm focus:outline-none focus:border-blue-400/50"
                        />
                      </div>
                      <div>
                        <label className="text-gray-600 text-xs mb-1 block">السعر (د.ع)</label>
                        <input
                          type="number"
                          value={phone.price}
                          onChange={e => updatePhone(phone.id, "price", Number(e.target.value))}
                          className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-white text-sm focus:outline-none focus:border-blue-400/50"
                        />
                      </div>
                      <div>
                        <label className="text-gray-600 text-xs mb-1 block">القسم</label>
                        <select
                          value={phone.categoryId ?? ""}
                          onChange={e => updatePhone(phone.id, "categoryId", Number(e.target.value))}
                          className="w-full bg-zinc-900 border border-white/10 rounded-lg px-3 py-1.5 text-white text-sm focus:outline-none focus:border-blue-400/50"
                        >
                          <option value="">اختر قسم</option>
                          {categories.map(c => (
                            <option key={c.id} value={c.id}>{c.nameAr || c.name}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="text-gray-600 text-xs mb-1 block">الوصف بالعربية</label>
                      <textarea
                        value={phone.descriptionAr}
                        onChange={e => updatePhone(phone.id, "descriptionAr", e.target.value)}
                        rows={2}
                        className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-white text-sm focus:outline-none focus:border-blue-400/50 resize-none"
                      />
                    </div>
                  </div>

                  <div className="flex flex-col gap-2 shrink-0">
                    <button
                      onClick={() => searchImage(phone)}
                      disabled={loadingImages.has(phone.id)}
                      className="w-8 h-8 rounded-lg bg-purple-400/10 hover:bg-purple-400/20 flex items-center justify-center transition-colors disabled:opacity-50"
                      title="بحث عن صورة"
                    >
                      {loadingImages.has(phone.id) ? <Loader2 className="w-4 h-4 text-purple-400 animate-spin" /> : <Search className="w-4 h-4 text-purple-400" />}
                    </button>
                    <button
                      onClick={() => setPhones(prev => prev.filter(p => p.id !== phone.id))}
                      className="w-8 h-8 rounded-lg bg-red-400/10 hover:bg-red-400/20 flex items-center justify-center transition-colors"
                      title="حذف"
                    >
                      <Trash2 className="w-4 h-4 text-red-400" />
                    </button>
                  </div>
                </div>

                {phone.price > 0 && (
                  <div className="mr-9 mt-2 text-xs text-gray-500">
                    السعر: <span className="text-green-400 font-semibold">{formatPrice(phone.price)}</span>
                    {phone.categoryName && <span className="mr-3 text-gray-600">• {phone.categoryName}</span>}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="flex justify-end pt-2">
            <button
              onClick={handleImport}
              disabled={importing || selectedCount === 0}
              className="flex items-center gap-2 px-8 py-3 rounded-xl bg-blue-500 hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold transition-colors"
            >
              {importing ? <Loader2 className="w-5 h-5 animate-spin" /> : <UploadCloud className="w-5 h-5" />}
              استيراد {selectedCount} هاتف للمتجر
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
