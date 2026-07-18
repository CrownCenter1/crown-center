import { useRef, useState, useEffect } from "react";
import { ChevronDown, Check, X } from "lucide-react";

interface Category {
  id: number;
  nameAr: string;
  slug: string;
  icon?: string;
}

interface Props {
  categories?: Category[];
  selectedIds: number[];
  onChange: (ids: number[]) => void;
}

export default function CategoryDropdown({ categories, selectedIds, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const filtered = categories?.filter((c) => c.slug !== "new-arrivals") ?? [];
  const selected = filtered.filter((c) => selectedIds.includes(c.id));

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  function toggle(id: number) {
    if (selectedIds.includes(id)) {
      onChange(selectedIds.filter((x) => x !== id));
    } else {
      onChange([...selectedIds, id]);
    }
  }

  function remove(id: number, e: React.MouseEvent) {
    e.stopPropagation();
    onChange(selectedIds.filter((x) => x !== id));
  }

  return (
    <div ref={ref} className="relative">
      <label className="text-gray-400 text-sm mb-2 block">
        الأقسام * <span className="text-gray-600 text-xs">(الأول المحدد هو القسم الرئيسي)</span>
      </label>

      {/* Trigger */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border text-sm transition-all ${
          open ? "border-amber-400 bg-amber-400/5" : "border-gray-700 hover:border-gray-500"
        }`}
      >
        <span className="flex-1 text-right">
          {selected.length === 0 ? (
            <span className="text-gray-500">اختر الأقسام...</span>
          ) : (
            <span className="flex flex-wrap gap-1.5">
              {selected.map((c, idx) => (
                <span
                  key={c.id}
                  className="inline-flex items-center gap-1 bg-amber-400/15 border border-amber-400/30 text-amber-300 text-xs rounded-lg px-2 py-0.5"
                >
                  {idx === 0 && (
                    <span className="bg-amber-400 text-black text-[9px] font-black rounded px-1 ml-0.5">رئيسي</span>
                  )}
                  {c.nameAr}
                  <button type="button" onClick={(e) => remove(c.id, e)} className="hover:text-white">
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </span>
          )}
        </span>
        <ChevronDown className={`w-4 h-4 text-gray-400 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {/* Dropdown */}
      {open && (
        <div className="absolute top-full mt-1 right-0 left-0 z-50 bg-[#111] border border-gray-700 rounded-xl shadow-xl overflow-hidden">
          {filtered.length === 0 ? (
            <div className="px-4 py-3 text-gray-500 text-sm text-center">لا توجد أقسام</div>
          ) : (
            <div className="max-h-56 overflow-y-auto divide-y divide-gray-800">
              {filtered.map((c) => {
                const isSelected = selectedIds.includes(c.id);
                const isPrimary = selectedIds[0] === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => toggle(c.id)}
                    className={`w-full flex items-center gap-3 px-4 py-3 text-sm text-right transition-colors ${
                      isSelected ? "bg-amber-400/10 text-white" : "text-gray-400 hover:bg-white/5 hover:text-white"
                    }`}
                  >
                    <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 transition-colors ${
                      isSelected ? "border-amber-400 bg-amber-400" : "border-gray-600"
                    }`}>
                      {isSelected && <Check className="w-3 h-3 text-black" strokeWidth={3} />}
                    </div>
                    <span className="flex-1">{c.nameAr}</span>
                    {isPrimary && (
                      <span className="bg-amber-400 text-black text-[9px] font-black rounded px-1.5 py-0.5">رئيسي</span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {selectedIds.length === 0 && (
        <p className="text-red-400/70 text-xs mt-1.5">اختر قسماً واحداً على الأقل</p>
      )}
    </div>
  );
}
