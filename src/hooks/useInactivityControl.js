import { useState, useEffect, useRef, useCallback } from "react";
import { base44 } from "@/api/base44Client";
import { endSession } from "@/lib/auditTracker";

const WARNING_MS = 10 * 60 * 1000;
const LOCK_MS = 15 * 60 * 1000;
const END_MS = 25 * 60 * 1000;

export function useInactivityControl(user) {
  const [state, setState] = useState("active");
  const [countdown, setCountdown] = useState(0);
  const lastActivity = useRef(Date.now());
  const stateRef = useRef("active");

  const resetTimer = useCallback(() => {
    lastActivity.current = Date.now();
    if (stateRef.current !== "active") {
      stateRef.current = "active";
      setState("active");
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    const events = ["mousemove", "mousedown", "keydown", "touchstart", "scroll", "click"];
    let throttle = 0;
    const onActivity = () => {
      const now = Date.now();
      if (now - throttle < 5000) return; // throttle: max reset once per 5s
      throttle = now;
      resetTimer();
    };
    events.forEach(e => window.addEventListener(e, onActivity, { passive: true }));

    const interval = setInterval(() => {
      const elapsed = Date.now() - lastActivity.current;
      if (elapsed >= END_MS) {
        stateRef.current = "ended";
        setState("ended");
        endSession().catch(() => {});
        base44.auth.logout();
        clearInterval(interval);
      } else if (elapsed >= LOCK_MS) {
        if (stateRef.current !== "locked") { stateRef.current = "locked"; setState("locked"); }
        setCountdown(Math.ceil((END_MS - elapsed) / 60000));
      } else if (elapsed >= WARNING_MS) {
        if (stateRef.current !== "warning") { stateRef.current = "warning"; setState("warning"); }
        setCountdown(Math.ceil((LOCK_MS - elapsed) / 60000));
      } else {
        if (stateRef.current !== "active") { stateRef.current = "active"; setState("active"); }
      }
    }, 3000);

    return () => {
      events.forEach(e => window.removeEventListener(e, onActivity));
      clearInterval(interval);
    };
  }, [user, resetTimer]);

  const unlock = useCallback(() => resetTimer(), [resetTimer]);
  return { state, countdown, unlock };
}