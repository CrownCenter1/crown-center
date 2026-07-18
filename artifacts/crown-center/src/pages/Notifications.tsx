import { Bell, Check, ArrowRight } from "lucide-react";
import { Link } from "wouter";
import { useListNotifications } from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useState, useEffect } from "react";

export default function NotificationsPage() {
  const { data: notifications, isLoading } = useListNotifications();

  const [seenCount, setSeenCount] = useState<number>(() => {
    const saved = localStorage.getItem("crown_seen_notif_count");
    return saved ? parseInt(saved) : 0;
  });

  useEffect(() => {
    const total = notifications?.length ?? 0;
    if (total > seenCount) {
      setSeenCount(total);
      localStorage.setItem("crown_seen_notif_count", String(total));
    }
  }, [notifications]);

  const isNew = (index: number) => {
    const total = notifications?.length ?? 0;
    return index < (total - seenCount + (notifications?.length ?? 0) - seenCount);
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <div className="flex items-center gap-2 text-sm text-gray-500 mb-6">
        <Link href="/" className="hover:text-amber-400">الرئيسية</Link>
        <ArrowRight className="w-3 h-3" />
        <span className="text-gray-300">الإشعارات</span>
      </div>
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 rounded-xl bg-amber-400/10 flex items-center justify-center">
          <Bell className="w-5 h-5 text-amber-400" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-white">الإشعارات</h1>
          {notifications && <p className="text-gray-500 text-sm">{notifications.length} إشعار</p>}
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-2xl" />
          ))}
        </div>
      ) : !notifications || notifications.length === 0 ? (
        <div className="text-center py-24">
          <Bell className="w-16 h-16 text-gray-700 mx-auto mb-4" />
          <p className="text-gray-500 text-lg">لا توجد إشعارات</p>
          <p className="text-gray-600 text-sm mt-1">ستظهر هنا الإشعارات والعروض الجديدة</p>
        </div>
      ) : (
        <div className="space-y-3">
          {notifications.map((n, i) => {
            const notifIsNew = i < ((notifications.length) - seenCount + (notifications.length - seenCount));
            return (
              <div
                key={n.id}
                className={`luxury-card rounded-2xl p-5 border transition-all ${notifIsNew ? "border-amber-400/40 bg-amber-400/5" : "border-[rgba(201,162,39,0.15)]"}`}
                data-testid={`notification-item-${n.id}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1.5">
                      {notifIsNew && (
                        <span className="text-[10px] font-bold bg-amber-400 text-black px-2 py-0.5 rounded-full shrink-0">جديد</span>
                      )}
                      <h3 className="text-white font-bold text-base">{n.title}</h3>
                    </div>
                    <p className="text-gray-300 text-sm leading-relaxed">{n.message}</p>
                  </div>
                  <div className="shrink-0 text-left">
                    <p className="text-gray-600 text-xs whitespace-nowrap">
                      {new Date(n.sentAt).toLocaleDateString("ar-IQ", {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                      })}
                    </p>
                    <p className="text-gray-700 text-xs mt-0.5">
                      {new Date(n.sentAt).toLocaleTimeString("ar-IQ", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
