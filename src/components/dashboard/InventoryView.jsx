import { Clock, TrendingUp, Wrench, AlertTriangle, MousePointerClick } from "lucide-react";

const STATUSES = [
  { key: "backlog", label: "Backlog", color: "amber", icon: Clock },
  { key: "entrada", label: "Entrada", color: "blue", icon: TrendingUp },
  { key: "reparado", label: "Reparados", color: "green", icon: Wrench },
  { key: "danificados-totalidade", label: "Danificados", color: "red", icon: AlertTriangle },
];

const COLOR_MAP = {
  amber: "bg-amber-500/20 text-amber-300 border-amber-400/20 hover:border-amber-400/50",
  blue: "bg-blue-500/20 text-blue-300 border-blue-400/20 hover:border-blue-400/50",
  green: "bg-emerald-500/20 text-emerald-300 border-emerald-400/20 hover:border-emerald-400/50",
  red: "bg-red-500/20 text-red-300 border-red-400/20 hover:border-red-400/50",
};

export default function InventoryView({ equipment, onSelect }) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {STATUSES.map(s => {
        const count = equipment.filter(e => e.status === s.key).length;
        return (
          <button key={s.key} onClick={() => onSelect(s.key)}
            className={`rounded-2xl border backdrop-blur-sm p-6 text-left transition-all hover:scale-[1.02] hover:shadow-lg cursor-pointer ${COLOR_MAP[s.color]}`}>
            <div className="flex items-center justify-between mb-3">
              <s.icon className="w-5 h-5 opacity-80" />
              <MousePointerClick className="w-3.5 h-3.5 opacity-40" />
            </div>
            <p className="text-4xl font-bold mb-1">{count}</p>
            <p className="text-sm font-medium opacity-80">{s.label}</p>
            <p className="text-xs opacity-50 mt-1">Clique para ver detalhes</p>
          </button>
        );
      })}
    </div>
  );
}