import { cn } from "@/lib/utils";

const PRESENCE_CONFIG = {
  available: { color: "bg-green-500", label: "Disponível" },
  busy: { color: "bg-red-500", label: "Ocupado" },
  away: { color: "bg-yellow-500", label: "Ausente" },
  offline: { color: "bg-slate-400", label: "Offline" },
  in_meeting: { color: "bg-purple-500", label: "Em reunião" },
  dnd: { color: "bg-slate-600", label: "Não incomodar" },
};

export default function PresenceIndicator({ status, size = "sm", showLabel = false }) {
  const config = PRESENCE_CONFIG[status] || PRESENCE_CONFIG.offline;
  const dot = size === "sm" ? "w-2.5 h-2.5" : "w-3 h-3";
  return (
    <span className="inline-flex items-center gap-1">
      <span className={cn("rounded-full ring-2 ring-white", config.color, dot)} />
      {showLabel && <span className="text-xs text-slate-500">{config.label}</span>}
    </span>
  );
}

export { PRESENCE_CONFIG };