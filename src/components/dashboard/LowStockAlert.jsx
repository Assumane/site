import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { getStockAlerts } from "@/lib/stockAlert";
import StockAlertCard from "@/components/parts/StockAlertCard";

/**
 * Painel de alertas de stock do Dashboard — formato profissional SIGMA-MECTS.
 * Lista os alertas por gravidade, com código de cor e acção recomendada.
 */
export default function LowStockAlert({ parts }) {
  const alerts = getStockAlerts(parts || []);
  const counts = {
    critica: alerts.filter(a => a.level === "critica").length,
    alta: alerts.filter(a => a.level === "alta").length,
    moderada: alerts.filter(a => a.level === "moderada").length,
  };

  return (
    <div className="rounded-2xl border border-white/10 bg-white/10 backdrop-blur-md shadow-xl overflow-hidden">
      <div className="flex items-center gap-2 px-4 py-3 border-b border-white/10 bg-white/5">
        <AlertTriangle className="w-5 h-5 text-red-300 flex-shrink-0" />
        <h3 className="text-white font-semibold text-base flex-1">Alertas de Stock</h3>
        {alerts.length > 0 && (
          <div className="flex items-center gap-1.5">
            {counts.critica > 0 && <span className="bg-red-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full">{counts.critica}</span>}
            {counts.alta > 0 && <span className="bg-orange-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full">{counts.alta}</span>}
            {counts.moderada > 0 && <span className="bg-yellow-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full">{counts.moderada}</span>}
          </div>
        )}
      </div>

      <div className="p-3 space-y-2 max-h-[420px] overflow-y-auto">
        {alerts.length === 0 ? (
          <div className="text-center py-8">
            <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto mb-2" />
            <p className="text-slate-200 font-medium text-sm">Todos os materiais dentro do limite mínimo</p>
            <p className="text-slate-400 text-xs mt-0.5">Sem alertas de stock crítico</p>
          </div>
        ) : (
          alerts.slice(0, 6).map((alert) => (
            <Link key={alert.part.id} to={createPageUrl("Parts")} className="block">
              <StockAlertCard alert={alert} compact />
            </Link>
          ))
        )}
      </div>

      {alerts.length > 6 && (
        <Link to={createPageUrl("Parts")} className="block px-4 py-2.5 text-center text-xs text-blue-300 hover:text-blue-200 border-t border-white/10 bg-white/5">
          Ver todos os {alerts.length} alertas →
        </Link>
      )}
    </div>
  );
}