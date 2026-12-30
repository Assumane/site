import { useMemo } from "react";
import { detectSavingsOpportunities, formatMZN } from "@/lib/partsIntelligence";
import { PiggyBank, TrendingDown, AlertTriangle, Package } from "lucide-react";
import { cn } from "@/lib/utils";

const TYPE_CONFIG = {
  fornecedor_alternativo: { icon: TrendingDown, color: "blue", label: "Fornecedor Alternativo" },
  excesso_stock: { icon: AlertTriangle, color: "orange", label: "Excesso de Stock" },
  peca_obsoleta: { icon: Package, color: "red", label: "Peça Obsoleta" },
};

export default function PartsSavings({ parts, priceHistory }) {
  const opportunities = useMemo(() => detectSavingsOpportunities(parts, priceHistory, []), [parts, priceHistory]);
  const totalSavings = opportunities.reduce((a, o) => a + (o.potentialSavings || o.excessValue || o.value || 0), 0);

  const colorMap = {
    blue: { bg: "bg-blue-50", border: "border-blue-200", text: "text-blue-700", icon: "text-blue-500" },
    orange: { bg: "bg-orange-50", border: "border-orange-200", text: "text-orange-700", icon: "text-orange-500" },
    red: { bg: "bg-red-50", border: "border-red-200", text: "text-red-700", icon: "text-red-500" },
  };

  return (
    <div className="space-y-4">
      {/* Total savings banner */}
      <div className="rounded-xl border border-green-200 bg-gradient-to-r from-green-50 to-emerald-50 p-4 flex items-center gap-3">
        <div className="w-12 h-12 rounded-full bg-green-500 flex items-center justify-center flex-shrink-0">
          <PiggyBank className="w-6 h-6 text-white" />
        </div>
        <div>
          <p className="text-sm text-green-700 font-medium">Economia Total Potencial</p>
          <p className="text-2xl font-bold text-green-800">{formatMZN(totalSavings)}</p>
          <p className="text-xs text-green-600">{opportunities.length} oportunidades identificadas</p>
        </div>
      </div>

      {/* Opportunities list */}
      {opportunities.length === 0 ? (
        <div className="text-center py-12">
          <PiggyBank className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="text-slate-500 text-sm">Nenhuma oportunidade de economia identificada</p>
          <p className="text-slate-400 text-xs mt-1">O sistema continua a analisar o histórico de compras</p>
        </div>
      ) : (
        <div className="space-y-2">
          {opportunities.map((o, i) => {
            const cfg = TYPE_CONFIG[o.type] || TYPE_CONFIG.excesso_stock;
            const c = colorMap[cfg.color];
            const Icon = cfg.icon;
            const value = o.potentialSavings || o.excessValue || o.value || 0;
            return (
              <div key={i} className={cn("rounded-xl border p-3", c.bg, c.border)}>
                <div className="flex items-start gap-3">
                  <Icon className={cn("w-5 h-5 flex-shrink-0 mt-0.5", c.icon)} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className={cn("text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-white", c.text)}>{cfg.label}</span>
                      <span className="text-sm font-bold text-green-700">{formatMZN(value)}</span>
                    </div>
                    <p className="text-sm text-slate-700">{o.message}</p>
                    {o.type === "fornecedor_alternativo" && (
                      <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                        <div className="bg-white/60 rounded-lg p-2">
                          <p className="text-slate-400">Actual: {o.currentSupplier}</p>
                          <p className="font-bold text-slate-700">{formatMZN(o.currentPrice)}/un</p>
                        </div>
                        <div className="bg-white/60 rounded-lg p-2">
                          <p className="text-slate-400">Alternativo: {o.cheaperSupplier}</p>
                          <p className="font-bold text-green-700">{formatMZN(o.cheaperPrice)}/un</p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}