import { cn } from "@/lib/utils";

export default function KpiGauge({ label, value, unit, max, color, sub, trend }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;

  const colorMap = {
    green: { bar: "bg-emerald-400", text: "text-emerald-300", bg: "bg-emerald-500/10 border-emerald-400/20" },
    blue: { bar: "bg-blue-400", text: "text-blue-300", bg: "bg-blue-500/10 border-blue-400/20" },
    amber: { bar: "bg-amber-400", text: "text-amber-300", bg: "bg-amber-500/10 border-amber-400/20" },
    red: { bar: "bg-red-400", text: "text-red-300", bg: "bg-red-500/10 border-red-400/20" },
    purple: { bar: "bg-purple-400", text: "text-purple-300", bg: "bg-purple-500/10 border-purple-400/20" },
  };
  const c = colorMap[color] || colorMap.blue;

  return (
    <div className={cn("rounded-2xl border backdrop-blur-sm p-5", c.bg)}>
      <div className="flex items-end justify-between mb-3">
        <div>
          <p className={cn("text-3xl font-bold", c.text)}>{value}<span className="text-base font-normal ml-1 opacity-70">{unit}</span></p>
          <p className="text-xs text-slate-300 font-medium mt-0.5">{label}</p>
          {sub && <p className="text-xs text-slate-500 mt-0.5">{sub}</p>}
        </div>
        {trend !== undefined && (
          <span className={cn("text-xs font-semibold px-2 py-0.5 rounded-full", trend >= 0 ? "bg-emerald-500/20 text-emerald-300" : "bg-red-500/20 text-red-300")}>
            {trend >= 0 ? "▲" : "▼"} {Math.abs(trend)}%
          </span>
        )}
      </div>
      <div className="h-2 w-full bg-white/10 rounded-full overflow-hidden">
        <div className={cn("h-full rounded-full transition-all duration-700", c.bar)} style={{ width: `${pct}%` }} />
      </div>
      <div className="flex justify-between text-xs text-slate-500 mt-1">
        <span>0</span>
        <span>{max}{unit}</span>
      </div>
    </div>
  );
}