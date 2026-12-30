import { cn } from "@/lib/utils";
import { AlertTriangle } from "lucide-react";

export default function StockLevelBar({ part, compact = false }) {
  const stock = part.current_stock ?? 0;
  const min = part.min_stock ?? 0;
  const max = Math.max(min * 2, stock, 1);
  const pct = Math.min(100, (stock / max) * 100);
  const isEmpty = stock === 0;
  const isLow = stock <= min && min > 0;

  const barColor = isEmpty
    ? "bg-red-500"
    : isLow
    ? "bg-orange-400"
    : "bg-emerald-500";

  if (compact) {
    return (
      <div className="flex items-center gap-2 w-full">
        <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
          <div className={cn("h-full rounded-full transition-all", barColor)} style={{ width: `${pct}%` }} />
        </div>
        <span className={cn("text-xs font-bold tabular-nums w-8 text-right", isEmpty ? "text-red-600" : isLow ? "text-orange-600" : "text-slate-700")}>
          {stock}
        </span>
        {isLow && <AlertTriangle className="w-3.5 h-3.5 text-orange-500 flex-shrink-0" />}
      </div>
    );
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-1">
        <span className="text-xs text-slate-500">Stock actual</span>
        <span className={cn("text-sm font-bold tabular-nums", isEmpty ? "text-red-600" : isLow ? "text-orange-600" : "text-slate-800")}>
          {stock} <span className="text-xs font-normal text-slate-400">/ mín. {min}</span>
        </span>
      </div>
      <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
        <div className={cn("h-full rounded-full transition-all duration-500", barColor)} style={{ width: `${pct}%` }} />
      </div>
      {isLow && (
        <p className="text-xs text-orange-600 mt-1 flex items-center gap-1">
          <AlertTriangle className="w-3 h-3" />
          {isEmpty ? "Sem stock!" : `Abaixo do mínimo (${min})`}
        </p>
      )}
    </div>
  );
}