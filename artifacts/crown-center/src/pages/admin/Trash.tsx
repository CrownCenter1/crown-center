import { useState } from "react";
import { formatPrice } from "@/lib/currency";
import { Trash2, RotateCcw, AlertTriangle, CheckSquare, Square, Clock } from "lucide-react";
import { useGetTrashProducts, usePermanentDeleteTrashProduct, useRestoreTrashProduct, useRestoreTrashProductsBulk, useEmptyTrash, getGetTrashProductsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";

const TRASH_DAYS = 7;

function daysLeft(deletedAt: string | null | undefined): number {
  if (!deletedAt) return TRASH_DAYS;
  const expiry = new Date(deletedAt).getTime() + TRASH_DAYS * 24 * 60 * 60 * 1000;
  return Math.max(0, Math.ceil((expiry - Date.now()) / (24 * 60 * 60 * 1000)));
}

function DaysLeftBadge({ deletedAt }: { deletedAt: string | null | undefined }) {
  const days = daysLeft(deletedAt);
  const color = days <= 1 ? "text-red-400 border-red-400/30 bg-red-400/10"
    : days <= 3 ? "text-orange-400 border-orange-400/30 bg-orange-400/10"
    : "text-gray-400 border-gray-700 bg-white/5";
  return (
    <span className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full border ${color}`}>
      <Clock className="w-3 h-3" />
      {days === 0 ? "تنتهي اليوم" : `${days} يوم`}
    </span>
  );
}

export default function AdminTrash() {
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: products, isLoading } = useGetTrashProducts();
  const invalidate = () => queryClient.invalidateQueries({ queryKey: getGetTrashProductsQueryKey() });

  const restore = useRestoreTrashProduct({ mutation: { onSuccess: () => { invalidate(); toast({ title: "تم استرداد المنتج" }); } } });
  const restoreBulk = useRestoreTrashProductsBulk({ mutation: { onSuccess: (d) => { invalidate(); setSelectedIds(new Set()); toast({ title: `تم استرداد ${d.restored} منتج` }); } } });
  const permanentDelete = usePermanentDeleteTrashProduct({ mutation: { onSuccess: () => { invalidate(); toast({ title: "تم الحذف النهائي" }); } } });
  const emptyTrash = useEmptyTrash({ mutation: { onSuccess: (d) => { invalidate(); toast({ title: `تم حذف ${d.purged} منتج منتهي الصلاحية` }); } } });

  const allIds = products?.map(p => p.id) ?? [];
  const allSelected = allIds.length > 0 && allIds.every(id => selectedIds.has(id));
  const someSelected = selectedIds.size > 0;

  const toggleAll = () => setSelectedIds(allSelected ? new Set() : new Set(allIds));
  const toggleOne = (id: number) => setSelectedIds(prev => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  const handleRestoreBulk = () => {
    if (!someSelected) return;
    restoreBulk.mutate({ data: { ids: [...selectedIds] } });
  };

  const handlePermanentDelete = (id: number, name: string) => {
    if (confirm(`حذف نهائي لـ "${name}"؟ لا يمكن التراجع.`)) permanentDelete.mutate({ id });
  };

  const handleEmptyTrash = () => {
    if (confirm("هل تريد حذف جميع المنتجات المنتهية الصلاحية (أكثر من 7 أيام) نهائياً؟")) emptyTrash.mutate();
  };

  const expiredCount = products?.filter(p => daysLeft(p.deletedAt) === 0).length ?? 0;

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <Trash2 className="w-6 h-6 text-red-400" />
            سلة المحذوفات
          </h1>
          <p className="text-gray-500 text-sm mt-1">تُحذف المنتجات نهائياً بعد 7 أيام من تاريخ الحذف</p>
        </div>
        {expiredCount > 0 && (
          <Button
            onClick={handleEmptyTrash}
            disabled={emptyTrash.isPending}
            variant="ghost"
            className="text-red-400 border border-red-400/20 hover:bg-red-400/10 gap-2"
          >
            <Trash2 className="w-4 h-4" />
            {emptyTrash.isPending ? "جارٍ التنظيف..." : `حذف ${expiredCount} منتهي الصلاحية`}
          </Button>
        )}
      </div>

      {/* Bulk action bar */}
      {someSelected && (
        <div className="flex items-center justify-between mb-3 px-4 py-3 rounded-xl bg-amber-400/10 border border-amber-400/30">
          <span className="text-amber-400 text-sm font-medium">تم تحديد {selectedIds.size} منتج</span>
          <Button
            size="sm"
            onClick={handleRestoreBulk}
            disabled={restoreBulk.isPending}
            className="bg-amber-500 hover:bg-amber-600 text-black font-bold gap-2"
          >
            <RotateCcw className="w-4 h-4" />
            {restoreBulk.isPending ? "جارٍ الاسترداد..." : `استرداد ${selectedIds.size} منتج`}
          </Button>
        </div>
      )}

      {/* Info banner */}
      <div className="flex items-start gap-3 px-4 py-3 rounded-xl bg-yellow-400/5 border border-yellow-400/20 mb-4">
        <AlertTriangle className="w-4 h-4 text-yellow-400 mt-0.5 shrink-0" />
        <p className="text-yellow-400/80 text-sm">المنتجات المحذوفة لا تظهر للزبائن. يمكنك استردادها خلال 7 أيام من تاريخ الحذف.</p>
      </div>

      {isLoading ? (
        <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-16 rounded-xl" />)}</div>
      ) : products?.length === 0 ? (
        <div className="luxury-card rounded-2xl p-16 text-center">
          <Trash2 className="w-12 h-12 text-gray-700 mx-auto mb-3" />
          <p className="text-gray-500">سلة المحذوفات فارغة</p>
        </div>
      ) : (
        <div className="luxury-card rounded-2xl overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-800">
                <th className="p-4 w-10">
                  <button onClick={toggleAll} className="text-gray-400 hover:text-amber-400 transition-colors">
                    {allSelected ? <CheckSquare className="w-4 h-4 text-amber-400" /> : <Square className="w-4 h-4" />}
                  </button>
                </th>
                <th className="text-right text-gray-400 text-sm font-semibold p-4">المنتج</th>
                <th className="text-right text-gray-400 text-sm font-semibold p-4">السعر</th>
                <th className="text-right text-gray-400 text-sm font-semibold p-4 hidden md:table-cell">تاريخ الحذف</th>
                <th className="text-right text-gray-400 text-sm font-semibold p-4">المتبقي</th>
                <th className="text-right text-gray-400 text-sm font-semibold p-4">الإجراءات</th>
              </tr>
            </thead>
            <tbody>
              {products?.map((p) => {
                const isSelected = selectedIds.has(p.id);
                const expired = daysLeft(p.deletedAt) === 0;
                return (
                  <tr
                    key={p.id}
                    className={`border-b border-gray-800/50 transition-colors ${isSelected ? "bg-amber-400/5" : "hover:bg-[#111]"} ${expired ? "opacity-60" : ""}`}
                  >
                    <td className="p-4 w-10 cursor-pointer" onClick={() => toggleOne(p.id)}>
                      {isSelected ? <CheckSquare className="w-4 h-4 text-amber-400" /> : <Square className="w-4 h-4 text-gray-600" />}
                    </td>
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <img
                          src={p.imageUrl}
                          alt={p.nameAr}
                          className="w-10 h-10 object-cover rounded-lg shrink-0 grayscale opacity-70"
                          onError={(e) => { (e.target as HTMLImageElement).src = "https://placehold.co/40x40/1a1a1a/555?text=p"; }}
                        />
                        <div>
                          <p className="text-gray-300 text-sm font-semibold line-clamp-1">{p.nameAr}</p>
                          <p className="text-gray-600 text-xs">{p.brand}</p>
                        </div>
                      </div>
                    </td>
                    <td className="p-4">
                      <span className="text-gray-400 font-semibold text-sm">{formatPrice(p.price)}</span>
                    </td>
                    <td className="p-4 hidden md:table-cell">
                      <span className="text-gray-600 text-xs">
                        {p.deletedAt ? new Date(p.deletedAt).toLocaleDateString("ar-IQ") : "-"}
                      </span>
                    </td>
                    <td className="p-4">
                      <DaysLeftBadge deletedAt={p.deletedAt} />
                    </td>
                    <td className="p-4">
                      <div className="flex gap-2">
                        <Button
                          size="icon"
                          variant="ghost"
                          disabled={restore.isPending}
                          onClick={() => restore.mutate({ id: p.id })}
                          className="text-green-400 hover:text-green-300 hover:bg-green-400/10 h-8 w-8"
                          title="استرداد"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          disabled={permanentDelete.isPending}
                          onClick={() => handlePermanentDelete(p.id, p.nameAr)}
                          className="text-red-400 hover:text-red-300 hover:bg-red-400/10 h-8 w-8"
                          title="حذف نهائي"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
