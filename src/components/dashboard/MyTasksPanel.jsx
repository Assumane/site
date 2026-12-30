import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { CheckCircle2, Clock, AlertTriangle, MapPin, Calendar, User, Plus, Loader2, ListTodo, AlertCircle, UserX } from "lucide-react";
import { cn } from "@/lib/utils";
import { format, differenceInDays } from "date-fns";
import { pt } from "date-fns/locale";
import WorkOrderDialog from "@/components/kanban/WorkOrderDialog";
import { resolveTechnicianForUser, ensureTechnicianUserLink } from "@/lib/technicianLink";

const PRIORITY_COLORS = { baixa: "bg-slate-500/20 text-slate-300", media: "bg-blue-500/20 text-blue-300", alta: "bg-amber-500/20 text-amber-300", critica: "bg-red-500/20 text-red-300" };
const STATUS_CONFIG = {
  pendente: { label: "Pendente", color: "text-amber-400", icon: Clock },
  em_execucao: { label: "Em Execução", color: "text-blue-400", icon: Clock },
  concluida: { label: "Concluída", color: "text-emerald-400", icon: CheckCircle2 },
  cancelada: { label: "Cancelada", color: "text-slate-500", icon: AlertTriangle },
};

export default function MyTasksPanel({ user }) {
  const navigate = useNavigate();
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [linkStatus, setLinkStatus] = useState(null); // { state: 'linked'|'ambiguous'|'none', technician }
  const myTechIdRef = useRef(null);

  useEffect(() => {
    const load = async () => {
      if (!user) return;
      try {
        const [orders, techs] = await Promise.all([
          base44.entities.WorkOrder.list("-created_date", 200),
          base44.entities.Technician.list("-updated_date", 200),
        ]);

        // Resolver o técnico associado à conta autenticada e persistir o user_id
        const { technician, ambiguous } = await ensureTechnicianUserLink(user, techs);

        if (ambiguous) {
          setLinkStatus({ state: "ambiguous", technician: null });
          setTasks([]);
          setLoading(false);
          return;
        }

        if (!technician) {
          setLinkStatus({ state: "none", technician: null });
          setTasks([]);
          setLoading(false);
          return;
        }

        setLinkStatus({ state: "linked", technician });

        // Filtrar estritamente pelo ID do técnico associado — não por nome nem por e-mail.
        myTechIdRef.current = technician.id;
        const myTasks = orders.filter((o) => o.technician_id === technician.id);
        setTasks(myTasks);
      } catch (e) {
        console.error("MyTasksPanel load error:", e);
      }
      setLoading(false);
    };
    load();
    const unsub = base44.entities.WorkOrder.subscribe(e => {
      const techId = myTechIdRef.current;
      if (!techId) return;
      if (e.type === "create" && e.data.technician_id === techId) setTasks(prev => [e.data, ...prev]);
      if (e.type === "update") setTasks(prev => prev.map(t => t.id === e.data.id ? e.data : t));
      if (e.type === "delete") setTasks(prev => prev.filter(t => t.id !== e.data.id));
    });
    return unsub;
  }, [user]);

  const now = new Date();
  const overdue = tasks.filter(t => t.due_date && t.status !== "concluida" && t.status !== "cancelada" && new Date(t.due_date) < now);
  const dueSoon = tasks.filter(t => { if (!t.due_date || t.status === "concluida" || t.status === "cancelada") return false; const d = new Date(t.due_date) - now; return d > 0 && d < 259200000; });
  const completed = tasks.filter(t => t.status === "concluida");
  const active = tasks.filter(t => t.status === "pendente" || t.status === "em_execucao");

  const filtered = filter === "overdue" ? overdue : filter === "active" ? active : filter === "completed" ? completed : tasks;

  const getTimeRemaining = (dueDate) => {
    const diff = new Date(dueDate) - now;
    if (diff < 0) { const d = Math.abs(Math.round(diff / 86400000)); return { text: `${d}d atrasada`, color: "text-red-400" }; }
    if (diff < 86400000) return { text: `${Math.round(diff / 3600000)}h restantes`, color: "text-amber-400" };
    return { text: `${Math.round(diff / 86400000)}d restantes`, color: "text-slate-400" };
  };

  return (
    <div className="bg-slate-800/40 rounded-xl border border-slate-700/50 p-4 h-full flex flex-col">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2"><ListTodo className="w-5 h-5 text-blue-400" /><h3 className="font-semibold text-white">Minhas Tarefas</h3></div>
        <button onClick={() => { setEditingTask(null); setDialogOpen(true); }} className="flex items-center gap-1 text-xs px-2 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-medium"><Plus className="w-3 h-3" /> Nova</button>
      </div>

      {/* Alert summary */}
      <div className="flex gap-2 mb-3 flex-wrap">
        {overdue.length > 0 && <span className="text-xs px-2 py-1 rounded-lg bg-red-500/10 text-red-300 border border-red-500/30 flex items-center gap-1"><AlertTriangle className="w-3 h-3" /> {overdue.length} atrasada(s)</span>}
        {dueSoon.length > 0 && <span className="text-xs px-2 py-1 rounded-lg bg-amber-500/10 text-amber-300 border border-amber-500/30 flex items-center gap-1"><Clock className="w-3 h-3" /> {dueSoon.length} próxima(s)</span>}
        {completed.length > 0 && <span className="text-xs px-2 py-1 rounded-lg bg-emerald-500/10 text-emerald-300 border border-emerald-500/30 flex items-center gap-1"><CheckCircle2 className="w-3 h-3" /> {completed.length} concluída(s)</span>}
      </div>

      {/* Filter tabs */}
      <div className="flex gap-1 mb-2">
        {[{ k: "all", l: "Todas" }, { k: "active", l: "Activas" }, { k: "overdue", l: "Atrasadas" }, { k: "completed", l: "Concluídas" }].map(t => (
          <button key={t.k} onClick={() => setFilter(t.k)} className={cn("px-2 py-1 rounded-lg text-xs font-medium", filter === t.k ? "bg-blue-600 text-white" : "text-slate-400 hover:text-white hover:bg-slate-700")}>{t.l}</button>
        ))}
      </div>

      {/* Task list */}
      <div className="flex-1 overflow-y-auto space-y-2 max-h-[350px]">
        {loading ? <div className="flex justify-center py-8"><Loader2 className="w-5 h-5 animate-spin text-blue-400" /></div> : linkStatus?.state === "ambiguous" ? (
          <div className="flex flex-col items-center gap-2 py-8 text-center">
            <AlertCircle className="w-6 h-6 text-amber-400" />
            <p className="text-sm text-amber-200">Existem vários técnicos com o seu e-mail. Contacte o administrador para desambiguar a associação.</p>
          </div>
        ) : linkStatus?.state === "none" ? (
          <div className="flex flex-col items-center gap-2 py-8 text-center">
            <UserX className="w-6 h-6 text-slate-400" />
            <p className="text-sm text-slate-400">Não existe técnico associado à sua conta.</p>
            <p className="text-xs text-slate-500">Contacte o administrador para cadastrar/associar o seu perfil de técnico.</p>
          </div>
        ) : filtered.length === 0 ? (
          <p className="text-sm text-slate-500 text-center py-8">Sem tarefas atribuídas.</p>
        ) : filtered.slice(0, 20).map(t => {
          const cfg = STATUS_CONFIG[t.status] || STATUS_CONFIG.pendente;
          const Icon = cfg.icon;
          const time = t.due_date ? getTimeRemaining(t.due_date) : null;
          const isOverdue = t.due_date && t.status !== "concluida" && t.status !== "cancelada" && new Date(t.due_date) < now;
          return (
            <div key={t.id} onClick={() => { setEditingTask(t); setDialogOpen(true); }} className={cn("bg-slate-700/30 border rounded-lg p-2.5 cursor-pointer hover:border-slate-600 transition-colors", isOverdue ? "border-red-500/30" : "border-slate-700/50")}>
              <div className="flex items-center justify-between mb-1">
                <p className="text-sm font-medium text-white truncate flex-1">{t.title}</p>
                <span className={cn("text-xs px-1.5 py-0.5 rounded-full font-medium", PRIORITY_COLORS[t.priority])}>{t.priority}</span>
              </div>
              {t.description && <p className="text-xs text-slate-400 line-clamp-1 mb-1">{t.description}</p>}
              <div className="flex items-center gap-3 text-xs text-slate-400">
                <span className={cn("flex items-center gap-1", cfg.color)}><Icon className="w-3 h-3" /> {cfg.label}</span>
                {t.location && <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{t.location}</span>}
                {t.due_date && <span className={cn("flex items-center gap-1", time?.color)}><Calendar className="w-3 h-3" />{format(new Date(t.due_date), "dd/MM", { locale: pt })} · {time?.text}</span>}
              </div>
            </div>
          );
        })}
      </div>

      <WorkOrderDialog open={dialogOpen} onClose={() => setDialogOpen(false)} editingOrder={editingTask} user={user} />
    </div>
  );
}