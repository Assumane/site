import { useState, useEffect } from "react";
import { Bell, Check, CheckCheck, X, AlertTriangle, Clock, Video, Wrench, Package } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "@/lib/i18n";
import { typeMeta } from "@/lib/notificationTypes";
import { SIGMA_THEME } from "@/lib/sigmaTheme";
import SigmaNotificationDetail from "@/components/notifications/SigmaNotificationDetail";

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

export default function NotificationButton() {
  const [notifications, setNotifications] = useState([]);
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const navigate = useNavigate();
  const { t } = useTranslation();

  useEffect(() => {
    const load = async () => {
      try { const data = await base44.entities.Notification.list("-created_date", 50); setNotifications(data); }
      catch {}
    };
    load();
    const unsub = base44.entities.Notification.subscribe(e => {
      if (e.type === "create") setNotifications(prev => [e.data, ...prev].slice(0, 50));
      if (e.type === "update") setNotifications(prev => prev.map(n => n.id === e.data.id ? e.data : n));
      if (e.type === "delete") setNotifications(prev => prev.filter(n => n.id !== e.data.id));
    });
    return unsub;
  }, []);

  const unread = notifications.filter(n => !n.read);

  const markRead = async (id) => { try { await base44.entities.Notification.update(id, { read: true }); } catch {} };
  const markAllRead = async () => { for (const n of unread) await base44.entities.Notification.update(n.id, { read: true }); };

  const handleClick = (n) => {
    if (!n.read) markRead(n.id);
    setSelected(n);
    setDetailOpen(true);
  };

  const goLink = (n) => {
    if (n.link) { navigate(n.link); setOpen(false); setDetailOpen(false); }
  };

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button className="relative p-2 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white transition-colors">
            <Bell className="w-4 h-4" />
            {unread.length > 0 && <span className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 bg-red-500 rounded-full text-xs text-white flex items-center justify-center font-bold">{unread.length > 9 ? "9+" : unread.length}</span>}
          </button>
        </PopoverTrigger>
        <PopoverContent className="w-80 p-0 bg-slate-900 border-slate-700" align="end">
          <div className="flex items-center justify-between px-3 py-2.5 border-b border-slate-700">
            <span className="text-sm font-semibold text-white">{t("notif.system") === "notif.system" ? "Notificações" : t("notif.system")}</span>
            {unread.length > 0 && <button onClick={markAllRead} className="text-xs text-blue-400 hover:text-blue-300 flex items-center gap-1"><CheckCheck className="w-3 h-3" /> {t("notif.mark_all_read")}</button>}
          </div>
          <div className="max-h-80 overflow-y-auto">
            {notifications.length === 0 ? (
              <p className="text-sm text-slate-500 text-center py-8">{t("notif.no_notifications")}</p>
            ) : notifications.slice(0, 20).map(n => {
              const meta = typeMeta(n.type);
              const Icon = meta.icon;
              const color = TYPE_COLORS[n.type] || "text-slate-400";
              return (
                <button key={n.id} onClick={() => handleClick(n)} className={cn("w-full flex items-start gap-2.5 px-3 py-2.5 border-b border-slate-800 text-left hover:bg-slate-800/50 transition-colors", !n.read && "bg-blue-900/10")}>
                  <div className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5" style={{ background: SIGMA_THEME.primary + "22" }}>
                    <Icon className="w-3.5 h-3.5" style={{ color: SIGMA_THEME.primary }} />
                  </div>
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
        </PopoverContent>
      </Popover>

      <SigmaNotificationDetail
        notification={selected}
        open={detailOpen}
        onOpenChange={(o) => { setDetailOpen(o); if (!o) setSelected(null); }}
      />
    </>
  );
}