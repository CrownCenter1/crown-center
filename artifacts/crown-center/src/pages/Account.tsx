import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { User, LogOut, Package, Heart, Settings, Sun, Moon, Download, CheckCircle, Bell, BellOff, BellRing, RefreshCw, ArrowRight, Sparkles } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { usePoints } from "@/hooks/usePoints";
import { apiFetch } from "@/lib/api";
import { useUpdateCurrentUser, useLogoutUser, getGetCurrentUserQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Link } from "wouter";
import { usePWAInstall } from "@/hooks/usePWAInstall";
import { usePushNotifications } from "@/hooks/usePushNotifications";

function getStoredTheme(): "dark" | "light" {
  try { return (localStorage.getItem("theme") as "dark" | "light") ?? "dark"; } catch { return "dark"; }
}

function applyTheme(theme: "dark" | "light") {
  const root = document.documentElement;
  if (theme === "light") {
    root.classList.add("light-mode");
    root.classList.remove("dark-mode");
  } else {
    root.classList.remove("light-mode");
    root.classList.add("dark-mode");
  }
  localStorage.setItem("theme", theme);
}

export default function Account() {
  const { user, login, logout, isAuthenticated } = useAuth();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ name: user?.name ?? "", phone: user?.phone ?? "", address: user?.address ?? "" });
  const [theme, setTheme] = useState<"dark" | "light">(getStoredTheme);
  const { install, canInstall, isInstalled, isIOS } = usePWAInstall();
  const [showIOSHint, setShowIOSHint] = useState(false);
  const { permission, subscribed, enableNotifications } = usePushNotifications();
  const [notifLoading, setNotifLoading] = useState(false);
  const { data: pointsInfo } = usePoints();
  const [transactions, setTransactions] = useState<Array<{ id: number; type: string; points: number; description: string | null; createdAt: string; orderId: number | null }>>([]);
  const [showTx, setShowTx] = useState(false);
  useEffect(() => {
    if (!showTx || transactions.length > 0) return;
    const token = localStorage.getItem("auth_token") ?? "";
    apiFetch("/api/points/transactions", { headers: { Authorization: token } })
      .then(r => r.json()).then((d) => Array.isArray(d) && setTransactions(d)).catch(() => {});
  }, [showTx, transactions.length]);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    applyTheme(next);
    toast({ title: next === "dark" ? "تم التبديل إلى الوضع الداكن" : "تم التبديل إلى الوضع الفاتح" });
  };

  const updateUser = useUpdateCurrentUser({
    mutation: {
      onSuccess: (data) => {
        login(data, localStorage.getItem("auth_token") ?? "");
        setEditing(false);
        queryClient.invalidateQueries({ queryKey: getGetCurrentUserQueryKey() });
        toast({ title: "تم تحديث الملف الشخصي" });
      },
    },
  });

  const logoutMutation = useLogoutUser({ mutation: { onSuccess: () => { logout(); setLocation("/"); } } });

  if (!isAuthenticated) {
    return (
      <div className="max-w-md mx-auto px-4 py-24 text-center">
        <User className="w-16 h-16 text-gray-600 mx-auto mb-4" />
        <h2 className="text-2xl font-bold text-white mb-2">سجل دخولك</h2>
        <p className="text-gray-500 mb-6">قم بتسجيل الدخول للوصول إلى حسابك</p>
        <div className="flex flex-col gap-3">
          <Button asChild className="w-full bg-amber-400 text-black hover:bg-amber-300 font-bold">
            <Link href="/auth/login">تسجيل الدخول</Link>
          </Button>
          <Button asChild variant="outline" className="w-full border-amber-400/30 text-amber-400 hover:bg-amber-400/10">
            <Link href="/auth/register">إنشاء حساب جديد</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold text-white mb-6">حسابي</h1>

      {/* Profile Card */}
      <div className="luxury-card rounded-2xl p-6 mb-4">
        <div className="flex items-center gap-4 mb-5">
          <div className="w-16 h-16 rounded-full bg-amber-400/20 border-2 border-amber-400/50 flex items-center justify-center">
            <User className="w-8 h-8 text-amber-400" />
          </div>
          <div className="flex-1">
            <h2 className="text-white font-bold text-xl">{user?.name}</h2>
            <p className="text-gray-400 text-sm">{user?.email}</p>
            {user?.role === "admin" && <span className="text-xs bg-blue-500/20 text-blue-400 border border-blue-400/30 px-2 py-0.5 rounded-full">مسؤول</span>}
          </div>
        </div>

        {editing ? (
          <div className="space-y-3">
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="الاسم" className="bg-[#111] border-gray-700 text-white focus:border-amber-400" />
            <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="رقم الهاتف" className="bg-[#111] border-gray-700 text-white focus:border-amber-400" />
            <Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="العنوان" className="bg-[#111] border-gray-700 text-white focus:border-amber-400" />
            <div className="flex gap-2">
              <Button onClick={() => updateUser.mutate({ data: form })} disabled={updateUser.isPending} className="bg-amber-400 text-black hover:bg-amber-300 font-bold">حفظ</Button>
              <Button variant="ghost" onClick={() => setEditing(false)} className="text-gray-400">إلغاء</Button>
            </div>
          </div>
        ) : (
          <div className="space-y-2 text-sm">
            {user?.phone && <div className="flex justify-between"><span className="text-gray-400">الهاتف:</span><span className="text-white">{user.phone}</span></div>}
            {user?.address && <div className="flex justify-between"><span className="text-gray-400">العنوان:</span><span className="text-white">{user.address}</span></div>}
            <Button variant="outline" onClick={() => { setForm({ name: user?.name ?? "", phone: user?.phone ?? "", address: user?.address ?? "" }); setEditing(true); }} className="mt-3 border-gray-700 text-gray-300 hover:border-amber-400/50">
              <Settings className="w-4 h-4 ml-1" /> تعديل البيانات
            </Button>
          </div>
        )}
      </div>

      {/* بطاقة نقاط الولاء */}
      {pointsInfo?.config.enabled && (
        <div className="luxury-card rounded-2xl p-5 mb-4 border border-amber-400/30 bg-gradient-to-l from-amber-400/10 to-transparent">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-amber-400/20 flex items-center justify-center">
                <Sparkles className="w-6 h-6 text-amber-400" />
              </div>
              <div>
                <p className="text-gray-400 text-xs">رصيد تاج الولاء</p>
                <p className="text-white font-bold text-2xl">{(pointsInfo.balance ?? 0).toLocaleString("ar-IQ")} <span className="text-amber-400 text-base">تاج</span></p>
              </div>
            </div>
            <button
              onClick={() => setShowTx(!showTx)}
              className="text-amber-400 text-xs hover:text-amber-300 underline"
            >
              {showTx ? "إخفاء السجل" : "عرض السجل"}
            </button>
          </div>
          {showTx && (
            <div className="mt-4 pt-4 border-t border-amber-400/20 space-y-2 max-h-64 overflow-y-auto">
              {transactions.length === 0 ? (
                <p className="text-gray-500 text-xs text-center py-3">لا توجد حركات تاج بعد</p>
              ) : transactions.map(tx => (
                <div key={tx.id} className="flex items-center justify-between bg-[#111] rounded-xl px-3 py-2">
                  <div className="min-w-0">
                    <p className="text-white text-xs">{tx.description ?? tx.type}</p>
                    <p className="text-gray-600 text-[10px]">{new Date(tx.createdAt).toLocaleDateString("ar-IQ")}</p>
                  </div>
                  <span className={`font-bold text-sm ${tx.points >= 0 ? "text-green-400" : "text-red-400"}`}>
                    {tx.points >= 0 ? "+" : ""}{tx.points.toLocaleString("ar-IQ")}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Theme Toggle */}
      <div className="luxury-card rounded-2xl p-4 mb-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          {theme === "dark" ? <Moon className="w-5 h-5 text-amber-400" /> : <Sun className="w-5 h-5 text-amber-400" />}
          <div>
            <p className="text-white text-sm font-semibold">{theme === "dark" ? "الوضع الداكن" : "الوضع الفاتح"}</p>
            <p className="text-gray-500 text-xs">اضغط للتبديل</p>
          </div>
        </div>
        <button
          onClick={toggleTheme}
          className={`relative w-12 h-6 rounded-full transition-colors duration-300 ${theme === "dark" ? "bg-amber-400" : "bg-gray-600"}`}
        >
          <span className={`absolute top-1 w-4 h-4 rounded-full bg-white shadow transition-all duration-300 ${theme === "dark" ? "right-1" : "left-1"}`} />
        </button>
      </div>

      {/* PWA Install */}
      {canInstall && !isInstalled && (
        <div className="luxury-card rounded-2xl p-4 mb-4 border border-amber-400/20 bg-gradient-to-l from-amber-400/5 to-transparent">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-400/15 flex items-center justify-center shrink-0">
                <Download className="w-5 h-5 text-amber-400" />
              </div>
              <div>
                <p className="text-white text-sm font-semibold">تثبيت التطبيق</p>
                <p className="text-gray-500 text-xs mt-0.5">أضف المتجر لسطح الشاشة</p>
              </div>
            </div>
            {isIOS ? (
              <button
                onClick={() => setShowIOSHint(!showIOSHint)}
                className="bg-amber-400 text-black text-xs font-bold px-4 py-2 rounded-xl hover:bg-amber-300 transition-colors shrink-0"
              >
                كيف؟
              </button>
            ) : (
              <button
                onClick={() => install().then((ok) => { if (ok) toast({ title: "تم تثبيت المتجر بنجاح! 🎉" }); })}
                className="bg-amber-400 text-black text-xs font-bold px-4 py-2 rounded-xl hover:bg-amber-300 transition-colors shrink-0"
              >
                تثبيت
              </button>
            )}
          </div>
          {isIOS && showIOSHint && (
            <div className="mt-3 bg-[#111] rounded-xl p-3 text-xs text-gray-300 space-y-1 border border-gray-800">
              <p className="font-semibold text-amber-400 mb-2">خطوات التثبيت على iPhone / iPad:</p>
              <p>١. اضغط على زر المشاركة <span className="text-amber-400">⬆</span> في Safari</p>
              <p>٢. اختر <span className="text-white font-semibold">"إضافة إلى الشاشة الرئيسية"</span></p>
              <p>٣. اضغط <span className="text-white font-semibold">"إضافة"</span></p>
            </div>
          )}
        </div>
      )}

      {isInstalled && (
        <div className="luxury-card rounded-2xl p-4 mb-4 flex items-center gap-3">
          <CheckCircle className="w-5 h-5 text-green-400 shrink-0" />
          <p className="text-gray-400 text-sm">التطبيق مثبّت على جهازك</p>
        </div>
      )}

      {/* Push Notifications */}
      {permission !== "unsupported" && (
        <div className={`luxury-card rounded-2xl p-4 mb-4 border ${permission === "granted" || subscribed ? "border-green-400/20 bg-green-400/5" : permission === "denied" ? "border-red-400/20 bg-red-400/5" : "border-amber-400/20 bg-gradient-to-l from-amber-400/5 to-transparent"}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${permission === "granted" || subscribed ? "bg-green-400/15" : permission === "denied" ? "bg-red-400/15" : "bg-amber-400/15"}`}>
                {permission === "granted" || subscribed
                  ? <BellRing className="w-5 h-5 text-green-400" />
                  : permission === "denied"
                  ? <BellOff className="w-5 h-5 text-red-400" />
                  : <Bell className="w-5 h-5 text-amber-400" />}
              </div>
              <div>
                <p className="text-white text-sm font-semibold">إشعارات الطلبات</p>
                <p className="text-gray-500 text-xs mt-0.5">
                  {permission === "granted" || subscribed
                    ? "الإشعارات مفعّلة ✓"
                    : permission === "denied"
                    ? "محظورة — فعّلها من إعدادات المتصفح"
                    : "اعرف حالة طلبك فوراً"}
                </p>
              </div>
            </div>
            {permission === "denied" ? (
              <span className="text-red-400 text-xs font-semibold shrink-0">محظورة</span>
            ) : permission === "granted" || subscribed ? (
              <span className="text-green-400 text-xs font-semibold shrink-0">مفعّلة</span>
            ) : (
              <button
                disabled={notifLoading}
                onClick={async () => {
                  setNotifLoading(true);
                  const ok = await enableNotifications();
                  setNotifLoading(false);
                  if (ok) toast({ title: "✅ تم تفعيل الإشعارات" });
                  else toast({ title: "لم يتم السماح بالإشعارات", variant: "destructive" });
                }}
                className="bg-amber-400 text-black text-xs font-bold px-4 py-2 rounded-xl hover:bg-amber-300 transition-colors shrink-0 disabled:opacity-60"
              >
                {notifLoading ? "..." : "تفعيل"}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Quick Links */}
      <div className="grid grid-cols-2 gap-3 mb-4">
        <Link href="/orders">
          <div className="luxury-card rounded-2xl p-4 text-center cursor-pointer hover:border-amber-400/30">
            <Package className="w-6 h-6 text-amber-400 mx-auto mb-2" />
            <p className="text-white text-sm font-semibold">طلباتي</p>
          </div>
        </Link>
        <Link href="/wishlist">
          <div className="luxury-card rounded-2xl p-4 text-center cursor-pointer hover:border-amber-400/30">
            <Heart className="w-6 h-6 text-red-400 mx-auto mb-2" />
            <p className="text-white text-sm font-semibold">المفضلة</p>
          </div>
        </Link>
      </div>

      {/* Return Policy */}
      <Link href="/return-policy">
        <div className="luxury-card rounded-2xl p-4 mb-4 flex items-center gap-3 cursor-pointer hover:border-amber-400/30 transition-colors">
          <div className="w-10 h-10 rounded-xl bg-amber-400/10 flex items-center justify-center shrink-0">
            <RefreshCw className="w-5 h-5 text-amber-400" />
          </div>
          <div className="flex-1">
            <p className="text-white text-sm font-semibold">سياسة الاستخدام</p>
          </div>
          <ArrowRight className="w-4 h-4 text-gray-600 rotate-180" />
        </div>
      </Link>

      {user?.role === "admin" && (
        <Link href="/admin">
          <div className="luxury-card rounded-2xl p-4 mb-3 cursor-pointer hover:border-blue-400/30 text-center">
            <p className="text-blue-400 font-semibold">لوحة التحكم</p>
          </div>
        </Link>
      )}

      <Button
        onClick={() => logoutMutation.mutate()}
        variant="outline"
        className="w-full border-red-500/30 text-red-400 hover:bg-red-500/10 hover:border-red-500/50"
        data-testid="button-logout"
      >
        <LogOut className="w-4 h-4 ml-2" />
        تسجيل الخروج
      </Button>
    </div>
  );
}
