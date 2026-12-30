import { useMemo } from "react";
import { cn } from "@/lib/utils";
import { calculateStockStatus, calculateRecommendedPurchase, formatMZN } from "@/lib/partsIntelligence";
import { TrendingDown, AlertCircle, CheckCircle2 } from "lucide-react";

export default function PartsForecast({ parts }) {
  const forecasts = useMemo(() => parts.map(part => {
    const { statusLabel, statusColor, ruptureForecastMonths } = calculateStockStatus(part);
    const { recommended, recommendedDate, available, safetyStock } = calculateRecommendedPurchase(part);
    return { part, statusLabel, statusColor, ruptureForecastMonths, recommended, recommendedDate, available, safetyStock };
  }).sort((a, b) => (a.ruptureForecastMonths ?? 999) - (b.ruptureForecastMonths ?? 999)), [parts]);

  const colorClasses = {
    green: { bg: "bg-emerald-50", border: "border-emerald-200", text: "text-emerald-700", dot: "bg-emerald-500" },
    yellow: { bg: "bg-yellow-50", border: "border-yellow-200", text: "text-yellow-700", dot: "bg-yellow-500" },
    orange: { bg: "bg-orange-50", border: "border-orange-200", text: "text-orange-700", dot: "bg-orange-500" },
    red: { bg: "bg-red-50", border: "border-red-200", text: "text-red-700", dot: "bg-red-500" },
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-4 gap-2 mb-2">
        {[
          { label: "Normal", color: "bg-emerald-500" },
          { label: "Atenção", color: "bg-yellow-500" },
          { label: "Crítico", color: "bg-orange-500" },
          { label: "Ruptura", color: "bg-red-500" },
        ].map(s => (
          <div key={s.label} className="flex items-center gap-1.5 text-xs">
            <div className={cn("w-2.5 h-2.5 rounded-full", s.color)} />
            <span className="text-slate-600">{s.label}</span>
          </div>
        ))}
      </div>

      {forecasts.length === 0 ? (
        <p className="text-center text-slate-400 py-12 text-sm">Sem peças para analisar</p>
      ) : forecasts.map(({ part, statusLabel, statusColor, ruptureForecastMonths, recommended, recommendedDate, available, safetyStock }) => {
        const c = colorClasses[statusColor];
        return (
          <div key={part.id} className={cn("rounded-xl border p-3", c.bg, c.border)}>
            <div className="flex items-center justify-between mb-2">
              <div className="min-w-0 flex-1">
                <p className="font-bold text-sm text-slate-800 truncate">{part.name}</p>
                <p className="text-xs text-slate-500">{part.code} · Consumo: {part.avg_consumption || 0}/mês</p>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <div className={cn("w-2.5 h-2.5 rounded-full", c.dot)} />
                <span className={cn("text-xs font-bold", c.text)}>{statusLabel}</span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-xs">
              <div className="bg-white/60 rounded-lg p-2">
                <p className="text-slate-400">Disponível</p>
                <p className="font-bold text-slate-700">{available} {part.unit || "un"}</p>
              </div>
              <div className="bg-white/60 rounded-lg p-2">
                <p className="text-slate-400">Ruptura em</p>
                <p className="font-bold text-slate-700">{ruptureForecastMonths != null ? `${ruptureForecastMonths.toFixed(1)} meses` : "—"}</p>
              </div>
              <div className="bg-white/60 rounded-lg p-2">
                <p className="text-slate-400">Safety Stock</p>
                <p className="font-bold text-slate-700">{safetyStock} {part.unit || "un"}</p>
              </div>
            </div>

            {recommended > 0 && (
              <div className="mt-2 flex items-center gap-2 text-xs bg-blue-50 rounded-lg p-2">
                <TrendingDown className="w-3.5 h-3.5 text-blue-500 flex-shrink-0" />
                <span className="text-blue-700">Recomendado: <strong>{recommended} {part.unit || "un"}</strong> · {recommendedDate || "—"}</span>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}