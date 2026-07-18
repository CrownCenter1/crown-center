import { useState } from "react";
import { apiFetch } from "@/lib/api";
import { Bell, Send, Trash2 } from "lucide-react";
import { useListNotifications, useSendNotification, getListNotificationsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";

export default function AdminNotifications() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: notifications, isLoading } = useListNotifications();
  const sendNotification = useSendNotification({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListNotificationsQueryKey() });
        setForm({ title: "", message: "" });
        toast({ title: "تم إرسال الإشعار بنجاح" });
      },
    },
  });

  const [form, setForm] = useState({ title: "", message: "" });
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendNotification.mutate({ data: form });
  };

  const handleDelete = async (id: number) => {
    setDeletingId(id);
    try {
      await apiFetch(`/api/notifications/${id}`, { method: "DELETE" });
      queryClient.invalidateQueries({ queryKey: getListNotificationsQueryKey() });
      toast({ title: "تم حذف الإشعار" });
    } catch {
      toast({ title: "فشل الحذف", variant: "destructive" });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold text-white mb-6">إدارة الإشعارات</h1>

      <div className="luxury-card rounded-2xl p-6 mb-6">
        <h3 className="text-white font-bold mb-4 flex items-center gap-2">
          <Bell className="w-5 h-5 text-amber-400" />
          إرسال إشعار جماعي
        </h3>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="text-gray-400 text-sm mb-1.5 block">عنوان الإشعار *</label>
            <Input
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              required
              className="bg-[#111] border-gray-700 text-white focus:border-amber-400"
              placeholder="عرض حصري لفترة محدودة!"
              data-testid="input-notification-title"
            />
          </div>
          <div>
            <label className="text-gray-400 text-sm mb-1.5 block">نص الإشعار *</label>
            <Textarea
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              required
              rows={3}
              className="bg-[#111] border-gray-700 text-white focus:border-amber-400 resize-none"
              placeholder="اكتب تفاصيل العرض أو الإشعار..."
              data-testid="input-notification-message"
            />
          </div>
          <Button
            type="submit"
            disabled={sendNotification.isPending}
            className="bg-amber-400 text-black hover:bg-amber-300 font-bold"
            data-testid="button-send-notification"
          >
            <Send className="w-4 h-4 ml-2" />
            {sendNotification.isPending ? "جارٍ الإرسال..." : "إرسال الإشعار"}
          </Button>
        </form>
      </div>

      <div className="luxury-card rounded-2xl p-5">
        <h3 className="text-white font-bold mb-4">سجل الإشعارات</h3>
        {isLoading ? (
          <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-16" />)}</div>
        ) : notifications?.length === 0 ? (
          <p className="text-gray-500 text-center py-8">لا توجد إشعارات سابقة</p>
        ) : (
          <div className="space-y-3">
            {notifications?.map((n) => (
              <div key={n.id} className="border border-gray-800 rounded-xl p-4" data-testid={`notification-${n.id}`}>
                <div className="flex items-start justify-between mb-1">
                  <h4 className="text-white font-semibold text-sm">{n.title}</h4>
                  <div className="flex items-center gap-2 shrink-0 mr-3">
                    <span className="text-gray-600 text-xs">{new Date(n.sentAt).toLocaleDateString("ar-IQ")}</span>
                    <button
                      onClick={() => handleDelete(n.id)}
                      disabled={deletingId === n.id}
                      className="text-red-400 hover:text-red-300 transition-colors disabled:opacity-40"
                      title="حذف الإشعار"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <p className="text-gray-400 text-sm mb-2">{n.message}</p>
                <span className="text-xs text-amber-400/70">أُرسل إلى {n.recipientCount} مستخدم</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
