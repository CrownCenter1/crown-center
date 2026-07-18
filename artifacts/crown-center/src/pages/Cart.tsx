import { Link, useLocation } from "wouter";
import { formatPrice } from "@/lib/currency";
import { Trash2, Plus, Minus, ShoppingBag, ArrowLeft, Sparkles } from "lucide-react";
import { useGetCart, useUpdateCartItem, useRemoveCartItem, useClearCart, getGetCartQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { usePoints, calcDisplayPoints } from "@/hooks/usePoints";

const DELIVERY_FEE = 5000;

export default function Cart() {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();

  const { data: cart, isLoading } = useGetCart();
  const { data: pointsInfo } = usePoints();
  const updateItem = useUpdateCartItem({ mutation: { onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetCartQueryKey() }) } });
  const removeItem = useRemoveCartItem({ mutation: { onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetCartQueryKey() }) } });
  const clearCart = useClearCart({ mutation: { onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetCartQueryKey() }) } });

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8 space-y-4">
        {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
      </div>
    );
  }

  if (!cart || cart.items.length === 0) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-24 text-center">
        <ShoppingBag className="w-16 h-16 text-gray-600 mx-auto mb-4" />
        <h2 className="text-2xl font-bold text-white mb-2">سلتك فارغة</h2>
        <p className="text-gray-500 mb-6">لم تقم بإضافة أي منتجات بعد</p>
        <Link href="/products">
          <Button className="bg-amber-400 text-black hover:bg-amber-300 font-bold px-8">تصفح المنتجات</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <div className="flex items-center gap-2 text-sm text-gray-500 mb-4">
        <Link href="/" className="hover:text-amber-400">الرئيسية</Link>
        <ArrowLeft className="w-3 h-3" />
        <span className="text-gray-300">سلة المشتريات</span>
      </div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-white">سلة المشتريات</h1>
        <button onClick={() => clearCart.mutate()} className="text-gray-500 text-sm hover:text-red-400 transition-colors">
          مسح السلة
        </button>
      </div>

      <div className="grid md:grid-cols-3 gap-6">
        {/* Items */}
        <div className="md:col-span-2 space-y-3">
          {cart.items.map((item) => (
            <div key={item.id} className="luxury-card rounded-2xl p-4 flex gap-4" data-testid={`cart-item-${item.id}`}>
              <Link href={`/products/${item.productId}`}>
                <img
                  src={item.product.imageUrl}
                  alt={item.product.nameAr}
                  className="w-20 h-20 object-cover rounded-xl"
                  onError={(e) => { (e.target as HTMLImageElement).src = "https://placehold.co/80x80/1a1a1a/c9a227?text=img"; }}
                />
              </Link>
              <div className="flex-1 min-w-0">
                <Link href={`/products/${item.productId}`}>
                  <h3 className="text-white font-semibold text-sm line-clamp-2 hover:text-amber-400">{item.product.nameAr}</h3>
                </Link>
                <p className="text-amber-400 font-bold mt-1">{formatPrice(item.product.price)}</p>
                <div className="flex items-center gap-3 mt-2">
                  <div className="flex items-center border border-gray-700 rounded-lg overflow-hidden">
                    <button onClick={() => updateItem.mutate({ itemId: item.id, data: { quantity: Math.max(1, item.quantity - 1) } })} className="px-2 py-1 text-gray-400 hover:text-white">
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="px-3 py-1 text-white text-sm font-semibold">{item.quantity}</span>
                    <button onClick={() => updateItem.mutate({ itemId: item.id, data: { quantity: item.quantity + 1 } })} className="px-2 py-1 text-gray-400 hover:text-white">
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                  <span className="text-gray-400 text-sm">{formatPrice(item.subtotal)}</span>
                </div>
              </div>
              <button onClick={() => removeItem.mutate({ itemId: item.id })} className="text-gray-600 hover:text-red-400 transition-colors self-start">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>

        {/* Summary */}
        <div>
          <div className="luxury-card rounded-2xl p-5 sticky top-24">
            <h3 className="text-white font-bold text-lg mb-4">ملخص الطلب</h3>
            <div className="space-y-3 mb-5">
              <div className="flex justify-between text-gray-400 text-sm">
                <span>عدد المنتجات</span>
                <span>{cart.itemCount}</span>
              </div>
              <div className="flex justify-between text-gray-400 text-sm">
                <span>المجموع الفرعي</span>
                <span>{formatPrice(cart.total)}</span>
              </div>
              <div className="flex justify-between text-gray-400 text-sm">
                <span>رسوم التوصيل</span>
                <span className="text-amber-300">{formatPrice(DELIVERY_FEE)}</span>
              </div>
              <div className="border-t border-gray-700 pt-3 flex justify-between text-white font-bold">
                <span>الإجمالي الكلي</span>
                <span className="text-amber-400 text-lg">{formatPrice(cart.total + DELIVERY_FEE)}</span>
              </div>
              {/* النقاط المتوقعة عند إكمال هذا الطلب */}
              {pointsInfo?.config.enabled && (() => {
                const earn = calcDisplayPoints(cart.total, pointsInfo.config);
                if (earn <= 0) return null;
                return (
                  <div className="flex items-center gap-2 bg-amber-400/10 border border-amber-400/30 rounded-xl px-3 py-2 mt-2">
                    <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
                    <p className="text-amber-300 text-xs">
                      ستربح <span className="font-bold text-amber-400">{earn.toLocaleString("ar-IQ")} تاج</span> من هذا الطلب
                    </p>
                  </div>
                );
              })()}
            </div>
            <Button
              onClick={() => {
                if (!isAuthenticated) {
                  toast({ title: "يجب تسجيل الدخول أولاً", description: "سجّل دخولك لإتمام الشراء", variant: "destructive" });
                  setLocation("/auth/login");
                  return;
                }
                setLocation("/checkout");
              }}
              className="w-full bg-amber-400 text-black hover:bg-amber-300 font-bold py-3 rounded-xl"
              data-testid="button-checkout"
            >
              إتمام الشراء
            </Button>
            <Link href="/products">
              <Button variant="ghost" className="w-full mt-2 text-gray-400 hover:text-white">
                <ArrowLeft className="w-4 h-4 ml-1" />
                متابعة التسوق
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
