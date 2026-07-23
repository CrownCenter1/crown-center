import { useState, useRef, useEffect, useCallback } from "react";
import { Link } from "wouter";
import { Plus, Trash2, Eye, EyeOff, ArrowUp, ArrowDown, Save, X, Image, Pencil } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import ImageUpload from "@/components/ImageUpload";
import { apiFetch } from "@/lib/api";

interface Banner {
  id: number;
  title: string;
  subtitle: string;
  ctaText: string;
  ctaHref: string;
  imageUrl: string;
  sortOrder: number;
  isActive: boolean;
}

const API = "/api/banners";
const LONG_PRESS_MS = 500;

async function fetchBanners(): Promise<Banner[]> {
  const res = await apiFetch(`${API}/all`);
  return res.json();
}

const emptyForm = { imageUrl: "", isActive: true };

// ── Long-press hook ──────────────────────────────────────────────
function useLongPress(onLongPress: () => void, ms = LONG_PRESS_MS) {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const firedRef = useRef(false);

  const start = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    // prevent context menu on long-press on mobile
    e.preventDefault();
    firedRef.current = false;
    timerRef.current = setTimeout(() => {
      firedRef.current = true;
      onLongPress();
    }, ms);
  }, [onLongPress, ms]);

  const cancel = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
  }, []);

  // returns true if we should suppress the click (long press already fired)
  const wasFired = useCallback(() => firedRef.current, []);

  return { start, cancel, wasFired };
}

