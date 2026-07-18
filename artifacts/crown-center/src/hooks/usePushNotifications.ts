import { useEffect, useRef, useState, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { apiFetch } from "@/lib/api";

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  return Uint8Array.from([...rawData].map((c) => c.charCodeAt(0)));
}

async function doSubscribe() {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) return false;
  const reg = await navigator.serviceWorker.register("/sw.js");
  await navigator.serviceWorker.ready;

  const existing = await reg.pushManager.getSubscription();
  if (existing) return true;

  const res = await apiFetch("/api/push/vapid-public-key");
  const { key } = await res.json();
  if (!key) return false;

  const permission = await Notification.requestPermission();
  if (permission !== "granted") return false;

  const subscription = await reg.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(key),
  });

  await apiFetch("/api/push/subscribe", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${localStorage.getItem("auth_token") ?? ""}`,
    },
    body: JSON.stringify(subscription),
  });

  return true;
}

export function usePushNotifications() {
  const { user } = useAuth();
  const autoTriggered = useRef(false);

  const getPermission = () => {
    if (!("Notification" in window)) return "unsupported" as const;
    return Notification.permission as NotificationPermission;
  };

  const [permission, setPermission] = useState<NotificationPermission | "unsupported">(getPermission);
  const [subscribed, setSubscribed] = useState(false);

  useEffect(() => {
    if (!user || autoTriggered.current) return;
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) return;
    if (Notification.permission === "denied") return;
    autoTriggered.current = true;

    doSubscribe()
      .then((ok) => { if (ok) { setSubscribed(true); setPermission("granted"); } })
      .catch(() => {});
  }, [user]);

  const enableNotifications = useCallback(async () => {
    try {
      const ok = await doSubscribe();
      if (ok) { setSubscribed(true); setPermission("granted"); }
      setPermission(getPermission());
      return ok;
    } catch {
      setPermission(getPermission());
      return false;
    }
  }, []);

  return { permission, subscribed, enableNotifications };
}
