import { TrendingUp, TrendingDown, Minus } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Comparação entre Períodos — actual vs anterior com variação percentual.
 */
export default function ComparisonPanel({ section }) {
  const { currentLabel, previousLabel, items } = section;

  return (
    <div>
      <h3 className="text-lg font-semibold text-slate-800 mb-1">{section.title}</h3>
      <p className="text-xs text-slate-500 mb-3">
        <span className="font-medium text-slate-700">{currentLabel}</span> vs{" "}
        <span className="font-medium text-slate-700">{previousLabel}</span>
      </p>
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-[#213773] text-white">
              <th className="text-left px-4 py-2.5 font-medium">Indicador</th>
              <th className="text-right px-4 py-2.5 font-medium">{currentLabel}</th>
              <th className="text-right px-4 py-2.5 font-medium">{previousLabel}</th>
              <th className="text-right px-4 py-2.5 font-medium">Diferença</th>
              <th className="text-right px-4 py-2.5 font-medium">Variação %</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, i) => {
              const isUp = item.trend === "up";
              const isDown = item.trend === "down";
              return (
                <tr key={i} className={i % 2 === 0 ? "bg-slate-50" : "bg-white"}>
                  <td className="px-4 py-2.5 text-slate-700 font-medium">{item.label}</td>
                  <td className="px-4 py-2.5 text-right text-slate-800 font-semibold">
                    {fmt(item.current)}{item.unit ? ` ${item.unit}` : ""}
                  </td>
                  <td className="px-4 py-2.5 text-right text-slate-500">
                    {fmt(item.previous)}{item.unit ? ` ${item.unit}` : ""}
                  </td>
                  <td className={cn("px-4 py-2.5 text-right font-semibold", isUp && "text-emerald-600", isDown && "text-red-600", !isUp && !isDown && "text-slate-400")}>
                    {item.diff >= 0 ? "+" : ""}{fmt(item.diff)}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <span className={cn("inline-flex items-center gap-1 font-semibold", isUp && "text-emerald-600", isDown && "text-red-600", !isUp && !isDown && "text-slate-400")}>
                      {isUp && <TrendingUp className="w-3.5 h-3.5" />}
                      {isDown && <TrendingDown className="w-3.5 h-3.5" />}
                      {!isUp && !isDown && <Minus className="w-3.5 h-3.5" />}
                      {item.pct >= 0 ? "+" : ""}{item.pct.toFixed(1)}%
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function fmt(v) {
  if (v === undefined || v === null) return "—";
  if (typeof v !== "number") return String(v);
  return v.toLocaleString("pt-PT", { maximumFractionDigits: 1 });
}