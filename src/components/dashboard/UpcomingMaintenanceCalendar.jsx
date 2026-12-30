import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { differenceInDays, format, isPast } from "date-fns";
import { ptBR } from "date-fns/locale";
import { CalendarClock, AlertTriangle, Clock, CheckCircle2 } from "lucide-react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";

const PRIORITY_COLORS = {
  critical: "bg-red-500/80",
  high: "bg-orange-500/80",
  medium: "bg-blue-500/80",
  low: "bg-slate-500/80"
};

export default function UpcomingMaintenanceCalendar({ plans, equipment }) {
  const eqMap = useMemo(() => Object.fromEntries(equipment.map((e) => [e.id, e])), [equipment]);

  const upcoming = useMemo(() => {
    return plans.
    filter((p) => p.status !== "paused" && p.next_due_date).
    map((p) => ({
      ...p,
      daysLeft: differenceInDays(new Date(p.next_due_date), new Date()),
      eq: eqMap[p.equipment_id]
    })).
    sort((a, b) => a.daysLeft - b.daysLeft).
    slice(0, 8);
  }, [plans, eqMap]);

  const overdue = upcoming.filter((p) => p.daysLeft < 0).length;
  const dueThisWeek = upcoming.filter((p) => p.daysLeft >= 0 && p.daysLeft <= 7).length;

  return (
    <Card className="border-0 bg-white/10 backdrop-blur-md shadow-xl border border-white/10">
      <CardHeader className="pb-2">
        <CardTitle className="text-white flex items-center gap-2 text-base">
          <CalendarClock className="w-5 h-5 text-cyan-300" />
          Próximas Manutenções Preventivas
          <div className="ml-auto flex gap-2">
            {overdue > 0 &&
            <span className="text-xs bg-red-500/80 text-white px-2 py-0.5 rounded-full flex items-center gap-1">
                <AlertTriangle className="w-3 h-3" />{overdue} atrasada{overdue > 1 ? "s" : ""}
              </span>
            }
            {dueThisWeek > 0 &&
            <span className="text-xs bg-orange-500/80 text-white px-2 py-0.5 rounded-full flex items-center gap-1">
                <Clock className="w-3 h-3" />{dueThisWeek} esta semana
              </span>
            }
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {upcoming.length === 0 ?
        <div className="text-center py-6">
            <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto mb-2" />
            <p className="text-slate-400 text-sm">Nenhuma manutenção agendada</p>
          </div> :

        <div className="space-y-2">
            {upcoming.map((plan) => {
            const isOverdue = plan.daysLeft < 0;
            const isUrgent = plan.daysLeft >= 0 && plan.daysLeft <= 7;
            return (
              <div key={plan.id} className="flex items-center gap-3 py-2 border-b border-white/5 last:border-0">
                  {/* Priority dot */}
                  <div className={`w-2 h-2 rounded-full flex-shrink-0 ${PRIORITY_COLORS[plan.priority] || PRIORITY_COLORS.medium}`} />
                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-white truncate [font-family:'Albert_Sans',_sans-serif] font-light">{plan.title}</p>
                    <p className="text-xs text-slate-400 truncate">{plan.eq?.name || "—"} · {plan.eq?.code || ""}</p>
                  </div>
                  {/* Date badge */}
                  <div className="flex-shrink-0 text-right">
                    <p className={`text-xs font-semibold ${isOverdue ? "text-red-400" : isUrgent ? "text-orange-400" : "text-slate-300"}`}>
                      {format(new Date(plan.next_due_date), "dd/MM", { locale: ptBR })}
                    </p>
                    <p className={`text-xs ${isOverdue ? "text-red-500" : isUrgent ? "text-orange-500" : "text-slate-500"}`}>
                      {isOverdue ? `${Math.abs(plan.daysLeft)}d atraso` : plan.daysLeft === 0 ? "Hoje" : `${plan.daysLeft}d`}
                    </p>
                  </div>
                </div>);

          })}
          </div>
        }
        <Link to={createPageUrl("PreventiveMaintenance")} className="block mt-3 text-xs text-blue-400 hover:text-blue-300">
          Gerir manutenção preventiva →
        </Link>
      </CardContent>
    </Card>);

}