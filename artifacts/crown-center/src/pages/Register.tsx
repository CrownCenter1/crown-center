import { useState } from "react";
import { Link, useLocation } from "wouter";
import { Crown, Eye, EyeOff } from "lucide-react";
import { useRegisterUser } from "@workspace/api-client-react";
import { useGoogleLogin } from "@react-oauth/google";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiFetch } from "@/lib/api";

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;

function GoogleRegisterButton({ onSuccess }: { onSuccess: (t: { access_token: string }) => void }) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const googleLogin = useGoogleLogin({
    onSuccess: async (t) => { setLoading(true); try { await onSuccess(t); } finally { setLoading(false); } },
    onError: () => toast({ title: "خطأ", description: "فشل إنشاء الحساب عبر Google", variant: "destructive" }),
  });
  return (
    <>
      <Button
        type="button"
        onClick={() => googleLogin()}
        disabled={loading}
        className="w-full h-12 mb-5 flex items-center justify-center gap-3 bg-white hover:bg-gray-100 text-gray-800 font-semibold rounded-xl border border-gray-200 transition-all"
      >
        {loading ? <span className="text-gray-600">جارٍ الإنشاء...</span> : (
          <>
            <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/>
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
            </svg>
            <span>إنشاء حساب بـ Google</span>
          </>
        )}
      </Button>
      <div className="flex items-center gap-3 mb-5">
        <div className="flex-1 h-px bg-gray-700" />
        <span className="text-gray-500 text-sm">أو بالبريد الإلكتروني</span>
        <div className="flex-1 h-px bg-gray-700" />
      </div>
    </>
  );
}

export default function Register() {
  const [, setLocation] = useLocation();
  const { login } = useAuth();
  const { toast } = useToast();
  const [showPassword, setShowPassword] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", password: "" });

  const registerMutation = useRegisterUser({
    mutation: {
      onSuccess: (data) => {
        login(data, data.token);
        setLocation("/");
        toast({ title: "تم إنشاء حسابك", description: `مرحباً ${data.user.name}` });
      },
      onError: () => {
        toast({ title: "خطأ في إنشاء الحساب", description: "البريد الإلكتروني مسجل مسبقاً", variant: "destructive" });
      },
    },
  });

  const handleGoogleSuccess = async (tokenResponse: { access_token: string }) => {
    try {
      const userInfoRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
        headers: { Authorization: `Bearer ${tokenResponse.access_token}` },
      });
      const userInfo = await userInfoRes.json();
      const res = await apiFetch("/api/auth/google-token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ googleId: userInfo.sub, email: userInfo.email, name: userInfo.name }),
      });
      if (!res.ok) throw new Error("فشل التحقق");
      const data = await res.json();
      login(data, data.token);
      setLocation("/");
      toast({ title: "تم إنشاء حسابك", description: `مرحباً ${data.user.name}` });
    } catch {
      toast({ title: "خطأ", description: "فشل إنشاء الحساب عبر Google", variant: "destructive" });
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    registerMutation.mutate({ data: form });
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <Crown className="w-12 h-12 text-amber-400 mx-auto mb-3" />
          <h1 className="text-3xl font-black text-white">إنشاء حساب جديد</h1>
          <p className="text-gray-500 mt-2">انضم إلى مركز كراون</p>
        </div>

        <div className="luxury-card rounded-2xl p-8">
          {GOOGLE_CLIENT_ID && <GoogleRegisterButton onSuccess={handleGoogleSuccess} />}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="text-gray-400 text-sm mb-1.5 block">الاسم الكامل</label>
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="اسمك الكامل"
                required
                className="bg-[#111] border-gray-700 text-white focus:border-amber-400 h-12"
                data-testid="input-name"
              />
            </div>
            <div>
              <label className="text-gray-400 text-sm mb-1.5 block">البريد الإلكتروني</label>
              <Input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="example@email.com"
                required
                className="bg-[#111] border-gray-700 text-white focus:border-amber-400 h-12"
                data-testid="input-email"
              />
            </div>
            <div>
              <label className="text-gray-400 text-sm mb-1.5 block">كلمة المرور</label>
              <div className="relative">
                <Input
                  type={showPassword ? "text" : "password"}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="6 أحرف على الأقل"
                  required
                  minLength={6}
                  className="bg-[#111] border-gray-700 text-white focus:border-amber-400 h-12 pl-10"
                  data-testid="input-password"
                />
                <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300">
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <Button
              type="submit"
              disabled={registerMutation.isPending}
              className="w-full bg-amber-400 text-black hover:bg-amber-300 font-bold h-12 text-base rounded-xl"
              data-testid="button-register"
            >
              {registerMutation.isPending ? "جارٍ الإنشاء..." : "إنشاء الحساب"}
            </Button>
          </form>

          <div className="mt-6 text-center">
            <p className="text-gray-500 text-sm">
              لديك حساب بالفعل؟{" "}
              <Link href="/auth/login" className="text-amber-400 hover:text-amber-300 font-semibold">
                تسجيل الدخول
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
