import { useState } from "react";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent } from "@/components/ui/dropdown-menu";
import { useSyncStatus } from "@/lib/realtimeSyncContext";
import { useTranslation } from "@/lib/i18n";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { Radio, RefreshCw, WifiOff, CheckCircle2 } from "lucide-react";

const STATUS_CONFIG = {
  synced: {
    color: "bg-emerald-500",
    labelKey: "sync.realtime",
    Icon: Radio,
    textColor: "text-emerald-700",
    bgColor: "bg-emerald-50",
    borderColor: "border-emerald-200",
    pulse: false,
  },
  syncing: {
    color: "bg-blue-500",
    labelKey: "sync.synced",
    Icon: CheckCircle2,
    textColor: "text-blue-700",
    bgColor: "bg-blue-50",
    borderColor: "border-blue-200",
    pulse: false,
  },
  reconnecting: {
    color: "bg-amber-500",
    labelKey: "sync.reconnecting",
    Icon: RefreshCw,
    textColor: "text-amber-700",
    bgColor: "bg-amber-50",
    borderColor: "border-amber-200",
    pulse: true,
  },
  offline: {
    color: "bg-red-500",
    labelKey: "sync.offline",
    Icon: WifiOff,
    textColor: "text-red-700",
    bgColor: "bg-red-50",
    borderColor: "border-red-200",
    pulse: true,
  },
};

export default function SyncStatusIndicator() {
  const { status, lastSync, lastRefresh, pendingCount, refresh } = useSyncStatus();
  const { t } = useTranslation();
  const [refreshing, setRefreshing] = useState(false);

  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.synced;
  const Icon = cfg.Icon;

  const handleRefresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    try {
      await refresh?.();
    } finally {
      setTimeout(() => setRefreshing(false), 600);
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className={cn("flex items-center gap-1.5 px-2.5 py-1 rounded-full border transition-colors", cfg.bgColor, cfg.borderColor)}>
          <div className={cn("w-2 h-2 rounded-full", cfg.color, cfg.pulse && "animate-pulse")} />
          <Icon className={cn("w-3.5 h-3.5", cfg.textColor, cfg.pulse && "animate-spin")} />
          <span className={cn("font-medium text-sm hidden sm:inline", cfg.textColor)}>{t(cfg.labelKey)}</span>
          {pendingCount > 0 && <span className="text-xs font-bold text-amber-600">({pendingCount})</span>}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64 bg-slate-900 border-slate-700">
        <div className="p-3 space-y-2 text-xs">
          <div className="flex items-center gap-2 pb-2 border-b border-slate-700">
            <Icon className={cn("w-4 h-4", cfg.textColor, cfg.pulse && "animate-spin")} />
            <span className="font-semibold text-white text-sm">{t(cfg.labelKey)}</span>
          </div>
          <div className="text-slate-400">{t("sync.last_sync")}</div>
          <div className="text-white">{format(lastRefresh || lastSync, "dd/MM/yyyy HH:mm:ss")}</div>
          {pendingCount > 0 && (
            <div className="pt-2 border-t border-slate-700">
              <div className="text-amber-400 font-medium">{t("sync.pending", { count: pendingCount })}</div>
              <div className="text-slate-500 text-xs mt-0.5">{t("sync.pending_note")}</div>
            </div>
          )}
          {status === "reconnecting" && (
            <div className="pt-2 border-t border-slate-700 text-amber-400">{t("sync.reconnect_note")}</div>
          )}
          {status === "synced" && (
            <div className="pt-2 border-t border-slate-700 text-slate-500">{t("sync.realtime_note")}</div>
          )}
          {status === "syncing" && (
            <div className="pt-2 border-t border-slate-700 text-blue-400">{t("sync.syncing_note")}</div>
          )}
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className="mt-2 w-full flex items-center justify-center gap-2 rounded-md border border-slate-700 bg-slate-800 px-3 py-2 text-white text-sm font-medium hover:bg-slate-700 disabled:opacity-60"
          >
            <RefreshCw className={cn("w-3.5 h-3.5", refreshing && "animate-spin")} />
            {refreshing ? t("sync.refreshing") : t("sync.refresh")}
          </button>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}