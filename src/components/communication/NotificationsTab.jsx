import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Bell, CheckCheck, Loader2, AlertCircle, Info, MessageSquare, Calendar, Package } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const TYPE_ICONS = {
  task_assigned: AlertCircle, meeting_invite: Calendar, meeting_starting: Calendar,
  stock_alert: Package, system: Info, task_due_soon: AlertCircle, task_overdue: AlertCircle,
  meeting_changed: Calendar, meeting_cancelled: Calendar, deadline_change: AlertCircle,
  purchase_request: Package,
};

export default function NotificationsTab({ user }) {
  const queryClient = useQueryClient();
  const { data: notifications = [], isLoading } = useQuery({
    queryKey: ["notificationsList"],
    queryFn: () => base44.entities.Notification.filter({ user_id: user.id }, "-created_date", 50),
  });

  const markRead = useMutation({
    mutationFn: (id) => base44.entities.Notification.update(id, { read: true }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notificationsList"] }),
  });
  const markAllRead = useMutation({
    mutationFn: () => base44.entities.Notification.updateMany({ user_id: user.id, read: false }, { $set: { read: true } }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["notificationsList"] }); toast.success("Todas as notificações marcadas como lidas!"); },
  });

  const unreadCount = notifications.filter(n => !n.read).length;

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <p className="text-sm text-slate-600">{unreadCount} notificação(ões) não lida(s)</p>
        {unreadCount > 0 && <Button variant="outline" size="sm" onClick={() => markAllRead.mutate()} disabled={markAllRead.isPending}><CheckCheck className="w-4 h-4 mr-1" />Marcar todas como lidas</Button>}
      </div>
      {isLoading ? (
        <div className="flex justify-center py-10"><Loader2 className="w-6 h-6 animate-spin text-blue-400" /></div>
      ) : notifications.length === 0 ? (
        <div className="text-center py-10 text-slate-400"><Bell className="w-12 h-12 mx-auto mb-2 opacity-50" /><p>Sem notificações.</p></div>
      ) : (
        <div className="space-y-2">
          {notifications.map(n => {
            const Icon = TYPE_ICONS[n.type] || Bell;
            return (
              <div key={n.id} className={cn("bg-white rounded-xl border p-4 flex items-start gap-3", n.read ? "border-slate-200" : "border-blue-300 bg-blue-50/30")}>
                <div className={cn("w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0", n.read ? "bg-slate-100" : "bg-blue-100")}>
                  <Icon className={cn("w-4 h-4", n.read ? "text-slate-500" : "text-blue-600")} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium text-slate-800">{n.title}</p>
                    {!n.read && <span className="w-2 h-2 rounded-full bg-blue-500 flex-shrink-0" />}
                  </div>
                  {n.message && <p className="text-xs text-slate-500 mt-0.5">{n.message}</p>}
                  <p className="text-xs text-slate-400 mt-1">{n.created_date ? new Date(n.created_date).toLocaleString("pt-PT") : ""}</p>
                </div>
                {!n.read && <button onClick={() => markRead.mutate(n.id)} className="text-xs text-blue-600 hover:text-blue-800 flex-shrink-0">Marcar lida</button>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}