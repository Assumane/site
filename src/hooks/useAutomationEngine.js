import { useEffect } from "react";
import { initAutomationEngine, stopAutomationEngine } from "@/lib/automationEngine";

export function useAutomationEngine(user) {
  useEffect(() => {
    if (!user || user.role !== "admin") return;
    initAutomationEngine(user).catch(() => {});
    return () => stopAutomationEngine();
  }, [user?.id, user?.role]);
}