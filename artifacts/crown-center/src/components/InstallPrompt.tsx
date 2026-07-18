import { useEffect, useState } from "react";
import { X, Download, Smartphone } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const STORAGE_KEY = "crown_install_dismissed";
const DISMISS_DAYS = 7;

export default function InstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [show, setShow] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const dismissed = localStorage.getItem(STORAGE_KEY);
    if (dismissed) {
      const dismissedAt = parseInt(dismissed, 10);
      const daysPassed = (Date.now() - dismissedAt) / (1000 * 60 * 60 * 24);
      if (daysPassed < DISMISS_DAYS) return;
    }

    const isIOSDevice = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const isInStandaloneMode =
      "standalone" in window.navigator && (window.navigator as { standalone?: boolean }).standalone;

    if (isIOSDevice && !isInStandaloneMode) {
      setIsIOS(true);
      setTimeout(() => setShow(true), 2000);
      return;
    }

    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setTimeout(() => setShow(true), 2000);
    };

    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  const handleInstall = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === "accepted") {
        setShow(false);
        localStorage.setItem(STORAGE_KEY, Date.now().toString());
      }
      setDeferredPrompt(null);
    }
  };

  const handleDismiss = () => {
    setShow(false);
    localStorage.setItem(STORAGE_KEY, Date.now().toString());
  };

  if (!show) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center" dir="rtl">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={handleDismiss} />
      <div className="relative w-full max-w-sm rounded-2xl overflow-hidden shadow-2xl">
        <div className="absolute inset-0 bg-gradient-to-b from-[#1a1a1a] to-[#0d0d0d]" />
        <div className="absolute inset-0 border border-amber-400/20 rounded-2xl" />

        <div className="relative p-6">
          <button
            onClick={handleDismiss}
            className="absolute top-4 left-4 text-gray-500 hover:text-gray-300 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex flex-col items-center text-center mb-5">
            <div className="w-20 h-20 rounded-2xl bg-amber-400/10 border border-amber-400/30 flex items-center justify-center mb-4">
              <img src="/crown-icon.svg" alt="كراون" className="w-14 h-14" />
            </div>
            <h2 className="text-white text-xl font-bold mb-1">مركز كراون</h2>
            <p className="text-amber-400 text-sm font-medium">للإلكترونيات</p>
          </div>

          <div className="bg-amber-400/5 border border-amber-400/15 rounded-xl p-4 mb-5">
            <div className="flex items-center gap-3 mb-2">
              <Smartphone className="w-5 h-5 text-amber-400 shrink-0" />
              <p className="text-white font-semibold text-sm">أضف المتجر على شاشتك الرئيسية</p>
            </div>
            <p className="text-gray-400 text-sm leading-relaxed">
              وصول سريع للمتجر كتطبيق بدون الحاجة لفتح المتصفح، وتصلك الإشعارات فوراً
            </p>
          </div>

          {isIOS ? (
            <div className="text-center">
              <p className="text-gray-300 text-sm mb-3">
                اضغط على زر{" "}
                <span className="inline-flex items-center gap-1 text-amber-400 font-bold">
                  مشاركة
                </span>{" "}
                ثم اختر{" "}
                <span className="text-amber-400 font-bold">"إضافة إلى الشاشة الرئيسية"</span>
              </p>
              <button
                onClick={handleDismiss}
                className="w-full py-3 rounded-xl border border-gray-700 text-gray-300 hover:bg-gray-800 transition-colors font-medium text-sm"
              >
                حسناً، فهمت
              </button>
            </div>
          ) : (
            <div className="flex gap-3">
              <button
                onClick={handleDismiss}
                className="flex-1 py-3 rounded-xl border border-gray-700 text-gray-400 hover:bg-gray-800 hover:text-gray-300 transition-colors font-medium text-sm"
              >
                ليس الآن
              </button>
              <button
                onClick={handleInstall}
                className="flex-1 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-bold text-sm transition-colors flex items-center justify-center gap-2"
              >
                <Download className="w-4 h-4" />
                تثبيت التطبيق
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
