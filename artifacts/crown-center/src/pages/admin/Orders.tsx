import { useState, useMemo } from "react";
import { apiFetch } from "@/lib/api";
import { formatPrice } from "@/lib/currency";
import { useAdminListOrders, useUpdateOrderStatus, getAdminListOrdersQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Printer, X, Eye, Ticket, Phone, MapPin, User, CreditCard, CalendarDays, Tag, Search, Hash } from "lucide-react";

const STATUS_MAP: Record<string, { label: string; color: string }> = {
  pending: { label: "في الانتظار", color: "text-yellow-400 bg-yellow-400/10 border-yellow-400/30" },
  confirmed: { label: "مؤكد", color: "text-blue-400 bg-blue-400/10 border-blue-400/30" },
  shipped: { label: "تم الشحن", color: "text-purple-400 bg-purple-400/10 border-purple-400/30" },
  delivered: { label: "تم التوصيل", color: "text-green-400 bg-green-400/10 border-green-400/30" },
  cancelled: { label: "ملغي", color: "text-red-400 bg-red-400/10 border-red-400/30" },
};

type OrderItem = {
  id: number;
  productId: number;
  quantity: number;
  price: number;
  subtotal: number;
  product: { id: number; name: string; nameAr: string; imageUrl: string; price: number; brand: string; categoryName?: string | null } | null;
};

type Order = {
  id: number;
  userId: number;
  total: number;
  status: string;
  paymentMethod: string;
  address: string;
  phone: string;
  notes: string | null;
  cancelReason?: string | null;
  coupon?: { code: string; discountPercent: number } | null;
  createdAt: string;
  items: OrderItem[];
  user: { id: number; name: string; email: string; phone: string | null; address: string | null } | null;
};