export default function AdminBanners() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const { data: banners = [], isLoading } = useQuery({ queryKey: ["admin-banners"], queryFn: fetchBanners });

  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [editingBanner, setEditingBanner] = useState<Banner | null>(null);

  // which banner id has the action overlay open
  const [activeBannerId, setActiveBannerId] = useState<number | null>(null);

  const invalidate = () => qc.invalidateQueries({ queryKey: ["admin-banners"] });

  // close overlay when clicking outside
  useEffect(() => {
    if (activeBannerId === null) return;
    const handler = () => setActiveBannerId(null);
    document.addEventListener("pointerdown", handler);
    return () => document.removeEventListener("pointerdown", handler);
  }, [activeBannerId]);

  // ── Mutations ────────────────────────────────────────────────────
  const createMutation = useMutation({
    mutationFn: async (data: typeof emptyForm & { sortOrder: number }) => {
      const res = await apiFetch(API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: " ", subtitle: " ", ctaText: " ", ctaHref: "/products",
          imageUrl: data.imageUrl, sortOrder: data.sortOrder, isActive: data.isActive,
        }),
      });
      return res.json();
    },
    onSuccess: () => { invalidate(); resetForm(); toast({ title: "تمت إضافة الصورة" }); },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data, existing }: { id: number; data: typeof emptyForm; existing: Banner }) => {
      const res = await apiFetch(`${API}/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...existing, imageUrl: data.imageUrl, isActive: data.isActive }),
      });
      return res.json();
    },
    onSuccess: () => { invalidate(); resetForm(); toast({ title: "تم تحديث الصورة" }); },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiFetch(`${API}/${id}`, { method: "DELETE" });
    },
    onSuccess: () => { invalidate(); setActiveBannerId(null); toast({ title: "تم الحذف" }); },
  });

  const toggleMutation = useMutation({
    mutationFn: async (banner: Banner) => {
      const res = await apiFetch(`${API}/${banner.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...banner, isActive: !banner.isActive }),
      });
      return res.json();
    },
    onSuccess: () => { invalidate(); setActiveBannerId(null); },
  });

  const reorderMutation = useMutation({
    mutationFn: async ({ id, newOrder, data }: { id: number; newOrder: number; data: Banner }) => {
      const res = await apiFetch(`${API}/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, sortOrder: newOrder }),
      });
      return res.json();
    },
    onSuccess: () => invalidate(),
  });

  // ── Helpers ──────────────────────────────────────────────────────
  function resetForm() {
    setForm(emptyForm);
    setEditId(null);
    setEditingBanner(null);
    setShowForm(false);
  }

  function startEdit(b: Banner) {
    setForm({ imageUrl: b.imageUrl, isActive: b.isActive });
    setEditId(b.id);
    setEditingBanner(b);
    setActiveBannerId(null);
    setShowForm(true);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.imageUrl) return;
    if (editId !== null && editingBanner) {
      updateMutation.mutate({ id: editId, data: form, existing: editingBanner });
    } else {
      createMutation.mutate({ ...form, sortOrder: banners.length });
    }
  }

  function moveUp(idx: number) {
    if (idx === 0) return;
    const curr = banners[idx], prev = banners[idx - 1];
    reorderMutation.mutate({ id: curr.id, newOrder: prev.sortOrder, data: curr });
    reorderMutation.mutate({ id: prev.id, newOrder: curr.sortOrder, data: prev });
  }

  function moveDown(idx: number) {
    if (idx === banners.length - 1) return;
    const curr = banners[idx], next = banners[idx + 1];
    reorderMutation.mutate({ id: curr.id, newOrder: next.sortOrder, data: curr });
    reorderMutation.mutate({ id: next.id, newOrder: curr.sortOrder, data: next });
  }

  const isPending = createMutation.isPending || updateMutation.isPending;

  // ── Render ───────────────────────────────────────────────────────
  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Link href="/admin" className="text-gray-500 text-sm hover:text-amber-400">لوحة التحكم</Link>
            <span className="text-gray-600">/</span>
            <span className="text-white text-sm">البنرات الرئيسية</span>
          </div>
          <h1 className="text-2xl font-bold text-white">صور البنر الرئيسي</h1>
          <p className="text-gray-500 text-sm mt-1">اضغط مطولاً على أي صورة لتظهر خيارات التعديل</p>
        </div>
        <button
          onClick={() => { resetForm(); setShowForm(true); }}
          className="flex items-center gap-2 px-4 py-2 bg-amber-400 text-black font-bold rounded-xl hover:bg-amber-300 transition-colors"
        >
          <Plus className="w-4 h-4" />
          إضافة صورة
        </button>
      </div>

      {/* Add / Edit Form */}
      {showForm && (
        <div className="luxury-card rounded-2xl p-6 mb-6 border border-amber-400/30">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-white font-bold text-lg">{editId ? "تعديل الصورة" : "إضافة صورة جديدة"}</h2>
            <button onClick={resetForm} className="text-gray-500 hover:text-white"><X className="w-5 h-5" /></button>
          </div>
          <form onSubmit={handleSubmit} className="space-y-4">
            <ImageUpload
              value={form.imageUrl}
              onChange={(url) => setForm(f => ({ ...f, imageUrl: url }))}
              label="صورة البنر"
              required
            />
            <div className="flex items-center gap-3">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={e => setForm(f => ({ ...f, isActive: e.target.checked }))}
                  className="w-4 h-4 accent-amber-400"
                />
                <span className="text-gray-300 text-sm">تفعيل (تظهر على الموقع)</span>
              </label>
            </div>
            <div className="flex gap-3 pt-2">
              <button
                type="submit"
                disabled={isPending || !form.imageUrl}
                className="flex items-center gap-2 px-5 py-2.5 bg-amber-400 text-black font-bold rounded-xl hover:bg-amber-300 disabled:opacity-50 transition-colors"
              >
                <Save className="w-4 h-4" />
                {isPending ? "جاري الحفظ..." : "حفظ"}
              </button>
              <button type="button" onClick={resetForm} className="px-4 py-2.5 text-gray-400 border border-gray-700 rounded-xl hover:text-white transition-colors text-sm">
                إلغاء
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Banners Grid */}
      {isLoading ? (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-40 bg-[#111] rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : banners.length === 0 ? (
        <div className="luxury-card rounded-2xl p-16 text-center">
          <Image className="w-14 h-14 text-gray-700 mx-auto mb-3" />
          <p className="text-gray-500 font-semibold">لا توجد صور بعد</p>
          <p className="text-gray-600 text-sm mt-1">اضغط "إضافة صورة" للبدء</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          {banners.map((banner, idx) => (
            <BannerCard
              key={banner.id}
              banner={banner}
              idx={idx}
              total={banners.length}
              isActive={activeBannerId === banner.id}
              onLongPress={() => setActiveBannerId(banner.id)}
              onDismiss={() => setActiveBannerId(null)}
              onEdit={() => startEdit(banner)}
              onToggle={() => toggleMutation.mutate(banner)}
              onDelete={() => { if (confirm("حذف هذه الصورة؟")) deleteMutation.mutate(banner.id); }}
              onMoveUp={() => moveUp(idx)}
              onMoveDown={() => moveDown(idx)}
            />
          ))}
        </div>
      )}

      <p className="text-gray-600 text-xs text-center mt-6">
        اضغط مطولاً على البنر لتظهر خيارات التعديل والحذف والإخفاء
      </p>
    </div>
  );
}

// ── BannerCard ────────────────────────────────────────────────────
interface BannerCardProps {
  banner: Banner;
  idx: number;
  total: number;
  isActive: boolean;
  onLongPress: () => void;
  onDismiss: () => void;
  onEdit: () => void;
  onToggle: () => void;
  onDelete: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
}

function BannerCard({
  banner, idx, total, isActive,
  onLongPress, onDismiss,
  onEdit, onToggle, onDelete,
  onMoveUp, onMoveDown,
}: BannerCardProps) {
  const { start, cancel, wasFired } = useLongPress(onLongPress);

  return (
    <div
      className={`relative rounded-2xl overflow-hidden select-none transition-all duration-200 luxury-card
        ${!banner.isActive ? "opacity-50" : ""}
        ${isActive ? "ring-2 ring-amber-400 scale-[0.98]" : ""}
      `}
      style={{ touchAction: "none" }}
      onMouseDown={start}
      onMouseUp={cancel}
      onMouseLeave={cancel}
      onTouchStart={start}
      onTouchEnd={cancel}
      onTouchCancel={cancel}
      onContextMenu={e => { e.preventDefault(); onLongPress(); }}
      onClick={() => { if (wasFired()) onDismiss(); }}
    >
      {/* Banner image */}
      <img
        src={banner.imageUrl}
        alt={`بنر ${idx + 1}`}
        className="w-full h-40 object-cover pointer-events-none"
        draggable={false}
      />

      {/* Dim overlay when active */}
      {isActive && (
        <div className="absolute inset-0 bg-black/60 backdrop-blur-[2px]" />
      )}

      {/* ── Action overlay (long-press) ── */}
      {isActive && (
        <div
          className="absolute inset-0 flex flex-col items-center justify-center gap-4 z-20"
          onPointerDown={e => e.stopPropagation()}
        >
          <div className="flex items-center gap-4">
            {/* Edit */}
            <ActionBtn
              onClick={() => { onEdit(); onDismiss(); }}
              color="amber"
              label="تعديل الصورة"
            >
              <Pencil className="w-5 h-5" />
            </ActionBtn>

            {/* Toggle visibility */}
            <ActionBtn
              onClick={() => { onToggle(); }}
              color={banner.isActive ? "gray" : "green"}
              label={banner.isActive ? "إخفاء" : "إظهار"}
            >
              {banner.isActive ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
            </ActionBtn>

            {/* Delete */}
            <ActionBtn
              onClick={() => { onDelete(); onDismiss(); }}
              color="red"
              label="حذف"
            >
              <Trash2 className="w-5 h-5" />
            </ActionBtn>
          </div>

          {/* Reorder row */}
          <div className="flex items-center gap-3">
            <button
              onClick={onMoveUp}
              disabled={idx === 0}
              className="p-1.5 bg-white/10 hover:bg-white/20 rounded-lg text-white disabled:opacity-20 transition text-xs flex items-center gap-1"
            >
              <ArrowUp className="w-3.5 h-3.5" />
              <span>للأمام</span>
            </button>
            <button
              onClick={onMoveDown}
              disabled={idx === total - 1}
              className="p-1.5 bg-white/10 hover:bg-white/20 rounded-lg text-white disabled:opacity-20 transition text-xs flex items-center gap-1"
            >
              <ArrowDown className="w-3.5 h-3.5" />
              <span>للخلف</span>
            </button>
          </div>
        </div>
      )}

      {/* Order badge */}
      <div className="absolute top-2 right-2 w-6 h-6 bg-black/70 rounded-full flex items-center justify-center text-amber-400 text-xs font-bold z-10">
        {idx + 1}
      </div>

      {/* Hidden badge */}
      {!banner.isActive && (
        <div className="absolute top-2 left-2 bg-gray-900/90 text-gray-400 text-[10px] px-2 py-0.5 rounded-full z-10 flex items-center gap-1">
          <EyeOff className="w-3 h-3" />
          مخفية
        </div>
      )}

      {/* Long-press hint (subtle, bottom of card) */}
      {!isActive && (
        <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/50 to-transparent py-2 flex justify-center opacity-0 hover:opacity-100 transition-opacity">
          <span className="text-gray-400 text-[10px]">اضغط مطولاً للخيارات</span>
        </div>
      )}
    </div>
  );
}

// ── ActionBtn ─────────────────────────────────────────────────────
const colorMap = {
  amber: "bg-amber-400/90 hover:bg-amber-400 text-black",
  red:   "bg-red-500/80   hover:bg-red-500   text-white",
  green: "bg-green-500/80 hover:bg-green-500 text-white",
  gray:  "bg-white/20     hover:bg-white/30  text-white",
};

function ActionBtn({
  children, onClick, color, label,
}: {
  children: React.ReactNode;
  onClick: () => void;
  color: keyof typeof colorMap;
  label: string;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex flex-col items-center gap-1.5 px-3 py-2.5 rounded-xl transition-all active:scale-95 ${colorMap[color]}`}
      title={label}
    >
      {children}
      <span className="text-[10px] font-semibold whitespace-nowrap">{label}</span>
    </button>
  );
}
