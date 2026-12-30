import { Move, Square, Users, Wifi } from "lucide-react";
import { useTranslation } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const INDICATORS = [
  { key: "online", icon: Users, label: "audit.map.online_sessions", color: "text-emerald-600", bg: "bg-emerald-500/10", ring: "ring-emerald-500/20" },
  { key: "moving", icon: Move, label: "audit.map.moving", color: "text-blue-600", bg: "bg-blue-500/10", ring: "ring-blue-500/20" },
  { key: "stationary", icon: Square, label: "audit.map.stationary", color: "text-violet-600", bg: "bg-violet-500/10", ring: "ring-violet-500/20" },
  { key: "offline", icon: Wifi, label: "audit.map.offline_sessions", color: "text-slate-500", bg: "bg-slate-500/10", ring: "ring-slate-500/20" },
];

export default function AuditLocationSummary({ summary, error }) {
  const { t } = useTranslation();
  return (
    <div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {INDICATORS.map(({ key, icon: Icon, label, color, bg, ring }) => (
          <div
            key={key}
            className="relative overflow-hidden rounded-xl border border-border bg-card p-4 shadow-sm transition-all hover:shadow-md"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-muted-foreground">{t(label)}</p>
                <p className="mt-1 text-2xl font-bold text-card-foreground">
                  {summary?.[key] ?? <span className="text-muted-foreground">-</span>}
                </p>
              </div>
              <div className={cn("flex h-10 w-10 items-center justify-center rounded-xl ring-1", bg, ring)}>
                <Icon className={cn("h-5 w-5", color)} />
              </div>
            </div>
          </div>
        ))}
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-destructive">{t("audit.map.summary_error")}</p>
      )}
    </div>
  );
}