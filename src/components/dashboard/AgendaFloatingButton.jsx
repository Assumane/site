import { useState, useEffect } from "react";
import { Calendar, ListTodo, Bell, X, CheckCheck, AlertTriangle, Clock, Video, Wrench, Package } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { useNavigate } from "react-router-dom";
import MiniCalendar from "./MiniCalendar";
import MyTasksPanel from "./MyTasksPanel";

const TYPE_ICONS = {
  task_assigned: Wrench, task_due_soon: Clock, task_overdue: AlertTriangle,
  meeting_invite: Video, meeting_starting: Video, meeting_changed: Video, meeting_cancelled: X,
  stock_alert: Package, purchase_request: Package, system: Bell,
};
const TYPE_COLORS = {
  task_overdue: "text-red-400", task_due_soon: "text-amber-400", task_assigned: "text-blue-400",
  meeting_invite: "text-purple-400", meeting_starting: "text-purple-400", meeting_changed: "text-amber-400", meeting_cancelled: "text-red-400",
  stock_alert: "text-orange-400", purchase_request: "text-cyan-400", system: "text-slate-400",
};

export default function AgendaFloatingButton({ user }) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState("calendar");
  const [notifications, setNotifications] = useState([]);
  const navigate = useNavigate();

  useEffect(() => {
    if (!open) return;
    const load = async () => { try { setNotifications(await base44.entities.Notification.list("-created_date", 50)); } catch {} };
    load();
    const unsub = base44.entities.Notification.subscribe(e => {
      if (e.type === "create") setNotifications(prev => [e.data, ...prev].slice(0, 50));
      if (e.type === "update") setNotifications(prev => prev.map(n => n.id === e.data.id ? e.data : n));
      if (e.type === "delete") setNotifications(prev => prev.filter(n => n.id !== e.data.id));
    });
    return unsub;
  }, [open]);

  const unread = notifications.filter(n => !n.read);
  const markRead = async (id) => { try { await base44.entities.Notification.update(id, { read: true }); } catch {} };
  const markAllRead = async () => { for (const n of unread) await base44.entities.Notification.update(n.id, { read: true }); };
  const handleClick = (n) => { if (!n.read) markRead(n.id); if (n.link) { navigate(n.link); setOpen(false); } };

  return (
    <>
      <button onClick={() => setOpen(true)} title="Agenda Inteligente" className="fixed bottom-40 right-6 z-50 w-12 h-12 rounded-full bg-purple-600 hover:bg-purple-700 shadow-lg flex items-center justify-center transition-transform hover:scale-110 ring-4 ring-purple-600/20">
        <Calendar className="w-5 h-5 text-white" />
        {unread.length > 0 && <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 bg-red-500 rounded-full text-xs text-white flex items-center justify-center font-bold">{unread.length > 9 ? "9+" : unread.length}</span>}
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />
          <div className="relative w-full max-w-md bg-slate-900 border-l border-slate-700 shadow-2xl flex flex-col h-full animate-in slide-in-from-right-full duration-300">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-700 flex-shrink-0">
              <h2 className="text-lg font-semibold text-white">Agenda Inteligente</h2>
              <button onClick={() => setOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400"><X className="w-5 h-5" /></button>
            </div>

            <div className="flex gap-1 p-2 border-b border-slate-700 flex-shrink-0">
              {[
                { k: "calendar", l: "Calendário", icon: Calendar },
                { k: "tasks", l: "Tarefas", icon: ListTodo },
                { k: "notifications", l: "Notificações", icon: Bell, badge: unread.length },
              ].map(t => (
                <button key={t.k} onClick={() => setTab(t.k)} className={cn("flex-1 flex items-center justify-center gap-1.5 px-2 py-2 rounded-lg text-sm font-medium relative transition-colors", tab === t.k ? "bg-blue-600 text-white" : "text-slate-400 hover:text-white hover:bg-slate-800")}>
                  <t.icon className="w-4 h-4" /> {t.l}
                  {t.badge > 0 && <span className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 bg-red-500 rounded-full text-xs text-white flex items-center justify-center font-bold">{t.badge > 9 ? "9+" : t.badge}</span>}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {tab === "calendar" && <MiniCalendar user={user} />}
              {tab === "tasks" && <MyTasksPanel user={user} />}
              {tab === "notifications" && (
                <div>
                  {unread.length > 0 && <button onClick={markAllRead} className="text-xs text-blue-400 hover:text-blue-300 flex items-center gap-1 mb-2"><CheckCheck className="w-3 h-3" /> Marcar todas lidas</button>}
                  {notifications.length === 0 ? <p className="text-sm text-slate-500 text-center py-8">Sem notificações.</p> : notifications.map(n => {
                    const Icon = TYPE_ICONS[n.type] || Bell;
                    const color = TYPE_COLORS[n.type] || "text-slate-400";
                    return (
                      <button key={n.id} onClick={() => handleClick(n)} className={cn("w-full flex items-start gap-2.5 px-3 py-2.5 border rounded-lg mb-1.5 text-left hover:bg-slate-800/50 transition-colors", !n.read ? "bg-blue-900/10 border-blue-700/30" : "border-slate-800")}>
                        <Icon className={cn("w-4 h-4 mt-0.5 flex-shrink-0", color)} />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm text-white font-medium">{n.title}</p>
                          <p className="text-xs text-slate-400 line-clamp-2">{n.message}</p>
                          <p className="text-xs text-slate-600 mt-0.5">{n.created_date ? format(new Date(n.created_date), "dd/MM HH:mm") : "—"}</p>
                        </div>
                        {!n.read && <div className="w-2 h-2 bg-blue-500 rounded-full flex-shrink-0 mt-1.5" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}