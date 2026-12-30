import { Wrench, Send, Boxes, Clock } from "lucide-react";
import { cn } from "@/lib/utils";

const SEAL_TYPE_STYLES = {
  Granel: { badge: "bg-yellow-500/20 text-yellow-300 border-yellow-500/40", dot: "bg-yellow-400" },
  Contentor: { badge: "bg-blue-500/20 text-blue-300 border-blue-500/40", dot: "bg-blue-400" },
  Combustivel: { badge: "bg-red-500/20 text-red-300 border-red-500/40", dot: "bg-red-400" },
  Master: { badge: "bg-purple-500/20 text-purple-300 border-purple-500/40", dot: "bg-purple-400" },
  Slave: { badge: "bg-cyan-500/20 text-cyan-300 border-cyan-500/40", dot: "bg-cyan-400" },
};

const STATUS_ROWS = [
  { key: "manutencao", label: "Sob Manutenção", icon: Wrench, color: "text-orange-400", badge: "bg-orange-500/20 text-orange-300", statuses: ["sob-manutencao", "em_manutencao", "por-reparar"] },
  { key: "reparado", label: "Reparados — A Entregar às Operações", icon: Send, color: "text-emerald-400", badge: "bg-emerald-500/20 text-emerald-300", statuses: ["reparado"] },
  { key: "danificado", label: "Danificados na Totalidade", icon: Boxes, color: "text-red-400", badge: "bg-red-500/20 text-red-300", statuses: ["danificados-totalidade"] },
  { key: "backlog", label: "Backlog", icon: Clock, color: "text-purple-400", badge: "bg-purple-500/20 text-purple-300", statuses: ["backlog"] },
];

export default function SealTypeSummaryCards({ seals }) {
  const types = ["Granel", "Contentor", "Combustivel", "Master", "Slave"];
  const byType = {};
  for (const t of types) byType[t] = seals.filter(s => s.seal_type === t);

  const visibleTypes = types.filter(t => byType[t].length > 0);

  if (visibleTypes.length === 0) {
    return (
      <div className="mb-4">
        <h3 className="text-white font-bold text-sm uppercase tracking-wide mb-3">Resumo por Tipo de Selo</h3>
        <div className="bg-white/5 rounded-2xl border border-white/10 p-6 text-center text-slate-400 text-sm">
          Nenhum selo validado ainda.
        </div>
      </div>
    );
  }

  return (
    <div className="mb-4">
      <h3 className="text-white font-bold text-sm uppercase tracking-wide mb-3">Resumo por Tipo de Selo</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        {visibleTypes.map(type => {
          const typeSeals = byType[type];
          const style = SEAL_TYPE_STYLES[type] || SEAL_TYPE_STYLES.Granel;
          return (
            <div key={type} className="bg-white/5 backdrop-blur-md rounded-2xl border border-white/10 p-4">
              <div className="flex items-center justify-between mb-3">
                <span className={cn("px-3 py-1 rounded-full text-xs font-bold border", style.badge)}>
                  {type}
                </span>
                <span className="text-slate-300 text-sm font-medium">{typeSeals.length} total</span>
              </div>
              <div className="space-y-2">
                {STATUS_ROWS.map(row => {
                  const count = typeSeals.filter(s => row.statuses.includes(s.status)).length;
                  const Icon = row.icon;
                  return (
                    <div key={row.key} className="flex items-center gap-2 text-sm">
                      <Icon className={cn("w-4 h-4 flex-shrink-0", row.color)} />
                      <span className="text-slate-300 flex-1 truncate">{row.label}</span>
                      <span className={cn("w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold", count > 0 ? row.badge : "bg-white/5 text-slate-500")}>
                        {count}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}