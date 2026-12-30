import { useMemo } from "react";
import { cn } from "@/lib/utils";
import { calculateStockStatus, formatMZN, calculateRecommendedPurchase } from "@/lib/partsIntelligence";
import { AlertTriangle, Package, TrendingDown } from "lucide-react";

export default function PartsStock({ parts, onMovement, onRFQ }) {
  const stockData = useMemo(() => parts.map(part => {
    const { status, statusLabel, statusColor } = calculateStockStatus(part);
    const { recommended, recommendedDate } = calculateRecommendedPurchase(part);
    const available = (part.current_stock || 0) - (part.stock_reserved || 0);
    const stockValue = (part.avg_price || part.cost || 0) * (part.current_stock || 0);
    const pctMax = part.max_stock > 0 ? Math.min(100, (part.current_stock / part.max_stock) * 100) : 0;
    return { part, status, statusLabel, statusColor, recommended, recommendedDate, available, stockValue, pctMax };
  }).sort((a, b) => {
    const order = { rupture: 0, critical: 1, warning: 2, normal: 3 };
    return order[a.status] - order[b.status];
  }), [parts]);

  const colorMap = { green: "bg-emerald-500", yellow: "bg-yellow-500", orange: "bg-orange-500", red: "bg-red-500" };
  const textMap = { green: "text-emerald-600", yellow: "text-yellow-600", orange: "text-orange-600", red: "text-red-600" };

  return (
    <div className="space-y-3">
      {stockData.length === 0 ? (
        <p className="text-center text-slate-400 py-12 text-sm">Sem peças em stock</p>
      ) : stockData.map(({ part, status, statusLabel, statusColor, recommended, recommendedDate, available, stockValue, pctMax }) => (
        <div key={part.id} className="rounded-xl border border-slate-100 p-3">
          <div className="flex items-center justify-between mb-2">
            <div className="min-w-0 flex-1">
              <p className="font-bold text-sm text-slate-800 truncate">{part.name}</p>
              <p className="text-xs text-slate-400">{part.code} · {part.corridor || "Sem site"}</p>
            </div>
            <div className="flex items-center gap-3 flex-shrink-0">
              <div className="text-right">
                <p className="text-xs text-slate-400">Disponível</p>
                <p className={cn("font-bold text-sm", textMap[statusColor])}>{available} {part.unit || "un"}</p>
              </div>
              <span className={cn("text-[10px] font-bold px-2 py-1 rounded-full",
                status === "rupture" ? "bg-red-100 text-red-700" : status === "critical" ? "bg-orange-100 text-orange-700" : status === "warning" ? "bg-yellow-100 text-yellow-700" : "bg-emerald-100 text-emerald-700")}>
                {statusLabel}
              </span>
            </div>
          </div>

          {/* Stock bar */}
          <div className="flex items-center gap-2 mb-2">
            <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden relative">
              <div className={cn("h-full rounded-full transition-all", colorMap[statusColor])} style={{ width: `${pctMax}%` }} />
              {part.min_stock > 0 && part.max_stock > 0 && (
                <div className="absolute top-0 h-full w-0.5 bg-slate-400" style={{ left: `${(part.min_stock / part.max_stock) * 100}%` }} title="Mínimo" />
              )}
            </div>
            <span className="text-xs text-slate-500 w-24 text-right">{part.current_stock}/{part.max_stock || "∞"}</span>
          </div>

          <div className="flex items-center justify-between text-xs text-slate-500">
            <div className="flex items-center gap-3">
              <span>Reservado: <strong className="text-slate-700">{part.stock_reserved || 0}</strong></span>
              <span>Trânsito: <strong className="text-slate-700">{part.stock_in_transit || 0}</strong></span>
              <span>Valor: <strong className="text-slate-700">{formatMZN(stockValue)}</strong></span>
            </div>
            <div className="flex gap-1">
              {recommended > 0 && (
                <span className="text-blue-600 font-medium">Recomendado: {recommended} un</span>
              )}
              <button onClick={() => onMovement(part, "saida")} className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-600">Saída</button>
              <button onClick={() => onMovement(part, "entrada")} className="px-2 py-1 rounded bg-emerald-100 hover:bg-emerald-200 text-emerald-600">Entrada</button>
              <button onClick={() => onRFQ(part)} className="px-2 py-1 rounded bg-amber-100 hover:bg-amber-200 text-amber-600">RFQ</button>
            </div>
          </div>
          {recommendedDate && (
            <p className="text-[11px] text-blue-500 mt-1 flex items-center gap-1"><TrendingDown className="w-3 h-3" />{recommendedDate}</p>
          )}
        </div>
      ))}
    </div>
  );
}