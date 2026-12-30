import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import { CalendarClock, AlertTriangle, ClipboardList, MessageSquare, Video, CheckCircle2, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

const PRIORITY_LABELS = { critical: "Crítica", high: "Alta", medium: "Média", low: "Baixa" };
const PRIORITY_COLORS = { critical: "text-red-400", high: "text-orange-400", medium: "text-amber-400", low: "text-slate-400" };

export default function DailyAssistant({ user }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState({ tasks: [], orders: [], alerts: [], messages: [], meetings: [] });

  useEffect(() => {
    if (!user) return;
    const today = new Date().toDateString();
    const lastShown = localStorage.getItem("dailyAssistantDate");
    if (lastShown !== today) {
      loadData();
      localStorage.setItem("dailyAssistantDate", today);
    }
  }, [user?.id]);

  const loadData = async () => {
    setLoading(true);
    setOpen(true);
    try {
      const [tasksR, ordersR, partsR, msgsR, meetingsR] = await Promise.allSettled([
        base44.entities.PreventiveMaintenance.filter({ status: "active" }, "-created_date", 50),
        base44.entities.Logistics.filter({ status: "pendente" }, "-created_date", 10),
        base44.entities.Part.list("-created_date", 100),
        base44.entities.ChatMessage.filter({}, "-created_date", 5),
        base44.entities.Meeting.filter({ status: "scheduled" }, "-created_date", 20),
      ]);
      const tasks = tasksR.status === "fulfilled" ? (tasksR.value || []).filter(t => t.priority === "high" || t.priority === "critical").slice(0, 5) : [];
      const orders = ordersR.status === "fulfilled" ? (ordersR.value || []).slice(0, 5) : [];
      const alerts = partsR.status === "fulfilled" ? (partsR.value || []).filter(p => p.current_stock <= p.min_stock).slice(0, 5) : [];
      const messages = msgsR.status === "fulfilled" ? (msgsR.value || []).slice(0, 5) : [];
      const todayStr = new Date().toISOString().substring(0, 10);
      const meetings = meetingsR.status === "fulfilled" ? (meetingsR.value || []).filter(m => m.start_time && m.start_time.substring(0, 10) === todayStr).slice(0, 5) : [];
      setData({ tasks, orders, alerts, messages, meetings });
    } catch {}
    setLoading(false);
  };

  const Section = ({ icon: Icon, title, color, items, renderItem, emptyMsg }) => (
    <div className="rounded-xl border border-slate-700/50 bg-slate-800/40 p-3">
      <div className="flex items-center gap-2 mb-2">
        <div className={cn("w-7 h-7 rounded-lg flex items-center justify-center", color)}><Icon className="w-3.5 h-3.5 text-white" /></div>
        <h3 className="text-sm font-semibold text-white">{title}</h3>
        {items.length > 0 && <span className="text-xs px-1.5 py-0.5 rounded-full bg-slate-700 text-slate-300">{items.length}</span>}
      </div>
      {items.length === 0 ? <p className="text-xs text-slate-500 text-center py-2">{emptyMsg}</p> : <div className="space-y-1.5">{items.map((item, i) => renderItem(item, i))}</div>}
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto bg-slate-900 border-slate-700">
        <DialogHeader>
          <DialogTitle className="text-white flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-blue-400" /> Bom dia, {user?.full_name?.split(" ")[0] || "Utilizador"}!
          </DialogTitle>
          <p className="text-sm text-slate-400">{format(new Date(), "EEEE, dd 'de' MMMM 'de' yyyy", { locale: undefined })} · Resumo do seu dia</p>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center py-12"><div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" /></div>
        ) : (
          <div className="space-y-3">
            <Section icon={CalendarClock} title="Tarefas Prioritárias" color="bg-purple-600" items={data.tasks}
              emptyMsg="Nenhuma tarefa prioritária. Tudo em ordem!"
              renderItem={(t, i) => (
                <div key={i} className="flex items-center gap-2 text-xs">
                  <span className={cn("font-medium", PRIORITY_COLORS[t.priority])}>{PRIORITY_LABELS[t.priority]}</span>
                  <span className="text-slate-300 truncate flex-1">{t.title}</span>
                  {t.next_due_date && <span className="text-slate-500">{format(new Date(t.next_due_date), "dd/MM")}</span>}
                </div>
              )} />

            <Section icon={ClipboardList} title="Ordens Pendentes" color="bg-cyan-600" items={data.orders}
              emptyMsg="Nenhuma ordem pendente."
              renderItem={(o, i) => (
                <div key={i} className="flex items-center gap-2 text-xs">
                  <span className="text-slate-300 truncate flex-1">{o.equipment_numbers || o.site || "Ordem pendente"}</span>
                  <span className="text-slate-500">{o.corridor}</span>
                  <span className="text-slate-500">{o.delivery_date ? format(new Date(o.delivery_date), "dd/MM") : ""}</span>
                </div>
              )} />

            <Section icon={AlertTriangle} title="Alertas de Stock" color="bg-red-600" items={data.alerts}
              emptyMsg="Sem alertas de stock baixo."
              renderItem={(p, i) => (
                <div key={i} className="flex items-center gap-2 text-xs">
                  <span className="text-red-400 font-medium">Stock baixo</span>
                  <span className="text-slate-300 truncate flex-1">{p.name}</span>
                  <span className="text-slate-500">{p.current_stock}/{p.min_stock}</span>
                </div>
              )} />

            <Section icon={MessageSquare} title="Mensagens Recentes" color="bg-amber-600" items={data.messages}
              emptyMsg="Sem mensagens recentes."
              renderItem={(m, i) => (
                <div key={i} className="flex items-center gap-2 text-xs">
                  <span className="text-slate-400 font-medium">{m.sender_name}:</span>
                  <span className="text-slate-300 truncate flex-1">{m.content}</span>
                </div>
              )} />

            <Section icon={Video} title="Reuniões do Dia" color="bg-indigo-600" items={data.meetings}
              emptyMsg="Nenhuma reunião agendada para hoje."
              renderItem={(m, i) => (
                <div key={i} className="flex items-center gap-2 text-xs">
                  <span className="text-slate-300 truncate flex-1">{m.title}</span>
                  <span className="text-slate-500">{m.start_time ? format(new Date(m.start_time), "HH:mm") : ""}</span>
                  <span className="text-slate-600 capitalize">{m.type}</span>
                </div>
              )} />
          </div>
        )}

        <div className="flex justify-end pt-3 border-t border-slate-700">
          <Button onClick={() => setOpen(false)} className="bg-blue-600 hover:bg-blue-700">
            <CheckCircle2 className="w-4 h-4 mr-1.5" /> Começar Dia
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}