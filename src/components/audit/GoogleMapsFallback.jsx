import { Info } from "lucide-react";
import { useTranslation } from "@/lib/i18n";
import AuditLocationsCanvas from "@/components/audit/AuditLocationsCanvas";

export default function GoogleMapsFallback({ activities, selection, now }) {
  const { t } = useTranslation();
  return (
    <div className="space-y-2">
      <p role="status" className="flex items-start gap-2 rounded-lg border border-border bg-card px-3 py-2 text-xs text-muted-foreground">
        <Info aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <span>{t("audit.map.google_maps_fallback")}</span>
      </p>
      <AuditLocationsCanvas activities={activities} selection={selection} now={now} initialLayer="streets" />
    </div>
  );
}