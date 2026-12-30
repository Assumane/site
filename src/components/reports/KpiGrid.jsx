import { TrendingUp, TrendingDown, Minus } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Renders KPI cards with value, unit, and variation indicator.
 */
export default function KpiGrid({ items }) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
      {items.map((item, i) => {
        const variation = item.variation;
        const isUp = variation && variation.diff > 0;
        const isDown = variation && variation.diff < 0;
        const isFlat = variation && variation.diff === 0;
        return (
          <div
            key={i}
            className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm hover:shadow-md transition-shadow"
          >
            <p className="text-xs font-medium text-slate-500 mb-1 truncate">{item.label}</p>
            <div className="flex items-baseline gap-1">
              <span className="text-2xl font-bold text-slate-800">
                {typeof item.value === "number" && !Number.isInteger(item.value)
                  ? item.value.toFixed(1)
                  : item.value}
              </span>
              {item.unit && (
                <span className="text-sm text-slate-400 font-medium">{item.unit}</span>
              )}
            </div>
            {item.percentage !== undefined && item.percentage > 0 && (
              <p className="text-xs text-blue-600 font-medium mt-1">
                {item.percentage.toFixed(1)}% do total
              </p>
            )}
            {variation && (
              <div className="flex items-center gap-1 mt-1">
                {isUp && <TrendingUp className="w-3 h-3 text-emerald-600" />}
                {isDown && <TrendingDown className="w-3 h-3 text-red-600" />}
                {isFlat && <Minus className="w-3 h-3 text-slate-400" />}
                <span
                  className={cn(
                    "text-xs font-medium",
                    isUp && "text-emerald-600",
                    isDown && "text-red-600",
                    isFlat && "text-slate-400"
                  )}
                >
                  {isUp ? "+" : ""}{variation.diff}
                  {" "}
                  ({isUp ? "+" : ""}{variation.pct.toFixed(1)}%)
                </span>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}