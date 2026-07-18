import { Link } from "wouter";
import { formatPrice } from "@/lib/currency";
import { Package, ChevronLeft, ArrowRight } from "lucide-react";
import { useListOrders } from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";

const STATUS_MAP: Record<string, { label: string; color: string }> = {
  pending: { label: "في الانتظار", color: "text-yellow-400 bg-yellow-400/10 border-yellow-400/30" },
  confirmed: { label: "مؤكد", color: "text-blue-400 bg-blue-400/10 border-blue-400/30" },
  shipped: { label: "تم الشحن", color: "text-purple-400 bg-purple-400/10 border-purple-400/30" },
  delivered: { label: "تم التوصيل", color: "text-green-400 bg-green-400/10 border-green-400/30" },
  cancelled: { label: "ملغي", color: "text-red-400 bg-red-400/10 border-red-400/30" },
};

export default function Orders() {
  const { data: orders, isLoading } = useListOrders();

  if (isLoading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-8 space-y-4">
        {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-32 rounded-2xl" />)}
      </div>
    );
  }

  if (!orders || orders.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-24 text-center">
        <Package className="w-16 h-16 text-gray-600 mx-auto mb-4" />
        <h2 className="text-2xl font-bold text-white mb-2">لا توجد طلبات</h2>
        <p className="text-gray-500 mb-6">لم تقم بأي طلبات بعد</p>
        <Link href="/products">
          <Button className="bg-amber-400 text-black hover:bg-amber-300 font-bold px-8">تسوق الآن</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <div className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href="/account" className="hover:text-amber-400">حسابي</Link>
        <ArrowRight className="w-3 h-3" />
        <span className="text-gray-300">طلباتي</span>
      </div>
      <div className="space-y-4">
        {orders.map((order) => {
          const status = STATUS_MAP[order.status] ?? STATUS_MAP.pending;
          return (
            <Link key={order.id} href={`/orders/${order.id}`}>
              <div className="luxury-card rounded-2xl p-5 hover:border-amber-400/40 transition-all" data-testid={`order-card-${order.id}`}>
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <p className="text-white font-bold">طلب #{order.id}</p>
                    <p className="text-gray-500 text-xs">{new Date(order.createdAt).toLocaleDateString("ar-IQ")}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`text-xs font-semibold px-3 py-1 rounded-full border ${status.color}`}>
                      {status.label}
                    </span>
                    <ChevronLeft className="w-4 h-4 text-gray-600" />
                  </div>
                </div>
                <div className="flex items-center gap-2 overflow-x-auto py-1">
                  {order.items.slice(0, 3).map((item) => (
                    <img key={item.id} src={item.product?.imageUrl ?? ""} alt="" className="w-12 h-12 object-cover rounded-lg shrink-0" onError={(e) => { (e.target as HTMLImageElement).src = "https://placehold.co/48x48/1a1a1a/c9a227?text=p"; }} />
                  ))}
                  {order.items.length > 3 && <span className="text-gray-500 text-sm shrink-0">+{order.items.length - 3}</span>}
                </div>
                <div className="flex justify-between items-center mt-3">
                  <p className="text-gray-500 text-sm">{order.items.length} منتج</p>
                  <p className="text-amber-400 font-bold">{formatPrice(order.total)}</p>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
