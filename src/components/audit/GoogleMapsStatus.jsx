import { AlertCircle, Loader2 } from "lucide-react";
import { useTranslation } from "@/lib/i18n";

export default function GoogleMapsStatus({ loading, error }) {
  const { t } = useTranslation();
  if (!loading && !error) return null;
  return (
    <div className="absolute inset-0 z-10 flex items-center justify-center bg-card p-6" role={error ? "alert" : "status"}>
      <div className="text-center">
        {loading ? (
          <>
            <Loader2 className="mx-auto h-8 w-8 animate-spin text-primary" />
            <p className="mt-2 text-sm text-muted-foreground">{t("common.loading")}</p>
          </>
        ) : (
          <>
            <AlertCircle className="mx-auto h-8 w-8 text-destructive" />
            <p className="mt-2 max-w-sm text-sm text-destructive">{t(error === "key_missing" ? "audit.map.google_maps_key_missing" : "audit.map.google_maps_load_error")}</p>
            {error === "key_missing" && <p className="mt-2 max-w-sm text-xs text-muted-foreground">{t("audit.map.google_maps_key_hint")}</p>}
          </>
        )}
      </div>
    </div>
  );
}