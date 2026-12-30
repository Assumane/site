import { MapPin, Users } from "lucide-react";
import { getActivityLocation, formatLocationTime } from "@/lib/auditLocations";
import { useTranslation } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const LOC_TYPE_COLORS = {
  gps: { bg: "bg-blue-500", text: "text-blue-600", dot: "bg-blue-500" },
  ip: { bg: "bg-amber-500", text: "text-amber-600", dot: "bg-amber-500" },
  stale: { bg: "bg-violet-500", text: "text-violet-600", dot: "bg-violet-500" },
  none: { bg: "bg-slate-400", text: "text-slate-400", dot: "bg-slate-400" },
};

function getLocType(activity, now) {
  const loc = getActivityLocation(activity, now);
  if (!loc) return "none";
  if (loc.stale) return "stale";
  return loc.type;
}

function getInitials(name) {
  return (name || "?")
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

export default function OnlineLocationUsers({ activities, selection, onSelect, now, hasMore, loadMore, fetchingMore }) {
  const { t, lang } = useTranslation();
  const locale = lang === "en" ? "en-GB" : "pt-MZ";

  return (
    <section className="rounded-2xl border border-border bg-card shadow-sm">
      <div className="flex items-center gap-2 border-b border-border px-4 py-3">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
          <Users className="h-4 w-4 text-primary" />
        </div>
        <h3 className="text-sm font-bold text-card-foreground">{t("audit.map.online_users")}</h3>
        <span className="ml-auto rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-bold text-primary">
          {activities.length}
        </span>
      </div>

      <div className="max-h-[480px] space-y-1.5 overflow-y-auto p-2">
        {!activities.length && (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-muted">
              <Users className="h-6 w-6 text-muted-foreground" />
            </div>
            <p className="text-sm text-muted-foreground">{t("audit.map.no_online")}</p>
          </div>
        )}

        {activities.map((activity) => {
          const location = getActivityLocation(activity, now);
          const locType = getLocType(activity, now);
          const colors = LOC_TYPE_COLORS[locType];
          const isSelected = selection?.id === activity.id;

          return (
            <button
              key={activity.id}
              type="button"
              disabled={!location}
              aria-pressed={isSelected}
              onClick={() => onSelect(activity)}
              className={cn(
                "group flex w-full items-center gap-3 rounded-xl border p-3 text-left transition-all duration-200 disabled:cursor-not-allowed",
                isSelected
                  ? "border-primary bg-primary/5 shadow-sm"
                  : "border-border hover:border-primary/30 hover:bg-muted/50 disabled:border-transparent disabled:opacity-50"
              )}
            >
              {/* Avatar with status ring */}
              <div className="relative shrink-0">
                <div
                  className={cn(
                    "flex h-10 w-10 items-center justify-center rounded-full text-xs font-bold text-white shadow-sm transition-transform group-hover:scale-105",
                    colors.bg
                  )}
                >
                  {getInitials(activity.user_name)}
                </div>
                <span
                  className={cn(
                    "absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-card",
                    colors.dot
                  )}
                />
              </div>

              {/* Content */}
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="truncate text-sm font-semibold text-card-foreground">{activity.user_name}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {activity.user_role || "-"} · {activity.current_page || "-"}
                </p>
                <div className="flex items-center gap-1.5">
                  <span className={cn("h-1.5 w-1.5 rounded-full", colors.dot)} />
                  <span className="text-xs font-medium text-muted-foreground">
                    {t(locType === "none" ? "audit.map.no_location" : locType === "stale" ? "audit.map.last_location" : locType === "gps" && !location.precise ? "audit.map.low_accuracy" : `audit.map.${locType}`)}
                  </span>
                </div>
                <p className="truncate text-xs text-muted-foreground">
                  {location?.type === "gps"
                    ? location.center.map((v) => v.toFixed(6)).join(", ")
                    : [activity.city, activity.country].filter(Boolean).join(", ") || "-"}
                </p>
                {location?.type === "gps" && (
                  <p className="text-xs text-muted-foreground">
                    {location.accuracy ? `${t("audit.map.accuracy")}: ±${Math.ceil(location.accuracy)} m` : t("audit.map.accuracy_unknown")}
                  </p>
                )}
              </div>

              {/* Right side */}
              <div className="flex shrink-0 flex-col items-end gap-1">
                {activity.last_seen && (
                  <span className="text-xs text-muted-foreground">
                    {formatLocationTime(activity.last_seen, locale).split(", ")[1] || formatLocationTime(activity.last_seen, locale)}
                  </span>
                )}
                {location && (
                  <span
                    className={cn(
                      "flex h-7 w-7 items-center justify-center rounded-lg transition-colors",
                      isSelected ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground group-hover:bg-primary/10 group-hover:text-primary"
                    )}
                  >
                    <MapPin className="h-3.5 w-3.5" />
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {hasMore && (
        <div className="border-t border-border p-2">
          <Button variant="outline" className="w-full" disabled={fetchingMore} onClick={loadMore}>
            {t(fetchingMore ? "common.loading" : "audit.map.load_more")}
          </Button>
        </div>
      )}
    </section>
  );
}