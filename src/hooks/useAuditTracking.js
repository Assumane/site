import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { initSession, heartbeat, trackPageView, endSession } from "@/lib/auditTracker";

export function useAuditTracking(user) {
  const location = useLocation();

  useEffect(() => {
    if (!user?.id) return;
    let hb = null;
    initSession(user).then(() => {
      hb = setInterval(() => heartbeat().catch(() => {}), 30000);
    });
    const onUnload = () => endSession().catch(() => {});
    window.addEventListener("beforeunload", onUnload);
    return () => {
      if (hb) clearInterval(hb);
      window.removeEventListener("beforeunload", onUnload);
      endSession().catch(() => {});
    };
  }, [user?.id]);

  useEffect(() => {
    if (!user?.id) return;
    const pn = location.pathname === "/" ? "Dashboard" : location.pathname.replace(/^\//, "").split("/")[0];
    if (pn) trackPageView(pn).catch(() => {});
  }, [location.pathname, user?.id]);
}