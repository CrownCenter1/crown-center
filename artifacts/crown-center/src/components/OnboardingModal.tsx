import { useState } from "react";
import { MapPin, Phone, X } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useUpdateCurrentUser, getGetCurrentUserQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

function getDismissedKey(userId: number) {
  return `onboarding_dismissed_${userId}`;
}

export default function OnboardingModal() {
  const { user, login } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [dismissed, setDismissed] = useState(false);
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");

  const updateUser = useUpdateCurrentUser({
    mutation: {
      onSuccess: (data) => {
        login(data, localStorage.getItem("auth_token") ?? "");
        queryClient.invalidateQueries({ queryKey: getGetCurrentUserQueryKey() });
        localStorage.setItem(getDismissedKey(user!.id), "done");
        setDismissed(true);
        toast({ title: "تم حفظ بياناتك بنجاح" });
      },
      onError: () => toast({ title: "خطأ", description: "تعذر حفظ البيانات، حاول مجدداً", variant: "destructive" }),
    },
  });

  if (!user) return null;
  if (user.role === "admin") return null;
  if (user.phone && user.address) return null;
  if (dismissed) return null;
  if (localStorage.getItem(getDismissedKey(user.id)) === "done") return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (phone.length !== 11) {
      toast({ title: "رقم الهاتف غير صحيح", description: "يجب أن يكون 11 رقماً بالضبط", variant: "destructive" });
      return;
    }
    if (!address.trim()) {
      toast({ title: "العنوان مطلوب", variant: "destructive" });
      return;
    }
    updateUser.mutate({ data: { name: user.name, phone, address } });
  };

  const handleSkip = () => {
    setDismissed(true);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4" dir="rtl">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" />

      {/* Modal */}
      <div className="relative w-full max-w-sm luxury-card rounded-2xl p-6 border border-amber-400/30 shadow-2xl">
        {/* Close */}
        <button
          onClick={handleSkip}
          className="absolute top-4 left-4 text-gray-500 hover:text-white transition-colors"
          aria-label="لاحقاً"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div className="text-center mb-6">
          <div className="w-14 h-14 rounded-2xl bg-amber-400/15 border border-amber-400/30 flex items-center justify-center mx-auto mb-4">
            <Phone className="w-7 h-7 text-amber-400" />
          </div>
          <h2 className="text-white font-bold text-xl mb-1">أكمل ملفك الشخصي</h2>
          <p className="text-gray-400 text-sm">أضف رقم هاتفك وعنوانك لتسريع عملية الطلب</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Phone */}
          <div>
            <label className="text-gray-400 text-xs mb-1.5 block flex items-center gap-1">
              <Phone className="w-3 h-3" /> رقم الهاتف <span className="text-amber-400">*</span>
              <span className="text-gray-600 mr-auto">{phone.length}/11</span>
            </label>
            <Input
              type="tel"
              inputMode="numeric"
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 11))}
              placeholder="07XXXXXXXXX"
              required
              maxLength={11}
              className={`bg-[#111] border-gray-700 text-white focus:border-amber-400 text-center tracking-widest text-lg font-mono ${phone.length > 0 && phone.length !== 11 ? "border-red-500/70" : ""}`}
              dir="ltr"
            />
            {phone.length > 0 && phone.length !== 11 && (
              <p className="text-red-400 text-xs mt-1">يجب أن يكون 11 رقماً بالضبط</p>
            )}
          </div>

          {/* Address */}
          <div>
            <label className="text-gray-400 text-xs mb-1.5 block flex items-center gap-1">
              <MapPin className="w-3 h-3" /> العنوان <span className="text-amber-400">*</span>
            </label>
            <Input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="المحافظة، المدينة، الحي..."
              required
              className="bg-[#111] border-gray-700 text-white focus:border-amber-400"
            />
          </div>

          <Button
            type="submit"
            disabled={updateUser.isPending || phone.length !== 11 || !address.trim()}
            className="w-full bg-amber-400 text-black hover:bg-amber-300 font-bold py-3 rounded-xl text-base mt-2"
          >
            {updateUser.isPending ? "جاري الحفظ..." : "حفظ وإكمال"}
          </Button>

          <button
            type="button"
            onClick={handleSkip}
            className="w-full text-gray-500 text-sm hover:text-gray-300 transition-colors py-1"
          >
            لاحقاً
          </button>
        </form>
      </div>
    </div>
  );
}
