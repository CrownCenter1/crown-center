import { useRoute, Link } from "wouter";
import { formatPrice } from "@/lib/currency";
import { ArrowRight, Package } from "lucide-react";
import { useGetOrder, getGetOrderQueryKey } from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";

const STATUS_MAP: Record<string, { label: string; color: string }> = {
  pending: { label: "في الانتظار", color: "text-yellow-400 bg-yellow-400/10 border-yellow-400/30" },
  confirmed: { label: "مؤكد", color: "text-blue-400 bg-blue-400/10 border-blue-400/30" },
  shipped: { label: "تم الشحن", color: "text-purple-400 bg-purple-400/10 border-purple-400/30" },
  delivered: { label: "تم التوصيل", color: "text-green-400 bg-green-400/10 border-green-400/30" },
  cancelled: { label: "ملغي", color: "text-red-400 bg-red-400/10 border-red-400/30" },
};

const DELIVERY_FEE = 5000;

export default function OrderDetail() {
  const [, params] = useRoute("/orders/:id");
  const id = parseInt(params?.id ?? "0");
  const { data: order, isLoading } = useGetOrder(id, { query: { enabled: !!id, queryKey: getGetOrderQueryKey(id) } });

  if (isLoading) return <div className="max-w-3xl mx-auto px-4 py-8 space-y-4">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}</div>;
  if (!order) return <div className="text-center py-24 text-gray-500">الطلب غير موجود</div>;

  const status = STATUS_MAP[order.status] ?? STATUS_MAP.pending;

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <div className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href="/orders" className="hover:text-amber-400">طلباتي</Link>
        <ArrowRight className="w-3 h-3" />
        <span className="text-gray-300">طلب #{order.id}</span>
      </div>

      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-white">طلب #{order.id}</h1>
        <span className={`text-sm font-semibold px-4 py-1.5 rounded-full border ${status.color}`}>
          {status.label}
        </span>
      </div>

      <div className="grid gap-4">
        <div className="luxury-card rounded-2xl p-5">
          <h3 className="text-white font-bold mb-4">المنتجات</h3>
          <div className="space-y-4">
            {order.items.map((item) => (
              <div key={item.id} className="flex gap-4 items-center">
                <img src={item.product?.imageUrl ?? ""} alt="" className="w-16 h-16 object-cover rounded-xl" onError={(e) => { (e.target as HTMLImageElement).src = "https://placehold.co/64x64/1a1a1a/c9a227?text=p"; }} />
                <div className="flex-1">
                  <p className="text-white font-semibold text-sm">{item.product?.nameAr}</p>
                  <p className="text-gray-500 text-xs">x{item.quantity} — {formatPrice(item.price)}</p>
                </div>
                <p className="text-amber-400 font-bold">{formatPrice(item.subtotal)}</p>
              </div>
            ))}
          </div>
          <div className="border-t border-gray-700 mt-4 pt-4 space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-gray-400">المجموع الفرعي</span>
              <span className="text-white">{formatPrice(order.total)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-400">رسوم التوصيل</span>
              <span className="text-amber-300">{formatPrice(DELIVERY_FEE)}</span>
            </div>
            <div className="flex justify-between pt-2 border-t border-gray-700">
              <span className="text-white font-bold">الإجمالي الكلي</span>
              <span className="text-amber-400 font-bold text-xl">{formatPrice(order.total + DELIVERY_FEE)}</span>
            </div>
          </div>
        </div>

        <div className="luxury-card rounded-2xl p-5">
          <h3 className="text-white font-bold mb-3">تفاصيل التوصيل</h3>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between"><span className="text-gray-400">العنوان:</span><span className="text-white">{order.address}</span></div>
            <div className="flex justify-between"><span className="text-gray-400">الهاتف:</span><span className="text-white">{order.phone}</span></div>
            <div className="flex justify-between"><span className="text-gray-400">طريقة الدفع:</span><span className="text-white">{order.paymentMethod === "cash_on_delivery" ? "دفع عند الاستلام" : "دفع إلكتروني"}</span></div>
            <div className="flex justify-between"><span className="text-gray-400">تاريخ الطلب:</span><span className="text-white">{new Date(order.createdAt).toLocaleDateString("ar-IQ")}</span></div>
            {order.notes && <div className="flex justify-between"><span className="text-gray-400">ملاحظات:</span><span className="text-white">{order.notes}</span></div>}
          </div>
        </div>
      </div>
    </div>
  );
}
