import { format, differenceInDays, isPast } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { MoreVertical, Pencil, Trash2, CheckCircle2, Clock, AlertTriangle, Wrench } from "lucide-react";

const PRIORITY_STYLES = {
  low:      "bg-slate-500/20 text-slate-300 border-slate-500/30",
  medium:   "bg-blue-500/20 text-blue-300 border-blue-500/30",
  high:     "bg-orange-500/20 text-orange-300 border-orange-500/30",
  critical: "bg-red-500/20 text-red-300 border-red-500/30",
};
const PRIORITY_LABELS = { low: "Baixa", medium: "Média", high: "Alta", critical: "Crítica" };

const CYCLE_LABELS = {
  daily: "Diário", weekly: "Semanal", monthly: "Mensal",
  quarterly: "Trimestral", semiannual: "Semestral", annual: "Anual", custom: "Personalizado",
};

export default function MaintenanceCard({ plan, equipmentName, technicianName, onEdit, onDelete, onComplete }) {
  const dueDate = plan.next_due_date ? new Date(plan.next_due_date) : null;
  const daysLeft = dueDate ? differenceInDays(dueDate, new Date()) : null;
  const isOverdue = dueDate && isPast(dueDate) && plan.status !== "completed";
  const isCompleted = plan.status === "completed";

  let urgencyColor = "border-white/10";
  let urgencyBg = "bg-white/8";
  if (isOverdue) { urgencyColor = "border-red-500/40"; urgencyBg = "bg-red-500/10"; }
  else if (daysLeft !== null && daysLeft <= 7) { urgencyColor = "border-orange-500/40"; urgencyBg = "bg-orange-500/10"; }
  else if (daysLeft !== null && daysLeft <= 30) { urgencyColor = "border-yellow-500/40"; urgencyBg = "bg-yellow-500/10"; }

  return (
    <div className={`rounded-2xl border ${urgencyColor} ${urgencyBg} backdrop-blur-md p-4 flex flex-col sm:flex-row sm:items-start gap-4`}>
      {/* Status icon */}
      <div className="flex-shrink-0 mt-1">
        {isOverdue
          ? <AlertTriangle className="w-6 h-6 text-red-400" />
          : plan.status === "completed"
            ? <CheckCircle2 className="w-6 h-6 text-emerald-400" />
            : daysLeft !== null && daysLeft <= 7
              ? <Clock className="w-6 h-6 text-orange-400" />
              : <Wrench className="w-6 h-6 text-blue-400" />
        }
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex flex-wrap items-center gap-2 mb-1">
          <h3 className="text-white font-semibold text-sm">{plan.title}</h3>
          <Badge className={`text-xs border ${PRIORITY_STYLES[plan.priority] || PRIORITY_STYLES.medium}`}>
            {PRIORITY_LABELS[plan.priority] || plan.priority}
          </Badge>
          <Badge className="text-xs bg-slate-500/20 text-slate-300 border-slate-500/30">
            {CYCLE_LABELS[plan.cycle_type] || plan.cycle_type}
          </Badge>
        </div>
        <p className="text-slate-400 text-xs mb-2">{equipmentName || "—"}</p>
        {plan.description && <p className="text-slate-300 text-xs mb-2 line-clamp-2">{plan.description}</p>}
        <div className="flex flex-wrap gap-4 text-xs text-slate-400">
          <span>
            Próxima:{" "}
            <strong className={isOverdue ? "text-red-400" : daysLeft !== null && daysLeft <= 7 ? "text-orange-400" : "text-white"}>
              {dueDate ? format(dueDate, "dd/MM/yyyy", { locale: ptBR }) : "—"}
            </strong>
            {daysLeft !== null && (
              <span className="ml-1">
                ({isOverdue ? `${Math.abs(daysLeft)}d atrasado` : daysLeft === 0 ? "hoje" : `${daysLeft}d`})
              </span>
            )}
          </span>
          {technicianName && <span>Técnico: <strong className="text-white">{technicianName}</strong></span>}
          {plan.last_done_date && (
            <span>Última: <strong className="text-white">{format(new Date(plan.last_done_date), "dd/MM/yyyy", { locale: ptBR })}</strong></span>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2 flex-shrink-0">
        {isCompleted ? (
          <Badge className="text-xs bg-emerald-500/20 text-emerald-300 border-emerald-500/30">
            <CheckCircle2 className="w-3 h-3 mr-1" /> Concluída
          </Badge>
        ) : (
          <Button size="sm" variant="outline" className="text-xs border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/20 h-8"
            onClick={() => onComplete(plan)}>
            <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Concluir
          </Button>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="icon" variant="ghost" className="h-8 w-8 text-slate-400 hover:text-white">
              <MoreVertical className="w-4 h-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => onEdit(plan)}><Pencil className="w-4 h-4 mr-2" />Editar</DropdownMenuItem>
            <DropdownMenuItem className="text-red-600" onClick={() => onDelete(plan.id)}><Trash2 className="w-4 h-4 mr-2" />Eliminar</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}