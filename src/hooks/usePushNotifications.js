import { useState, useEffect } from "react";
import { toast } from "sonner";

export function usePushNotifications() {
  const [permission, setPermission] = useState(typeof Notification !== "undefined" ? Notification.permission : "default");
  const [swReady, setSwReady] = useState(false);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js")
      .then(() => setSwReady(true))
      .catch(() => {});
  }, []);

  const requestPermission = async () => {
    if (!("Notification" in window)) {
      toast.error("Este navegador não suporta notificações.");
      return false;
    }
    const result = await Notification.requestPermission();
    setPermission(result);
    if (result === "granted") {
      toast.success("Notificações activadas!");
      return true;
    } else {
      toast.error("Permissão de notificações negada.");
      return false;
    }
  };

  const notify = (title, body, url = "/") => {
    if (permission !== "granted") return;
    if ("serviceWorker" in navigator && swReady) {
      navigator.serviceWorker.ready.then(reg => {
        reg.showNotification(title, { body, icon: "/icon-192.png", data: url });
      });
    } else {
      new Notification(title, { body });
    }
  };

  return { permission, swReady, requestPermission, notify };
}