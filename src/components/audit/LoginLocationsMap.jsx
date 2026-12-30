import { useRef, useState } from "react";
import { Loader2, Navigation } from "lucide-react";
import { useAuditMapActivities } from "@/hooks/useAuditMapActivities";
import { getActivityLocation, isActivityOnline } from "@/lib/auditLocations";
import { useTranslation } from "@/lib/i18n";
import AuditLocationSummary from "@/components/audit/AuditLocationSummary";
import GoogleMapsCanvas from "@/components/audit/GoogleMapsCanvas";
import OnlineLocationUsers from "@/components/audit/OnlineLocationUsers";
import { Button } from "@/components/ui/button";
import GpsLocationControl from "@/components/audit/GpsLocationControl";

export default function LoginLocationsMap() {
  const { t } = useTranslation();
  const mapRef = useRef(null);
  const [selection, setSelection] = useState(null);
  const { activities, summary, summaryError, now, isPending, isError, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } = useAuditMapActivities();
  const online = activities.filter((a) => isActivityOnline(a, now));

  const focusUser = (activity) => {
    const location = getActivityLocation(activity, now);
    if (!location) return;
    setSelection({ id: activity.id, center: location.center, zoom: location.type === "gps" ? 17 : 13, key: Date.now() });
    mapRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  };

  return (
    <div className="space-y-5">
      {/* Instructions banner */}
      <div className="flex items-start gap-3 rounded-xl border border-blue-200/30 bg-blue-950/30 px-4 py-3">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/20">
          <Navigation className="h-4 w-4 text-primary" />
        </div>
        <p className="text-sm text-slate-300">{t("audit.map.instructions")}</p>
      </div>

      <GpsLocationControl />
      <AuditLocationSummary summary={summary} error={summaryError} />

      {isPending ? (
        <div className="flex flex-col items-center justify-center py-20" role="status" aria-label={t("common.loading")}>
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="mt-3 text-sm text-muted-foreground">{t("common.loading")}</p>
        </div>
      ) : (
        <>
          {isError && (
            <div className="flex items-center justify-between rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3">
              <p role="alert" className="text-sm text-destructive">{t("audit.map.load_error")}</p>
              <Button variant="outline" size="sm" onClick={() => refetch()}>{t("common.refresh")}</Button>
            </div>
          )}

          <div className="grid items-start gap-5 lg:grid-cols-3">
            <OnlineLocationUsers
              activities={online}
              selection={selection}
              onSelect={focusUser}
              now={now}
              hasMore={hasNextPage}
              loadMore={() => fetchNextPage()}
              fetchingMore={isFetchingNextPage}
            />
            <div ref={mapRef} className="min-w-0 lg:col-span-2">
              <GoogleMapsCanvas activities={activities} selection={selection} now={now} />
            </div>
          </div>
        </>
      )}
    </div>
  );
}