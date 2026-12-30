import { useEffect } from "react";
import { startGPSTracking } from "@/lib/gpsTracking";

export function useRealtimeGPS(user) {
  useEffect(() => {
    if (!user?.id) return;
    return startGPSTracking();
  }, [user?.id]);
}