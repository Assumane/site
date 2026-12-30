import { useMemo } from "react";
import { cn } from "@/lib/utils";
import { detectAnomalies } from "@/lib/partsIntelligence";
import { getStockAlerts } from "@/lib/stockAlert";
import { AlertTriangle, AlertCircle, Info, ShieldAlert, Package2 } from "lucide-react";
import StockAlertCard from "@/components/parts/StockAlertCard";

const SEVERITY_CONFIG = {
  critica: { icon: ShieldAlert, bg: "bg-red-50", border: "border-red-200", text: "text-red-700", iconColor: "text-red-500", label: "Crítica" },
  alta: { icon: AlertCircle, bg: "bg-orange-50", border: "border-orange-200", text: "text-orange-700", iconColor: "text-orange-500", label: "Alta" },
  media: { icon: AlertTriangle, bg: "bg-yellow-50", border: "border-yellow-200", text: "text-yellow-700", iconColor: "text-yellow-500", label: "Média" },
  baixa: { icon: Info, bg: "bg-slate-50", border: "border-slate-200", text: "text-slate-600", iconColor: "text-slate-400", label: "Baixa" },
};

const TYPE_LABELS = {
  stock_negativo: "Stock Negativo",
  stock_baixo: "Stock Baixo",
  sem_movimento: "Sem Movimento",
  preco_acima_media: "Preço Acima da Média",
  compras_duplicadas: "Compras Duplicadas",
};

// Tipos de anomalia relacionados com stock mínimo — apresentados no formato
// profissional padronizado SIGMA-MECTS.
const STOCK_ANOMALY_TYPES = new Set(["stock_baixo", "stock_negativo"]);

export default function PartsAlerts({ parts, movements, priceHistory, purchaseRequests }) {
  const anomalies = useMemo(() => detectAnomalies(parts, movements, priceHistory, purchaseRequests),
    [parts, movements, priceHistory, purchaseRequests]);

  const stockAlerts = useMemo(() => getStockAlerts(parts), [parts]);

  const bySeverity = useMemo(() => {
    const groups = { critica: [], alta: [], media: [], baixa: [] };
    anomalies.forEach(a => groups[a.severity]?.push(a));
    return groups;
  }, [anomalies]);

  // Anomalias não-stock (preço, duplicadas, sem movimento) — mantêm o formato
  // compacto existente, apenas as de stock usam o cartão profissional.
  const otherAnomalies = useMemo(
    () => anomalies.filter(a => !STOCK_ANOMALY_TYPES.has(a.type)),
    [anomalies]
  );

  return (
    <div className="space-y-5">
      {/* Summary */}
      <div className="grid grid-cols-4 gap-2">
        {Object.entries(bySeverity).map(([sev, items]) => {
          const cfg = SEVERITY_CONFIG[sev];
          return (
            <div key={sev} className={cn("rounded-xl border p-3 text-center", cfg.bg, cfg.border)}>
              <p className={cn("text-2xl font-bold", cfg.text)}>{items.length}</p>
              <p className={cn("text-xs font-medium", cfg.text)}>{cfg.label}</p>
            </div>
          );
        })}
      </div>

      {/* Alertas de stock — formato profissional padronizado */}
      {stockAlerts.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Package2 className="w-4 h-4 text-slate-600" />
            <h3 className="text-sm font-bold text-slate-700">Alertas de Stock Crítico</h3>
            <span className="ml-auto text-xs text-slate-500">{stockAlerts.length} artigo(s)</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {stockAlerts.map((alert) => (
              <StockAlertCard key={alert.part.id} alert={alert} />
            ))}
          </div>
        </div>
      )}

      {/* Outras anomalias (preço, sem movimento, duplicadas) — formato compacto */}
      {otherAnomalies.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-bold text-slate-700">Outras Anomalias Detectadas</h3>
          <div className="space-y-2">
            {otherAnomalies.map((a, i) => {
              const cfg = SEVERITY_CONFIG[a.severity];
              const Icon = cfg.icon;
              return (
                <div key={i} className={cn("rounded-xl border p-3 flex items-start gap-3", cfg.bg, cfg.border)}>
                  <Icon className={cn("w-5 h-5 flex-shrink-0 mt-0.5", cfg.iconColor)} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className={cn("text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-white", cfg.text)}>{cfg.label}</span>
                      <span className="text-[10px] text-slate-500">{TYPE_LABELS[a.type] || a.type}</span>
                    </div>
                    <p className="text-sm text-slate-700">{a.message}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Estado vazio */}
      {anomalies.length === 0 && stockAlerts.length === 0 && (
        <div className="text-center py-12">
          <div className="w-16 h-16 rounded-full bg-emerald-100 flex items-center justify-center mx-auto mb-3">
            <svg className="w-8 h-8 text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
          </div>
          <p className="text-slate-600 font-medium">Nenhuma anomalia detectada</p>
          <p className="text-slate-400 text-sm mt-1">O sistema está a funcionar normalmente</p>
        </div>
      )}
    </div>
  );
}