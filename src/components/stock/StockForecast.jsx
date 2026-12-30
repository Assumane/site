import { useMemo } from "react";
import { TrendingDown, AlertTriangle, CheckCircle, Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import { subDays, isAfter } from "date-fns";

function forecastDays(part, movements) {
  const thirtyDaysAgo = subDays(new Date(), 30);
  const recent = movements.filter(
    m => m.part_id === part.id && m.movement_type === "saida" && isAfter(new Date(m.date), thirtyDaysAgo)
  );
  const totalOut = recent.reduce((s, m) => s + (m.quantity || 0), 0);
  const dailyRate = totalOut / 30;
  if (dailyRate <= 0) return null;
  const daysLeft = Math.floor((part.current_stock || 0) / dailyRate);
  return { daysLeft, dailyRate: dailyRate.toFixed(2) };
}

function ForecastBadge({ days }) {
  if (days === null) return <span className="text-xs text-slate-400">Sem consumo recente</span>;
  if (days <= 7)  return <span className="flex items-center gap-1 text-xs text-red-600 font-semibold"><AlertTriangle className="w-3.5 h-3.5" />Esgota em ~{days} dias</span>;
  if (days <= 21) return <span className="flex items-center gap-1 text-xs text-amber-600 font-semibold"><Clock className="w-3.5 h-3.5" />~{days} dias restantes</span>;
  return <span className="flex items-center gap-1 text-xs text-emerald-600"><CheckCircle className="w-3.5 h-3.5" />~{days} dias de stock</span>;
}

export default function StockForecast({ parts, movements }) {
  const forecasts = useMemo(() =>
    parts
      .map(part => ({ part, forecast: forecastDays(part, movements) }))
      .filter(f => f.forecast !== null)
      .sort((a, b) => (a.forecast?.daysLeft ?? 999) - (b.forecast?.daysLeft ?? 999)),
    [parts, movements]
  );

  const critical = forecasts.filter(f => f.forecast && f.forecast.daysLeft <= 7);
  const warning  = forecasts.filter(f => f.forecast && f.forecast.daysLeft > 7 && f.forecast.daysLeft <= 21);
  const ok       = forecasts.filter(f => f.forecast && f.forecast.daysLeft > 21);

  if (forecasts.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-8 text-center">
        <TrendingDown className="w-8 h-8 text-slate-300 mx-auto mb-2" />
        <p className="text-slate-400 text-sm">Sem dados de consumo suficientes para previsão.</p>
        <p className="text-slate-300 text-xs mt-1">São necessários movimentos de saída nos últimos 30 dias.</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2">
        <TrendingDown className="w-4 h-4 text-blue-500" />
        <h3 className="font-semibold text-slate-800 text-sm">Previsão de Esgotamento de Stock</h3>
        <span className="ml-auto text-xs text-slate-400">Baseado nos últimos 30 dias</span>
      </div>

      {/* Summary badges */}
      <div className="grid grid-cols-3 divide-x divide-slate-100 border-b border-slate-100">
        <div className="px-4 py-3 text-center">
          <p className="text-xl font-bold text-red-600">{critical.length}</p>
          <p className="text-xs text-slate-400 mt-0.5">Críticos (&lt;7d)</p>
        </div>
        <div className="px-4 py-3 text-center">
          <p className="text-xl font-bold text-amber-500">{warning.length}</p>
          <p className="text-xs text-slate-400 mt-0.5">Atenção (7–21d)</p>
        </div>
        <div className="px-4 py-3 text-center">
          <p className="text-xl font-bold text-emerald-500">{ok.length}</p>
          <p className="text-xs text-slate-400 mt-0.5">OK (&gt;21d)</p>
        </div>
      </div>

      <div className="divide-y divide-slate-50 max-h-72 overflow-y-auto">
        {forecasts.map(({ part, forecast }) => {
          const pct = Math.min(100, Math.max(0, (forecast.daysLeft / 30) * 100));
          const color = forecast.daysLeft <= 7 ? "bg-red-500" : forecast.daysLeft <= 21 ? "bg-amber-400" : "bg-emerald-500";
          const bgColor = forecast.daysLeft <= 7 ? "bg-red-50" : forecast.daysLeft <= 21 ? "bg-amber-50" : "bg-slate-50";
          return (
            <div key={part.id} className={cn("px-5 py-3 flex items-center gap-4", bgColor)}>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-semibold text-slate-800 truncate">{part.name}</p>
                  <span className="text-xs text-slate-400 font-mono flex-shrink-0">{part.code}</span>
                </div>
                <div className="flex items-center gap-3 mt-1.5">
                  <div className="flex-1 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                    <div className={cn("h-full rounded-full transition-all", color)} style={{ width: `${pct}%` }} />
                  </div>
                  <ForecastBadge days={forecast.daysLeft} />
                </div>
              </div>
              <div className="text-right flex-shrink-0">
                <p className="text-sm font-bold text-slate-700">{part.current_stock ?? 0} un.</p>
                <p className="text-xs text-slate-400">{forecast.dailyRate}/dia</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}