import { useState } from "react";
import { formatPrice } from "@/lib/currency";
import { Link } from "wouter";
import { Plus, Edit, Trash2, Search, CheckSquare, Square, Trash, RefreshCw } from "lucide-react";
import { useListProducts, useDeleteProduct, useBulkDeleteProducts, useRefreshProductImage, getListProductsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

function isPlaceholderImage(url: string | null | undefined): boolean {
  if (!url) return true;
  return url.includes("placehold") || url.includes("No+Image") || url.includes("no-image") || url === "";
}

function RefreshImageButton({ productId, onSuccess }: { productId: number; onSuccess: (url: string) => void }) {
  const { toast } = useToast();
  const refresh = useRefreshProductImage({
    mutation: {
      onSuccess: (data) => {
        onSuccess(data.imageUrl);
        toast({ title: "تم جلب الصورة بنجاح" });
      },
      onError: () => {
        toast({ title: "لم يتم العثور على صورة", variant: "destructive" });
      },
    },
  });

  return (
    <button
      title="جلب صورة جديدة"
      disabled={refresh.isPending}
      onClick={() => refresh.mutate({ id: productId })}
      className="mt-1 flex items-center gap-1 text-[10px] text-amber-400 hover:text-amber-300 disabled:opacity-50 transition-colors"
    >
      <RefreshCw className={`w-2.5 h-2.5 ${refresh.isPending ? "animate-spin" : ""}`} />
      {refresh.isPending ? "جاري..." : "جلب صورة"}
    </button>
  );
}

export default function AdminProducts() {
  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [localImages, setLocalImages] = useState<Record<number, string>>({});
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: products, isLoading } = useListProducts({ search: search || undefined });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: getListProductsQueryKey() });

  const deleteProduct = useDeleteProduct({ mutation: { onSuccess: () => { invalidate(); toast({ title: "تم حذف المنتج" }); } } });
  const bulkDelete = useBulkDeleteProducts({ mutation: { onSuccess: (data) => { invalidate(); setSelectedIds(new Set()); toast({ title: `تم حذف ${data.deleted} منتج` }); } } });

  const handleDelete = (id: number, name: string) => {
    if (confirm(`هل أنت متأكد من حذف "${name}"؟`)) {
      deleteProduct.mutate({ id });
    }
  };

  const handleBulkDelete = () => {
    const count = selectedIds.size;
    if (count === 0) return;
    if (confirm(`هل أنت متأكد من حذف ${count} منتج؟ لا يمكن التراجع عن هذه العملية.`)) {
      bulkDelete.mutate({ data: { ids: [...selectedIds] } });
    }
  };

  const allIds = products?.map(p => p.id) ?? [];
  const allSelected = allIds.length > 0 && allIds.every(id => selectedIds.has(id));
  const someSelected = selectedIds.size > 0;

  const toggleAll = () => {
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(allIds));
    }
  };

  const toggleOne = (id: number) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-white">إدارة المنتجات</h1>
        <Link href="/admin/products/new">
          <Button className="bg-amber-400 text-black hover:bg-amber-300 font-bold" data-testid="button-add-product">
            <Plus className="w-4 h-4 ml-1" /> إضافة منتج
          </Button>
        </Link>
      </div>

      <div className="relative mb-4">
        <Input
          placeholder="بحث في المنتجات..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="bg-[#111] border-gray-700 text-white pr-10 focus:border-amber-400"
        />
        <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
      </div>

      {/* Bulk action bar */}
      {someSelected && (
        <div className="flex items-center justify-between mb-3 px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/30">
          <span className="text-red-400 text-sm font-medium">
            تم تحديد {selectedIds.size} منتج
          </span>
          <Button
            size="sm"
            onClick={handleBulkDelete}
            disabled={bulkDelete.isPending}
            className="bg-red-600 hover:bg-red-700 text-white gap-2"
          >
            <Trash className="w-4 h-4" />
            {bulkDelete.isPending ? "جارٍ الحذف..." : `حذف ${selectedIds.size} منتج`}
          </Button>
        </div>
      )}

      {isLoading ? (
        <div className="space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-16 rounded-xl" />)}</div>
      ) : (
        <div className="luxury-card rounded-2xl overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-800">
                <th className="p-4 w-10">
                  <button
                    onClick={toggleAll}
                    className="text-gray-400 hover:text-amber-400 transition-colors"
                    title="تحديد الكل"
                  >
                    {allSelected ? <CheckSquare className="w-4 h-4 text-amber-400" /> : <Square className="w-4 h-4" />}
                  </button>
                </th>
                <th className="text-right text-gray-400 text-sm font-semibold p-4">المنتج</th>
                <th className="text-right text-gray-400 text-sm font-semibold p-4 hidden md:table-cell">القسم</th>
                <th className="text-right text-gray-400 text-sm font-semibold p-4">السعر</th>
                <th className="text-right text-gray-400 text-sm font-semibold p-4 hidden md:table-cell">المخزون</th>
                <th className="text-right text-gray-400 text-sm font-semibold p-4">الإجراءات</th>
              </tr>
            </thead>
            <tbody>
              {products?.map((p) => {
                const isSelected = selectedIds.has(p.id);
                const displayImage = localImages[p.id] ?? p.imageUrl;
                const noImage = isPlaceholderImage(displayImage);
                return (
                  <tr
                    key={p.id}
                    className={`border-b border-gray-800/50 hover:bg-[#111] transition-colors cursor-pointer ${isSelected ? "bg-amber-400/5" : ""}`}
                    data-testid={`admin-product-row-${p.id}`}
                  >
                    <td className="p-4 w-10" onClick={() => toggleOne(p.id)}>
                      {isSelected
                        ? <CheckSquare className="w-4 h-4 text-amber-400" />
                        : <Square className="w-4 h-4 text-gray-600" />}
                    </td>
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <div className="flex flex-col items-center shrink-0">
                          <img
                            src={displayImage ?? undefined}
                            alt={p.nameAr}
                            className="w-10 h-10 object-cover rounded-lg"
                            onError={(e) => { (e.target as HTMLImageElement).src = "https://placehold.co/40x40/1a1a1a/c9a227?text=p"; }}
                          />
                          {noImage && (
                            <RefreshImageButton
                              productId={p.id}
                              onSuccess={(url) => setLocalImages(prev => ({ ...prev, [p.id]: url }))}
                            />
                          )}
                        </div>
                        <div>
                          <p className="text-white text-sm font-semibold line-clamp-1">{p.nameAr}</p>
                          <p className="text-gray-500 text-xs">{p.brand}</p>
                        </div>
                      </div>
                    </td>
                    <td className="p-4 hidden md:table-cell">
                      <span className="text-gray-400 text-sm">{p.category?.nameAr ?? "-"}</span>
                    </td>
                    <td className="p-4">
                      <span className="text-amber-400 font-semibold text-sm">{formatPrice(p.price)}</span>
                    </td>
                    <td className="p-4 hidden md:table-cell">
                      <span className={`text-sm font-semibold ${p.stock > 5 ? "text-green-400" : p.stock > 0 ? "text-yellow-400" : "text-red-400"}`}>{p.stock.toLocaleString("en-US")}</span>
                    </td>
                    <td className="p-4">
                      <div className="flex gap-2">
                        <Link href={`/admin/products/${p.id}/edit`}>
                          <Button size="icon" variant="ghost" className="text-blue-400 hover:text-blue-300 hover:bg-blue-400/10 h-8 w-8">
                            <Edit className="w-3.5 h-3.5" />
                          </Button>
                        </Link>
                        <Button size="icon" variant="ghost" className="text-red-400 hover:text-red-300 hover:bg-red-400/10 h-8 w-8" onClick={() => handleDelete(p.id, p.nameAr)} data-testid={`button-delete-product-${p.id}`}>
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {products?.length === 0 && (
            <div className="text-center py-12 text-gray-500">لا توجد منتجات</div>
          )}
        </div>
      )}
    </div>
  );
}
