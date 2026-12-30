import { CheckCircle2, Clock, AlertTriangle, ShieldAlert, Database } from "lucide-react";

/**
 * Cartão de Resumo Executivo — apresentado no topo da pré-visualização
 * e incorporado na capa de todos os ficheiros exportados.
 */
export default function ExecutiveSummaryCard({ exec, meta }) {
  const items = [
    { label: "Total de Registos", value: exec.totalRecords, icon: Database, color: "text-[#213773]" },
    { label: "Concluídos", value: exec.totalCompleted, icon: CheckCircle2, color: "text-green-600" },
    { label: "Pendentes", value: exec.totalPending, icon: Clock, color: "text-amber-600" },
    { label: "Atrasados", value: exec.totalDelayed, icon: AlertTriangle, color: "text-orange-600" },
    { label: "Críticos", value: exec.totalCritical, icon: ShieldAlert, color: "text-red-600" },
  ];

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="px-4 py-2.5 bg-[#213773] text-white">
        <h3 className="text-sm font-bold flex items-center gap-2">
          <Database className="w-4 h-4" />
          Resumo Executivo — {meta.reportTitle}
        </h3>
        <p className="text-xs text-blue-200 mt-0.5">
          {meta.periodLabel} · {meta.periodRange}
        </p>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-5 gap-0">
        {items.map((item, i) => {
          const Icon = item.icon;
          return (
            <div
              key={i}
              className={`p-4 ${i < items.length - 1 ? "border-r border-slate-100" : ""} ${i >= 2 ? "border-t md:border-t-0" : ""}`}
            >
              <div className="flex items-center gap-1.5 mb-1">
                <Icon className={`w-3.5 h-3.5 ${item.color}`} />
                <span className="text-xs text-slate-500">{item.label}</span>
              </div>
              <p className="text-2xl font-bold text-slate-800">{item.value}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}