function OrderDetailModal({ order, onClose }: { order: Order; onClose: () => void }) {
  const status = STATUS_MAP[order.status] ?? STATUS_MAP.pending;
  const DELIVERY_FEE = 5000;
  const subtotal = order.total;
  const grandTotal = order.total + DELIVERY_FEE;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="luxury-card rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-5 border-b border-gray-800">
          <div>
            <h2 className="text-white font-bold text-lg">تفاصيل الطلب #{order.id}</h2>
            <span className={`text-xs font-semibold px-2 py-0.5 rounded-full border mt-1 inline-block ${status.color}`}>
              {status.label}
            </span>
          </div>
          <button onClick={onClose} className="text-gray-500 hover:text-white transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          <div className="bg-[#111] rounded-xl p-4 space-y-2">
            <p className="text-amber-400 text-xs font-semibold mb-3">معلومات الزبون</p>
            <div className="flex items-center gap-2 text-sm">
              <User className="w-4 h-4 text-gray-500 shrink-0" />
              <span className="text-white">{order.user?.name ?? `مستخدم #${order.userId}`}</span>
            </div>
            <div className="flex items-center gap-2 text-sm">
              <Phone className="w-4 h-4 text-gray-500 shrink-0" />
              <span className="text-white">{order.phone}</span>
            </div>
            <div className="flex items-center gap-2 text-sm">
              <MapPin className="w-4 h-4 text-gray-500 shrink-0" />
              <span className="text-white">{order.address}</span>
            </div>
            <div className="flex items-center gap-2 text-sm">
              <CreditCard className="w-4 h-4 text-gray-500 shrink-0" />
              <span className="text-white">{order.paymentMethod === "cash_on_delivery" ? "دفع عند الاستلام" : "دفع إلكتروني"}</span>
            </div>
            <div className="flex items-center gap-2 text-sm">
              <CalendarDays className="w-4 h-4 text-gray-500 shrink-0" />
              <span className="text-white">{new Date(order.createdAt).toLocaleDateString("ar-IQ")}</span>
            </div>
            {order.notes && (
              <div className="text-sm text-gray-400 border-t border-gray-800 pt-2 mt-2">
                ملاحظات: {order.notes}
              </div>
            )}
          </div>

          <div>
            <p className="text-amber-400 text-xs font-semibold mb-3">المنتجات</p>
            <div className="space-y-3">
              {order.items.map((item) => (
                <div key={item.id} className="flex gap-3 bg-[#111] rounded-xl p-3">
                  <img
                    src={item.product?.imageUrl ?? ""}
                    alt={item.product?.nameAr}
                    className="w-16 h-16 object-cover rounded-lg shrink-0"
                    onError={(e) => { (e.target as HTMLImageElement).src = "https://placehold.co/64x64/1a1a1a/c9a227?text=p"; }}
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-white font-semibold text-sm">{item.product?.nameAr ?? `منتج #${item.productId}`}</p>
                    {item.product?.categoryName && (
                      <div className="flex items-center gap-1 mt-0.5">
                        <Tag className="w-3 h-3 text-amber-400/70" />
                        <span className="text-amber-400/70 text-xs">{item.product.categoryName}</span>
                      </div>
                    )}
                    <p className="text-gray-500 text-xs mt-0.5">{item.product?.brand}</p>
                    <div className="flex items-center justify-between mt-1">
                      <span className="text-gray-400 text-xs">x{item.quantity} × {formatPrice(item.price)}</span>
                      <span className="text-amber-400 font-bold text-sm">{formatPrice(item.subtotal)}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {order.coupon && (
            <div className="flex items-center gap-2 bg-green-400/10 border border-green-400/30 rounded-xl px-4 py-3">
              <Ticket className="w-4 h-4 text-green-400 shrink-0" />
              <span className="text-green-400 font-mono font-bold text-sm">{order.coupon.code}</span>
              <span className="text-green-300 text-sm">— خصم {order.coupon.discountPercent}%</span>
            </div>
          )}

          <div className="bg-[#111] rounded-xl p-4 space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-gray-400">المجموع الفرعي</span>
              <span className="text-white">{formatPrice(subtotal)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-gray-400">رسوم التوصيل</span>
              <span className="text-amber-300">{formatPrice(DELIVERY_FEE)}</span>
            </div>
            {order.coupon && (
              <div className="flex justify-between text-sm">
                <span className="text-green-400">خصم الكوبون ({order.coupon.discountPercent}%)</span>
                <span className="text-green-400">مطبّق</span>
              </div>
            )}
            <div className="flex justify-between font-bold text-base border-t border-gray-700 pt-2 mt-1">
              <span className="text-white">الإجمالي الكلي</span>
              <span className="text-amber-400">{formatPrice(grandTotal)}</span>
            </div>
          </div>

          {order.cancelReason && (
            <div className="bg-red-400/10 border border-red-400/30 rounded-xl p-3 text-sm text-red-400">
              سبب الإلغاء: {order.cancelReason}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function PrintInvoice({ order, onClose }: { order: Order; onClose: () => void }) {
  const handlePrint = () => window.print();
  const DELIVERY_FEE = 5000;
  const subtotal = order.total;
  const grandTotal = order.total + DELIVERY_FEE;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
      <div className="bg-white text-black rounded-xl max-w-md w-full max-h-[90vh] overflow-y-auto" id="invoice-print">
        <div className="p-6">
          <div className="flex justify-between items-start mb-4 print:hidden">
            <Button onClick={handlePrint} className="bg-amber-400 text-black hover:bg-amber-300 font-bold">
              <Printer className="w-4 h-4 ml-2" /> طباعة الفاتورة
            </Button>
            <button onClick={onClose} className="text-gray-500 hover:text-gray-700"><X className="w-5 h-5" /></button>
          </div>

          {/* Store header */}
          <div className="text-center border-b-2 border-amber-400 pb-4 mb-4">
            <h1 className="text-2xl font-black text-amber-600">👑 مركز كراون</h1>
            <p className="text-gray-500 text-xs mt-0.5">المتجر الأول للإلكترونيات الفاخرة في العراق</p>
          </div>

          {/* Invoice number — prominent */}
          <div className="bg-amber-50 border-2 border-amber-300 rounded-xl px-4 py-3 mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Hash className="w-5 h-5 text-amber-600" />
              <span className="text-amber-800 font-bold text-sm">رقم الطلبية</span>
            </div>
            <span className="text-amber-700 font-black text-2xl tracking-wide">#{order.id}</span>
          </div>

          {/* Order info */}
          <div className="mb-4">
            <div className="grid grid-cols-2 gap-y-2 text-sm">
              <span className="text-gray-500">التاريخ:</span>
              <span className="font-medium">{new Date(order.createdAt).toLocaleDateString("ar-IQ")}</span>
              <span className="text-gray-500">اسم العميل:</span>
              <span className="font-semibold">{order.user?.name ?? `مستخدم #${order.userId}`}</span>
              <span className="text-gray-500">العنوان:</span>
              <span>{order.address}</span>
              <span className="text-gray-500">رقم الهاتف:</span>
              <span className="font-medium">{order.phone}</span>
              <span className="text-gray-500">طريقة الدفع:</span>
              <span>{order.paymentMethod === "cash_on_delivery" ? "الدفع عند الاستلام" : "دفع إلكتروني"}</span>
              <span className="text-gray-500">الحالة:</span>
              <span className="font-semibold text-amber-600">{STATUS_MAP[order.status]?.label ?? order.status}</span>
            </div>
          </div>

          {/* Products table */}
          <table className="w-full text-sm mb-4 border-collapse">
            <thead>
              <tr className="border-b-2 border-gray-300 bg-gray-50">
                <th className="text-right py-2 px-1 font-semibold">المنتج</th>
                <th className="text-center py-2 px-1 font-semibold">الكمية</th>
                <th className="text-center py-2 px-1 font-semibold">سعر الوحدة</th>
                <th className="text-left py-2 px-1 font-semibold">الإجمالي</th>
              </tr>
            </thead>
            <tbody>
              {order.items.map((item) => (
                <tr key={item.id} className="border-b border-gray-100">
                  <td className="py-2 px-1">{item.product?.nameAr ?? `منتج #${item.productId}`}</td>
                  <td className="text-center py-2 px-1">{item.quantity}</td>
                  <td className="text-center py-2 px-1">{formatPrice(item.price)}</td>
                  <td className="text-left py-2 px-1 font-semibold">{formatPrice(item.subtotal)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Totals */}
          <div className="border-t-2 border-gray-300 pt-3 space-y-1.5">
            <div className="flex justify-between text-sm text-gray-600">
              <span>المجموع الفرعي</span>
              <span>{formatPrice(subtotal)}</span>
            </div>
            <div className="flex justify-between text-sm text-gray-600">
              <span>رسوم التوصيل (جميع محافظات العراق)</span>
              <span>{formatPrice(DELIVERY_FEE)}</span>
            </div>
            {order.coupon && (
              <div className="flex justify-between text-sm text-green-600">
                <span>خصم الكوبون ({order.coupon.code} — {order.coupon.discountPercent}%)</span>
                <span>مطبّق</span>
              </div>
            )}
            <div className="flex justify-between font-black text-lg border-t-2 border-amber-300 pt-2 mt-1">
              <span>الإجمالي الكلي</span>
              <span className="text-amber-600">{formatPrice(grandTotal)}</span>
            </div>
          </div>

          {/* Footer */}
          <div className="mt-5 text-center text-gray-400 text-xs border-t pt-3 space-y-0.5">
            <p className="font-semibold text-gray-600">شكراً لتسوقكم من مركز كراون</p>
            <p>واتساب: 07758967361 | crowncenter.net</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function CancelReasonDialog({ orderId, onConfirm, onClose }: { orderId: number; onConfirm: (reason: string) => void; onClose: () => void }) {
  const [reason, setReason] = useState("");
  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
      <div className="luxury-card rounded-2xl p-6 max-w-md w-full">
        <h3 className="text-white font-bold text-lg mb-2">إلغاء الطلب #{orderId}</h3>
        <p className="text-gray-400 text-sm mb-4">اكتب سبب الإلغاء ليصل إلى الزبون</p>
        <Textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="مثال: المنتج غير متوفر حالياً..."
          rows={4}
          className="bg-[#111] border-gray-700 text-white focus:border-red-400 resize-none mb-4"
        />
        <div className="flex gap-3">
          <Button onClick={() => onConfirm(reason)} disabled={!reason.trim()} className="bg-red-500 text-white hover:bg-red-400 font-bold flex-1">
            تأكيد الإلغاء
          </Button>
          <Button variant="ghost" onClick={onClose} className="text-gray-400 flex-1">إلغاء</Button>
        </div>
      </div>
    </div>
  );
}

export default function AdminOrders() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: orders, isLoading } = useAdminListOrders();
  const updateStatus = useUpdateOrderStatus({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getAdminListOrdersQueryKey() });
        toast({ title: "تم تحديث حالة الطلب" });
      },
    },
  });

  const [cancelDialog, setCancelDialog] = useState<number | null>(null);
  const [pendingCancel, setPendingCancel] = useState<{ id: number; phone: string } | null>(null);
  const [printOrder, setPrintOrder] = useState<Order | null>(null);
  const [detailOrder, setDetailOrder] = useState<Order | null>(null);
  const [searchId, setSearchId] = useState("");

  const filteredOrders = useMemo(() => {
    const all = (orders as Order[] | undefined) ?? [];
    if (!searchId.trim()) return all;
    const q = searchId.trim().replace(/^#/, "");
    return all.filter((o) => String(o.id).includes(q));
  }, [orders, searchId]);

  const handleStatusChange = (orderId: number, val: string, orderPhone: string) => {
    if (val === "cancelled") {
      setCancelDialog(orderId);
      setPendingCancel({ id: orderId, phone: orderPhone });
    } else {
      updateStatus.mutate({ id: orderId, data: { status: val as "pending" | "confirmed" | "shipped" | "delivered" | "cancelled" } });
    }
  };

  const confirmCancel = async (reason: string) => {
    if (!pendingCancel) return;
    const { id, phone } = pendingCancel;
    try {
      const token = localStorage.getItem("auth_token") ?? "";
      const res = await apiFetch(`/api/admin/orders/${id}/status`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: token },
        body: JSON.stringify({ status: "cancelled", cancelReason: reason }),
      });
      if (!res.ok) throw new Error("فشل التحديث");
      await queryClient.invalidateQueries({ queryKey: getAdminListOrdersQueryKey() });
      toast({ title: "تم إلغاء الطلب" });
      setCancelDialog(null);
      setPendingCancel(null);
      const digits = phone.replace(/\D/g, "");
      const normalized = digits.startsWith("964") ? digits : digits.startsWith("0") ? "964" + digits.slice(1) : "964" + digits;
      const msg = encodeURIComponent(`مرحباً، نأسف لإبلاغك بأنه تم إلغاء طلبك #${id} من مركز كراون.\nسبب الإلغاء: ${reason}\nللاستفسار: 07758967361`);
      const a = document.createElement("a");
      a.href = `https://wa.me/${normalized}?text=${msg}`;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch {
      toast({ title: "حدث خطأ", description: "تعذر إلغاء الطلب", variant: "destructive" });
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <h1 className="text-2xl font-bold text-white">إدارة الطلبات</h1>

        {/* Search by order number */}
        <div className="relative w-full sm:w-72">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500 pointer-events-none" />
          <Input
            value={searchId}
            onChange={(e) => setSearchId(e.target.value)}
            placeholder="ابحث برقم الطلبية..."
            className="bg-[#111] border-gray-700 text-white focus:border-amber-400 pr-9 text-sm"
          />
          {searchId && (
            <button
              onClick={() => setSearchId("")}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {cancelDialog !== null && (
        <CancelReasonDialog
          orderId={cancelDialog}
          onConfirm={confirmCancel}
          onClose={() => { setCancelDialog(null); setPendingCancel(null); }}
        />
      )}

      {printOrder && <PrintInvoice order={printOrder} onClose={() => setPrintOrder(null)} />}
      {detailOrder && <OrderDetailModal order={detailOrder} onClose={() => setDetailOrder(null)} />}

      {/* Search result badge */}
      {searchId.trim() && (
        <div className="mb-4 flex items-center gap-2">
          <span className="text-gray-400 text-sm">
            نتائج البحث عن <span className="text-amber-400 font-bold">#{searchId.replace(/^#/, "")}</span>:
          </span>
          <span className="text-white font-semibold text-sm">{filteredOrders.length} طلب</span>
        </div>
      )}

      {isLoading ? (
        <div className="space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-xl" />)}</div>
      ) : (
        <div className="luxury-card rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px]">
              <thead>
                <tr className="border-b border-gray-800">
                  <th className="text-right text-gray-400 text-sm font-semibold p-4">الطلب</th>
                  <th className="text-right text-gray-400 text-sm font-semibold p-4 hidden md:table-cell">العميل</th>
                  <th className="text-right text-gray-400 text-sm font-semibold p-4">الإجمالي</th>
                  <th className="text-right text-gray-400 text-sm font-semibold p-4">الحالة</th>
                  <th className="text-right text-gray-400 text-sm font-semibold p-4 hidden md:table-cell">التاريخ</th>
                  <th className="text-right text-gray-400 text-sm font-semibold p-4">إجراءات</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.map((order) => {
                  const status = STATUS_MAP[order.status] ?? STATUS_MAP.pending;
                  return (
                    <tr key={order.id} className="border-b border-gray-800/50 hover:bg-[#111] transition-colors" data-testid={`admin-order-row-${order.id}`}>
                      <td className="p-4">
                        <p className="text-white font-bold">#{order.id}</p>
                        <p className="text-gray-500 text-xs">{order.items.length} منتج</p>
                        {order.cancelReason && (
                          <p className="text-red-400 text-xs mt-1 max-w-[100px] truncate" title={order.cancelReason}>سبب: {order.cancelReason}</p>
                        )}
                      </td>
                      <td className="p-4 hidden md:table-cell">
                        <p className="text-white text-sm">{order.user?.name ?? `مستخدم #${order.userId}`}</p>
                        <p className="text-gray-500 text-xs">{order.phone}</p>
                      </td>
                      <td className="p-4">
                        <span className="text-amber-400 font-bold">{formatPrice(order.total)}</span>
                      </td>
                      <td className="p-4">
                        <Select value={order.status} onValueChange={(val) => handleStatusChange(order.id, val, order.phone)}>
                          <SelectTrigger className={`text-xs border rounded-lg h-8 w-36 ${status.color}`}>
                            <SelectValue>{status.label}</SelectValue>
                          </SelectTrigger>
                          <SelectContent className="bg-[#111] border-gray-700">
                            {Object.entries(STATUS_MAP).map(([key, val]) => (
                              <SelectItem key={key} value={key} className="text-sm">{val.label}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </td>
                      <td className="p-4 hidden md:table-cell">
                        <span className="text-gray-500 text-xs">{new Date(order.createdAt).toLocaleDateString("ar-IQ")}</span>
                      </td>
                      <td className="p-4">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => setDetailOrder(order)}
                            className="text-gray-400 hover:text-amber-400 transition-colors"
                            title="تفاصيل الطلب"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setPrintOrder(order)}
                            className="text-gray-400 hover:text-amber-400 transition-colors"
                            title="طباعة الفاتورة"
                          >
                            <Printer className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {filteredOrders.length === 0 && (
              <div className="text-center py-12 text-gray-500">
                {searchId.trim() ? `لا توجد طلبية برقم #${searchId.replace(/^#/, "")}` : "لا توجد طلبات"}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
