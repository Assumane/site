import { useEffect, useRef } from "react";
import { CircleMarker, Popup, Tooltip } from "react-leaflet";
import { ExternalLink, Navigation, Clock, Smartphone, Globe, Activity } from "lucide-react";
import { activityIsMoving, formatLocationTime, getActivityLocation, isActivityOnline } from "@/lib/auditLocations";
import { useTranslation } from "@/lib/i18n";
import LocationAccuracyCircle from "@/components/audit/LocationAccuracyCircle";


const STATUS_COLORS = {
  moving: "#22c55e",
  stationary: "#3b82f6",
  offline: "#64748b",
  ip: "#f59e0b",
  stale: "#a78bfa",
};

export default function UserLocationMarker({ activity, selection, now }) {
  const markerRef = useRef(null);
  const { t, lang } = useTranslation();
  const location = getActivityLocation(activity, now);
  const online = isActivityOnline(activity, now);
  const moving = activityIsMoving(activity, now);
  const selected = selection?.id === activity.id;

  useEffect(() => {
    if (selected) {
      markerRef.current?.bringToFront();
      markerRef.current?.openPopup();
    }
  }, [selected, selection?.key]);

  if (!location) return null;

  const statusKey = !online ? "offline" : moving ? "moving" : location.type === "ip" ? "ip" : location.stale ? "stale" : "stationary";
  const color = STATUS_COLORS[statusKey];
  const radius = selected ? 13 : online ? 9 : 6;
  const fillOpacity = online ? 0.85 : 0.35;
  const weight = selected ? 3 : 2;

  const initials = (activity.user_name || "?")
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  const locale = lang === "en" ? "en-GB" : "pt-MZ";

  return (
    <>
      <LocationAccuracyCircle location={location} selected={selected} />
      {/* Pulsing ring for moving users */}
      {moving && (
        <CircleMarker
          center={location.center}
          radius={radius + 6}
          pathOptions={{
            color,
            fillColor: color,
            fillOpacity: 0.08,
            weight: 1,
            dashArray: "3 4",
          }}
          interactive={false}
        />
      )}

      <CircleMarker
        ref={markerRef}
        center={location.center}
        radius={radius}
        pathOptions={{ color, fillColor: color, fillOpacity, weight }}
      >
        <Tooltip sticky className="!rounded-lg !border-0 !bg-slate-900 !px-3 !py-1.5 !text-xs !text-white !shadow-lg">
          <span className="font-semibold">{activity.user_name}</span>
          <span className="text-slate-400"> · {t(`audit.map.${statusKey === "offline" ? "offline" : moving ? "moving" : "stationary"}`)}</span>
        </Tooltip>
        <Popup autoPan={false} className="audit-user-popup" maxWidth={300} minWidth={260}>
          <div className="space-y-3 p-1">
            {/* Header */}
            <div className="flex items-center gap-3 border-b border-slate-100 pb-3">
              <div
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-white shadow-sm"
                style={{ background: color }}
              >
                {initials}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-slate-900">{activity.user_name}</p>
                <p className="truncate text-xs text-slate-500">{activity.user_role || "-"} · {activity.user_email || ""}</p>
              </div>
            </div>

            {/* Status badge */}
            <div className="flex flex-wrap gap-1.5">
              <span
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold"
                style={{ background: `${color}1a`, color }}
              >
                <span className="h-1.5 w-1.5 rounded-full" style={{ background: color }} />
                {t(`audit.map.${statusKey === "offline" ? "offline" : moving ? "moving" : "stationary"}`)}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
                {t(location.stale ? "audit.map.last_location" : location.type === "gps" && !location.precise ? "audit.map.low_accuracy" : `audit.map.${location.type}`)}
              </span>
            </div>

            {/* Details grid */}
            <div className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
              <div className="col-span-2 flex items-center gap-1.5 text-slate-600">
                <Navigation className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                <span className="font-mono">{location.center.map((v) => v.toFixed(6)).join(", ")}</span>
              </div>
              {location.type === "gps" && (
                <div className="col-span-2 flex items-center gap-1.5 text-slate-600">
                  <Activity className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  {location.accuracy ? `${t("audit.map.accuracy")}: ±${Math.ceil(location.accuracy)} m` : t("audit.map.accuracy_unknown")}
                </div>
              )}
              {location.type === "gps" && (
                <div className="flex items-center gap-1.5 text-slate-600">
                  <Activity className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  {Math.max(0, Number(activity.gps_speed) || 0).toFixed(1)} m/s
                </div>
              )}
              <div className="flex items-center gap-1.5 text-slate-600">
                <Clock className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                {formatLocationTime(location.time, locale)}
              </div>
              {location.type === "ip" && (
                <div className="flex items-center gap-1.5 text-slate-600">
                  <Globe className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  {[activity.city, activity.country].filter(Boolean).join(", ") || "-"}
                </div>
              )}
              <div className="col-span-2 flex items-center gap-1.5 text-slate-600">
                <Smartphone className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                {activity.device || "-"} · {activity.browser || "-"}
              </div>
              <div className="col-span-2 flex items-center gap-1.5 text-slate-600">
                <Clock className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                {t("audit.map.last_seen")}: {formatLocationTime(activity.last_seen, locale)}
              </div>
            </div>

            {/* Notes */}
            {location.type === "ip" && (
              <p className="rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs text-amber-700">{t("audit.map.ip_note")}</p>
            )}
            {location.stale && (
              <p className="rounded-lg bg-violet-50 px-2.5 py-1.5 text-xs text-violet-700">{t("audit.map.stale_note")}</p>
            )}
            {location.type === "gps" && !location.stale && !location.precise && (
              <p className="rounded-lg bg-muted px-2.5 py-1.5 text-xs text-muted-foreground">
                {location.accuracy ? t("audit.map.gps_low_accuracy", { accuracy: Math.ceil(location.accuracy) }) : t("audit.map.accuracy_unknown")}
              </p>
            )}

            {/* Action */}
            <a
              className="flex items-center justify-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
              href={`https://www.google.com/maps?q=${location.center.join(",")}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              {t("audit.map.external")}
            </a>
          </div>
        </Popup>
      </CircleMarker>
    </>
  );
}