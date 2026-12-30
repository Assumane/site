import { useSyncExternalStore } from "react";
import { Loader2, Navigation } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/lib/i18n";
import { getGPSStatus, subscribeGPSStatus, refreshGPS } from "@/lib/gpsTracking";

export default function GpsLocationControl() {
  const { t } = useTranslation();
  const { status, accuracy } = useSyncExternalStore(subscribeGPSStatus, getGPSStatus, getGPSStatus);
  const busy = status === "acquiring" || status === "saving";
  const failed = ["denied", "unavailable", "unsupported", "save_error"].includes(status);
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center">
      <Button variant="outline" onClick={refreshGPS} disabled={busy || status === "unsupported"} className="shrink-0">
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Navigation className="h-4 w-4" />}
        {t("audit.map.refresh_gps")}
      </Button>
      <p role={failed ? "alert" : "status"} className={failed ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>
        {t(`audit.map.gps_${status}`, { accuracy: accuracy != null ? Math.ceil(accuracy) : "-" })}
      </p>
    </div>
  );
}