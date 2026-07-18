import { useState, useEffect } from "react";
import { formatPrice } from "@/lib/currency";
import { useLocation } from "wouter";
import { useGetCart, useCreateOrder, useUpdateCurrentUser, getGetCartQueryKey, getGetCurrentUserQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { CreditCard, Truck, CheckCircle, Ticket, X, Check, ArrowRight, Sparkles, MapPin, Phone, BookUser } from "lucide-react";
import { Link } from "wouter";
import { useAuth } from "@/contexts/AuthContext";
import { usePoints, calcDisplayPoints } from "@/hooks/usePoints";
import { apiFetch } from "@/lib/api";

export default function Checkout() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { isAuthenticated, user, login } = useAuth();

  const { data: cart } = useGetCart();
  const { data: pointsInfo } = usePoints();

  const [form, setForm] = useState({
    address: "",
    phone: "",
    notes: "",
    paymentMethod: "cash_on_delivery" as "cash_on_delivery" | "online",
  });

  // هل المستخدم يستخدم بيانات مختلفة عن المحفوظة
  const [saveToProfile, setSaveToProfile] = useState(false);

  // تعبئة تلقائية من الملف الشخصي عند التحميل
  useEffect(() => {
    if (user?.phone || user?.address) {
      setForm(f => ({
        ...f,
        phone: user.phone ?? f.phone,
        address: user.address ?? f.address,
      }));
    }
  }, [user?.phone, user?.address]);

  const savedPhone = user?.phone ?? "";
  const savedAddress = user?.address ?? "";
  const isUsingDifferentData =
    (savedPhone && form.phone !== savedPhone) ||
    (savedAddress && form.address !== savedAddress);

  const updateUserProfile = useUpdateCurrentUser({
    mutation: {
      onSuccess: (data) => {
        login(data, localStorage.getItem("auth_token") ?? "");
        queryClient.invalidateQueries({ queryKey: getGetCurrentUserQueryKey() });
        toast({ title: "تم حفظ بياناتك في ملفك الشخصي" });
      },
    },
  });

  const [couponCode, setCouponCode] = useState("");
  const [couponLoading, setCouponLoading] = useState(false);
  const [appliedCoupon, setAppliedCoupon] = useState<{ id: number; code: string; discountPercent: number } | null>(null);

  // ====== حالة استبدال النقاط ======
  const [pointsInput, setPointsInput] = useState<string>("");
  const [pointsPreview, setPointsPreview] = useState<{ allowedPoints: number; discountIqd: number; reason?: string } | null>(null);
  const [pointsLoading, setPointsLoading] = useState(false);

  const applyCoupon = async () => {
    if (!couponCode.trim()) return;
    setCouponLoading(true);
    try {
      const token = localStorage.getItem("auth_token") ?? "";
      const res = await apiFetch("/api/coupons/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: token },
        body: JSON.stringify({ code: couponCode, cartTotal: cartTotal }),
      });
      const data = await res.json();
      if (!res.ok) { toast({ title: data.error ?? "كوبون غير صالح", variant: "destructive" }); return; }
      setAppliedCoupon(data);
      toast({ title: `تم تطبيق الكوبون! خصم ${data.discountPercent}%`, });
    } catch {
      toast({ title: "حدث خطأ", variant: "destructive" });
    } finally { setCouponLoading(false); }
  };

  const removeCoupon = () => { setAppliedCoupon(null); setCouponCode(""); };

  const DELIVERY_FEE = 5000;
  const cartTotal = cart?.total ?? 0;
  const discount = appliedCoupon ? Math.round(cartTotal * appliedCoupon.discountPercent / 100) : 0;

  // معاينة النقاط من السيرفر (المصدر الموثوق للحسابات)
  const previewPoints = async (points: number) => {
    if (points <= 0) { setPointsPreview(null); return; }
    setPointsLoading(true);
    try {
      const token = localStorage.getItem("auth_token") ?? "";
      const res = await apiFetch("/api/points/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: token },
        body: JSON.stringify({ points }),
      });
      const data = await res.json();
      setPointsPreview({ allowedPoints: data.allowedPoints, discountIqd: data.discountIqd, reason: data.reason });
    } finally { setPointsLoading(false); }
  };

  // تحديث معاينة النقاط عند تغيير الإدخال (debounce بسيط)
  useEffect(() => {
    const v = parseInt(pointsInput) || 0;
    if (v <= 0) { setPointsPreview(null); return; }
    const t = setTimeout(() => previewPoints(v), 300);
    return () => clearTimeout(t);
  }, [pointsInput]);

  const pointsDiscountIqd = pointsPreview?.discountIqd ?? 0;
  const finalTotal = Math.max(0, cartTotal - discount - pointsDiscountIqd) + DELIVERY_FEE;
  const potentialEarn = calcDisplayPoints(Math.max(0, cartTotal - pointsDiscountIqd), pointsInfo?.config);

  const createOrder = useCreateOrder({
    mutation: {
      onSuccess: async (order) => {
        if (appliedCoupon) {
          await apiFetch("/api/coupons/redeem", {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: localStorage.getItem("auth_token") ?? "" },
            body: JSON.stringify({ code: appliedCoupon.code, orderId: order.id }),
          });
        }
        queryClient.invalidateQueries({ queryKey: getGetCartQueryKey() });
        queryClient.invalidateQueries({ queryKey: ["points-info"] });
        setLocation(`/orders/${order.id}`);
        toast({ title: "تم تأكيد طلبك", description: `رقم الطلب: #${order.id}` });
      },
      onError: () => toast({ title: "حدث خطأ", description: "تعذر إتمام الطلب", variant: "destructive" }),
    }
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.address || !form.phone) return;
    if (form.phone.length !== 11) {
      toast({ title: "رقم الهاتف غير صحيح", description: "يجب أن يتكون رقم الهاتف من 11 رقماً بالضبط", variant: "destructive" });
      return;
    }
    // حفظ البيانات الجديدة في الملف الشخصي إذا طلب المستخدم ذلك
    if (saveToProfile && isUsingDifferentData && user) {
      updateUserProfile.mutate({ data: { name: user.name, phone: form.phone, address: form.address } });
    }
    // أرسل نقاط الاستبدال كجزء من الطلب (السيرفر يعيد التحقق وله الكلمة الأخيرة)
    const orderData = {
      ...form,
      total: String(finalTotal),
      pointsToRedeem: pointsPreview?.allowedPoints ?? 0,
    } as unknown as Parameters<typeof createOrder.mutate>[0]["data"];
    createOrder.mutate({ data: orderData });
  };

  if (!isAuthenticated) {
    setLocation("/auth/login");
    return null;
  }

  if (!cart || cart.items.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-4 py-24 text-center">
        <p className="text-gray-500 text-lg mb-4">لا توجد منتجات في السلة</p>
        <Button onClick={() => setLocation("/products")} className="bg-amber-400 text-black">تصفح المنتجات</Button>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      <div className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href="/cart" className="hover:text-amber-400">السلة</Link>
        <ArrowRight className="w-3 h-3" />
        <span className="text-gray-300">إتمام الشراء</span>
      </div>
      <h1 className="text-2xl font-bold text-white mb-8">إتمام الشراء</h1>

      <div className="grid md:grid-cols-2 gap-8">
        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="luxury-card rounded-2xl p-5">
            <h3 className="text-white font-bold mb-4 flex items-center gap-2">
              <Truck className="w-5 h-5 text-amber-400" /> معلومات التوصيل
            </h3>

            {/* بطاقة البيانات المحفوظة */}
            {(savedPhone || savedAddress) && (
              <div className="mb-4 rounded-xl border border-amber-400/30 bg-amber-400/5 p-3">
                <div className="flex items-center gap-2 mb-2">
                  <BookUser className="w-4 h-4 text-amber-400 shrink-0" />
                  <span className="text-amber-400 text-xs font-bold">البيانات المحفوظة</span>
                </div>
                <div className="space-y-1.5 mb-3">
                  {savedPhone && (
                    <div className="flex items-center gap-2 text-sm">
                      <Phone className="w-3.5 h-3.5 text-gray-500 shrink-0" />
                      <span className="text-gray-300 font-mono" dir="ltr">{savedPhone}</span>
                    </div>
                  )}
                  {savedAddress && (
                    <div className="flex items-center gap-2 text-sm">
                      <MapPin className="w-3.5 h-3.5 text-gray-500 shrink-0" />
                      <span className="text-gray-300">{savedAddress}</span>
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setForm(f => ({ ...f, phone: savedPhone, address: savedAddress }))}
                  className="text-xs bg-amber-400/15 hover:bg-amber-400/25 text-amber-400 border border-amber-400/30 px-3 py-1.5 rounded-lg transition-colors font-semibold"
                >
                  استخدام هذه البيانات
                </button>
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className="text-gray-400 text-sm mb-1 block">العنوان الكامل *</label>
                <Input
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  placeholder="المدينة، الحي، الشارع"
                  required
                  className="bg-[#111] border-gray-700 text-white focus:border-amber-400"
                  data-testid="input-address"
                />
              </div>
              <div>
                <label className="text-gray-400 text-sm mb-1 block">رقم الهاتف * (11 رقم)</label>
                <Input
                  value={form.phone}
                  onChange={(e) => {
                    const val = e.target.value.replace(/\D/g, "").slice(0, 11);
                    setForm({ ...form, phone: val });
                  }}
                  placeholder="07XXXXXXXXX"
                  required
                  inputMode="numeric"
                  maxLength={11}
                  className={`bg-[#111] border-gray-700 text-white focus:border-amber-400 ${form.phone.length > 0 && form.phone.length !== 11 ? "border-red-500" : ""}`}
                  data-testid="input-phone"
                />
                {form.phone.length > 0 && form.phone.length !== 11 && (
                  <p className="text-red-400 text-xs mt-1">{form.phone.length}/11 رقم</p>
                )}
              </div>

              {/* خيار حفظ البيانات الجديدة في الملف الشخصي */}
              {isUsingDifferentData && (
                <label className="flex items-center gap-2.5 cursor-pointer group mt-1">
                  <div
                    onClick={() => setSaveToProfile(!saveToProfile)}
                    className={`w-5 h-5 rounded border-2 flex items-center justify-center shrink-0 transition-colors ${saveToProfile ? "bg-amber-400 border-amber-400" : "border-gray-600 group-hover:border-amber-400/50"}`}
                  >
                    {saveToProfile && <Check className="w-3 h-3 text-black" />}
                  </div>
                  <span className="text-gray-400 text-xs group-hover:text-gray-300 transition-colors">
                    حفظ هذه البيانات في ملفي الشخصي
                  </span>
                </label>
              )}

              <div>
                <label className="text-gray-400 text-sm mb-1 block">ملاحظات</label>
                <Textarea
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="تعليمات خاصة للتوصيل..."
                  rows={3}
                  className="bg-[#111] border-gray-700 text-white focus:border-amber-400 resize-none"
                />
              </div>
            </div>
          </div>

          <div className="luxury-card rounded-2xl p-5">
            <h3 className="text-white font-bold mb-4">طريقة الدفع</h3>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setForm({ ...form, paymentMethod: "cash_on_delivery" })}
                className={`p-4 rounded-xl border-2 transition-all flex flex-col items-center gap-2 ${form.paymentMethod === "cash_on_delivery" ? "border-amber-400 bg-amber-400/10" : "border-gray-700 hover:border-gray-500"}`}
                data-testid="button-payment-cash"
              >
                <Truck className={`w-6 h-6 ${form.paymentMethod === "cash_on_delivery" ? "text-amber-400" : "text-gray-500"}`} />
                <span className={`text-sm font-semibold ${form.paymentMethod === "cash_on_delivery" ? "text-amber-400" : "text-gray-400"}`}>الدفع عند الاستلام</span>
              </button>
              <button
                type="button"
                onClick={() => toast({ title: "قريباً", description: "الدفع الإلكتروني سيكون متاحاً قريباً" })}
                className="p-4 rounded-xl border-2 border-gray-700 transition-all flex flex-col items-center gap-2 opacity-60 cursor-not-allowed relative"
                data-testid="button-payment-online"
              >
                <CreditCard className="w-6 h-6 text-gray-500" />
                <span className="text-sm font-semibold text-gray-400">دفع إلكتروني</span>
                <span className="absolute top-1.5 left-1.5 text-[10px] bg-amber-400/20 text-amber-400 font-bold px-1.5 py-0.5 rounded-md">قريباً</span>
              </button>
            </div>
          </div>

          {/* Coupon */}
          <div className="luxury-card rounded-2xl p-5">
            <h3 className="text-white font-bold mb-4 flex items-center gap-2">
              <Ticket className="w-5 h-5 text-amber-400" /> كوبون الخصم
            </h3>
            {appliedCoupon ? (
              <div className="flex items-center justify-between bg-green-400/10 border border-green-400/30 rounded-xl px-4 py-3">
                <div className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-green-400" />
                  <span className="text-green-400 font-mono font-bold">{appliedCoupon.code}</span>
                  <span className="text-green-300 text-sm">— خصم {appliedCoupon.discountPercent}%</span>
                </div>
                <button onClick={removeCoupon} className="text-gray-500 hover:text-red-400 transition-colors">
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex gap-2">
                <Input
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                  placeholder="أدخل كود الخصم"
                  className="bg-[#111] border-gray-700 text-white focus:border-amber-400 font-mono uppercase flex-1"
                  data-testid="input-coupon"
                />
                <Button
                  type="button"
                  onClick={applyCoupon}
                  disabled={couponLoading || !couponCode.trim()}
                  className="bg-amber-400/20 border border-amber-400/40 text-amber-400 hover:bg-amber-400/30 font-bold"
                  data-testid="button-apply-coupon"
                >
                  {couponLoading ? "..." : "تطبيق"}
                </Button>
              </div>
            )}
          </div>

          {/* استخدام نقاط الولاء */}
          {pointsInfo?.config.enabled && (
            <div className="luxury-card rounded-2xl p-5">
              <h3 className="text-white font-bold mb-3 flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-amber-400" /> استخدام التاج
              </h3>
              <div className="text-gray-400 text-xs mb-3 leading-relaxed">
                رصيدك الحالي: <span className="text-amber-400 font-bold">{(pointsInfo?.balance ?? 0).toLocaleString("ar-IQ")} تاج</span>
                <br />
                كل <span className="text-amber-300">{pointsInfo.config.redeemPoints}</span> تاج = <span className="text-amber-300">{pointsInfo.config.redeemIqd.toLocaleString("ar-IQ")} د.ع</span>
                {" "}— الحد الأقصى {pointsInfo.config.maxDiscountPercent}% من قيمة المنتجات
              </div>
              <div className="flex gap-2">
                <Input
                  type="text"
                  inputMode="numeric"
                  value={pointsInput}
                  onChange={(e) => setPointsInput(e.target.value.replace(/\D/g, "").slice(0, 8))}
                  placeholder={`من مضاعفات ${pointsInfo.config.redeemPoints} تاج`}
                  className="bg-[#111] border-gray-700 text-white focus:border-amber-400 flex-1"
                  disabled={(pointsInfo?.balance ?? 0) === 0}
                />
                <Button
                  type="button"
                  onClick={() => {
                    // استخدام أقصى مبلغ متاح
                    setPointsInput(String(pointsInfo?.balance ?? 0));
                  }}
                  disabled={(pointsInfo?.balance ?? 0) === 0}
                  className="bg-amber-400/20 border border-amber-400/40 text-amber-400 hover:bg-amber-400/30 font-bold text-xs"
                >
                  الأقصى
                </Button>
              </div>
              {pointsLoading && <p className="text-gray-500 text-xs mt-2">جاري الحساب...</p>}
              {pointsPreview && pointsPreview.allowedPoints > 0 && (
                <div className="mt-3 bg-green-400/10 border border-green-400/30 rounded-xl px-3 py-2 text-sm text-green-400">
                  ✓ سيتم استخدام {pointsPreview.allowedPoints.toLocaleString("ar-IQ")} تاج — خصم {formatPrice(pointsPreview.discountIqd)}
                </div>
              )}
              {pointsPreview && pointsPreview.allowedPoints === 0 && pointsInput && (
                <p className="text-amber-400/80 text-xs mt-2">
                  {pointsPreview.reason ?? "لا يمكن استخدام التاج في هذا الطلب"}
                </p>
              )}
            </div>
          )}

          <Button
            type="submit"
            disabled={createOrder.isPending || !form.address || !form.phone}
            className="w-full bg-amber-400 text-black hover:bg-amber-300 font-bold py-4 rounded-xl text-lg"
            data-testid="button-confirm-order"
          >
            <CheckCircle className="w-5 h-5 ml-2" />
            {createOrder.isPending ? "جارٍ التأكيد..." : "تأكيد الطلب"}
          </Button>
        </form>

        {/* Summary */}
        <div>
          <div className="luxury-card rounded-2xl p-5">
            <h3 className="text-white font-bold mb-4">ملخص الطلب</h3>
            <div className="space-y-3 mb-4">
              {cart.items.map((item) => (
                <div key={item.id} className="flex gap-3 items-center">
                  <img
                    src={item.product.imageUrl}
                    alt={item.product.nameAr}
                    className="w-12 h-12 object-cover rounded-lg"
                    onError={(e) => { (e.target as HTMLImageElement).src = "https://placehold.co/48x48/1a1a1a/c9a227?text=p"; }}
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-white text-sm line-clamp-1">{item.product.nameAr}</p>
                    <p className="text-gray-500 text-xs">x{item.quantity}</p>
                  </div>
                  <span className="text-amber-400 text-sm font-semibold shrink-0">{formatPrice(item.subtotal)}</span>
                </div>
              ))}
            </div>
            <div className="border-t border-gray-700 pt-4 space-y-2">
              <div className="flex justify-between text-gray-400 text-sm"><span>المجموع الفرعي</span><span>{formatPrice(cartTotal)}</span></div>
              <div className="flex justify-between text-gray-400 text-sm">
                <span>رسوم التوصيل لجميع محافظات العراق</span>
                <span className="text-amber-300">{formatPrice(DELIVERY_FEE)}</span>
              </div>
              {appliedCoupon && (
                <div className="flex justify-between text-sm">
                  <span className="text-green-400">خصم {appliedCoupon.discountPercent}% ({appliedCoupon.code})</span>
                  <span className="text-green-400">- {formatPrice(discount)}</span>
                </div>
              )}
              {pointsDiscountIqd > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-amber-400 flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5" />
                    خصم التاج ({pointsPreview?.allowedPoints.toLocaleString("ar-IQ")} تاج)
                  </span>
                  <span className="text-amber-400">- {formatPrice(pointsDiscountIqd)}</span>
                </div>
              )}
              <div className="flex justify-between text-white font-bold text-lg pt-2 border-t border-gray-700">
                <span>الإجمالي الكلي</span>
                <span className="text-amber-400">{formatPrice(finalTotal)}</span>
              </div>
              {pointsInfo?.config.enabled && potentialEarn > 0 && (
                <div className="mt-2 flex items-center gap-2 bg-amber-400/10 border border-amber-400/30 rounded-xl px-3 py-2">
                  <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
                  <p className="text-amber-300 text-xs">
                    ستربح <span className="font-bold text-amber-400">{potentialEarn.toLocaleString("ar-IQ")} تاج</span> عند توصيل الطلب
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
