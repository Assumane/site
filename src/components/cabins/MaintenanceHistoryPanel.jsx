import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { History, User, ArrowRight, CheckCircle2, XCircle, Clock } from "lucide-react";
import { formatElapsed } from "@/lib/cabinTransfer";

export default function MaintenanceHistoryPanel({ om }) {
  const [history, setHistory] = useState([]);

  const { data: transfers = [] } = useQuery({
    queryKey: ["cabinTransfers", om.id],
    queryFn: () => base44.entities.CabinMaintenanceTransfer.filter({ work_order_id: om.id }),
  });

  useEffect(() => {
    const events = [];

    // Abertura da OM
    if (om.opened_at) {
      events.push({
        technician: om.responsible_name || "—",
        start: om.opened_at,
        end: null,
        action: "Iniciou manutenção",
        icon: Clock,
        color: "text-blue-600",
      });
    }

    // Transferências
    transfers.forEach(t => {
      if (t.status === "aceita") {
        events.push({
          technician: t.from_technician_name || "—",
          start: t.transfer_date,
          end: t.accepted_at,
          action: `Transferiu para ${t.to_technician_name}`,
          icon: ArrowRight,
          color: "text-indigo-600",
          reason: t.transfer_reason,
        });
        events.push({
          technician: t.to_technician_name,
          start: t.accepted_at,
          end: null,
          action: "Continuou manutenção",
          icon: User,
          color: "text-emerald-600",
        });
      } else if (t.status === "pendente") {
        events.push({
          technician: t.from_technician_name || "—",
          start: t.transfer_date,
          end: null,
          action: `Aguardando ${t.to_technician_name} aceitar`,
          icon: Clock,
          color: "text-amber-600",
          reason: t.transfer_reason,
        });
      } else if (t.status === "recusada") {
        events.push({
          technician: t.to_technician_name,
          start: t.transfer_date,
          end: t.refused_at || t.transfer_date,
          action: "Recusou a tarefa",
          icon: XCircle,
          color: "text-red-600",
          reason: t.refusal_reason,
        });
      }
    });

    // Conclusão
    if (om.completed_at) {
      // Fechar o último evento aberto
      const lastOpen = [...events].reverse().find(e => !e.end);
      if (lastOpen) lastOpen.end = om.completed_at;
      events.push({
        technician: om.validated_by || om.responsible_name || "—",
        start: om.completed_at,
        end: null,
        action: "Finalizou manutenção",
        icon: CheckCircle2,
        color: "text-emerald-600",
      });
    }

    events.sort((a, b) => new Date(a.start || 0) - new Date(b.start || 0));
    setHistory(events);
  }, [transfers, om]);

  const fmtTime = (iso) => iso ? new Date(iso).toLocaleString("pt", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" }) : "—";

  return (
    <div className="border-t border-slate-100 pt-3">
      <h4 className="text-sm font-bold text-slate-700 mb-2 flex items-center gap-1.5">
        <History className="w-4 h-4" />Histórico de Responsáveis ({history.length})
      </h4>

      {history.length === 0 ? (
        <p className="text-slate-400 text-sm text-center py-3">Sem histórico de transferências.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-slate-500 border-b border-slate-100">
                <th className="py-1.5 px-2 font-semibold">Técnico</th>
                <th className="py-1.5 px-2 font-semibold">Início</th>
                <th className="py-1.5 px-2 font-semibold">Fim</th>
                <th className="py-1.5 px-2 font-semibold">Acção</th>
              </tr>
            </thead>
            <tbody>
              {history.map((ev, i) => {
                const Icon = ev.icon || Clock;
                return (
                  <tr key={i} className="border-b border-slate-50">
                    <td className="py-2 px-2">
                      <div className="flex items-center gap-1.5">
                        <Icon className={`w-3 h-3 ${ev.color}`} />
                        <span className="font-medium text-slate-700">{ev.technician}</span>
                      </div>
                      {ev.reason && <p className="text-[10px] text-slate-400 mt-0.5">{ev.reason}</p>}
                    </td>
                    <td className="py-2 px-2 text-slate-600">{fmtTime(ev.start)}</td>
                    <td className="py-2 px-2 text-slate-600">{fmtTime(ev.end)}</td>
                    <td className="py-2 px-2 text-slate-600">{ev.action}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}