import { Wrench, Clock, User, AlertCircle, MapPin, Calendar } from "lucide-react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";

const PRIORITY_COLORS = {
  baixa: "bg-slate-500/20 text-slate-300 border-slate-500/30",
  media: "bg-blue-500/20 text-blue-300 border-blue-500/30",
  alta: "bg-amber-500/20 text-amber-300 border-amber-500/30",
  critica: "bg-red-500/20 text-red-300 border-red-500/30",
};

const TYPE_COLORS = {
  correctiva: "border-l-red-500",
  preventiva: "border-l-blue-500",
  instalacao: "border-l-purple-500",
  configuracao: "border-l-cyan-500",
  inspecao: "border-l-amber-500",
  outro: "border-l-slate-500",
};

const TYPE_LABELS = {
  correctiva: "Correctiva", preventiva: "Preventiva", instalacao: "Instalação",
  configuracao: "Configuração", inspecao: "Inspecção", outro: "Outro",
};

export default function KanbanCard({ order, onClick }) {
  const priorityClass = PRIORITY_COLORS[order.priority] || PRIORITY_COLORS.media;
  const typeClass = TYPE_COLORS[order.type] || TYPE_COLORS.outro;

  return (
    <div
      onClick={() => onClick?.(order)}
      className={cn("bg-slate-800 rounded-lg border border-slate-700 border-l-4 p-3 cursor-pointer hover:border-slate-500 transition-all hover:shadow-lg", typeClass)}
    >
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-mono text-slate-400">{order.order_number}</span>
        <span className={cn("text-xs px-1.5 py-0.5 rounded-full border font-medium", priorityClass)}>
          {order.priority}
        </span>
      </div>
      <p className="text-sm font-medium text-white mb-2 line-clamp-2">{order.title}</p>
      <div className="space-y-1 text-xs text-slate-400">
        {order.equipment_name && (
          <div className="flex items-center gap-1.5"><Wrench className="w-3 h-3 flex-shrink-0" /><span className="truncate">{order.equipment_name}</span></div>
        )}
        {order.technician_name && (
          <div className="flex items-center gap-1.5"><User className="w-3 h-3 flex-shrink-0" /><span className="truncate">{order.technician_name}</span></div>
        )}
        {order.location && (
          <div className="flex items-center gap-1.5"><MapPin className="w-3 h-3 flex-shrink-0" /><span className="truncate">{order.location}</span></div>
        )}
        {order.due_date && (
          <div className="flex items-center gap-1.5"><Calendar className="w-3 h-3 flex-shrink-0" /><span>{format(new Date(order.due_date), "dd/MM/yyyy")}</span></div>
        )}
      </div>
      <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-700/50">
        <span className="text-xs text-slate-500">{TYPE_LABELS[order.type] || order.type}</span>
        {order.corridor && <span className="text-xs text-slate-500">{order.corridor}</span>}
      </div>
    </div>
  );
}