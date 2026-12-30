import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Wrench, Video, Clock, CheckCircle2, AlertTriangle, MapPin } from "lucide-react";
import { format } from "date-fns";
import { pt } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { useNavigate } from "react-router-dom";

const PRIORITY_COLORS = { baixa: "text-slate-400", media: "text-blue-400", alta: "text-amber-400", critica: "text-red-400" };
const STATUS_LABELS = { pendente: "Pendente", em_execucao: "Em Execução", concluida: "Concluída", cancelada: "Cancelada" };

export default function DayActivitiesDialog({ day, tasks, meetings, onClose }) {
  const navigate = useNavigate();
  const dayTasks = tasks.filter(t => t.due_date && new Date(t.due_date).toDateString() === day.toDateString());
  const dayMeetings = meetings.filter(m => m.start_time && new Date(m.start_time).toDateString() === day.toDateString());
  const isPast = day < new Date() && day.toDateString() !== new Date().toDateString();

  return (
    <Dialog open={!!day} onOpenChange={onClose}>
      <DialogContent className="bg-slate-900 border-slate-700 text-white max-w-md max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-white capitalize">{format(day, "EEEE, dd 'de' MMMM", { locale: pt })}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          {dayMeetings.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-blue-400 uppercase mb-1.5 flex items-center gap-1"><Video className="w-3 h-3" /> Reuniões ({dayMeetings.length})</p>
              {dayMeetings.map(m => (
                <div key={m.id} className="bg-blue-900/20 border border-blue-700/30 rounded-lg p-2.5 mb-1.5">
                  <p className="text-sm font-medium text-white">{m.title}</p>
                  <div className="flex items-center gap-2 text-xs text-slate-400 mt-0.5">
                    <Clock className="w-3 h-3" />{m.start_time ? format(new Date(m.start_time), "HH:mm") : "—"}
                    {m.duration_minutes && <span>· {m.duration_minutes} min</span>}
                    {m.location && <span>· {m.location}</span>}
                  </div>
                  {m.objective && <p className="text-xs text-slate-400 mt-1">📋 {m.objective}</p>}
                </div>
              ))}
            </div>
          )}
          {dayTasks.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase mb-1.5 flex items-center gap-1"><Wrench className="w-3 h-3" /> Tarefas ({dayTasks.length})</p>
              {dayTasks.map(t => {
                const overdue = t.status !== "concluida" && t.status !== "cancelada" && new Date(t.due_date) < new Date();
                return (
                  <div key={t.id} onClick={() => { navigate("/KanbanBoard"); onClose(); }} className="bg-slate-800/50 border border-slate-700/50 rounded-lg p-2.5 mb-1.5 cursor-pointer hover:border-slate-600">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-medium text-white">{t.title}</p>
                      <span className={cn("text-xs", PRIORITY_COLORS[t.priority])}>{t.priority}</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-slate-400 mt-0.5">
                      {overdue ? <span className="flex items-center gap-1 text-red-400"><AlertTriangle className="w-3 h-3" /> Atrasada</span> : <span className="flex items-center gap-1"><CheckCircle2 className="w-3 h-3" /> {STATUS_LABELS[t.status]}</span>}
                      {t.technician_name && <span>· {t.technician_name}</span>}
                      {t.location && <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{t.location}</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          {dayTasks.length === 0 && dayMeetings.length === 0 && (
            <p className="text-sm text-slate-500 text-center py-8">Sem actividades neste dia.</p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}