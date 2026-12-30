import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Loader2, Activity, ShieldCheck, Wrench, Package, Users, FileText, Building2, Boxes, Mail, Radar, Workflow, LifeBuoy, Fingerprint, Gauge, MessageSquare, CalendarClock, Truck, TrendingUp, AlertTriangle, Clock, CheckCircle } from "lucide-react";
import { cn } from "@/lib/utils";

export default function SystemModulesOverview() {
  const q = useQueries();

  const modules = [
    { label: "Selos / Equipamentos", icon: Wrench, data: q.equipment, color: "emerald", sub: [
      { label: "Disponíveis", value: q.equipment.data?.filter(e => e.status === "disponivel").length || 0 },
      { label: "Manutenção", value: q.equipment.data?.filter(e => e.status === "sob-manutencao").length || 0 },
      { label: "Danificados", value: q.equipment.data?.filter(e => e.status === "danificado").length || 0 },
    ]},
    { label: "Cabines", icon: Building2, data: q.cabins, color: "cyan", sub: [
      { label: "Operacionais", value: q.cabins.data?.filter(c => c.status === "operacional").length || 0 },
      { label: "Manutenção", value: q.cabins.data?.filter(c => c.status === "em_manutencao").length || 0 },
      { label: "Inoperacionais", value: q.cabins.data?.filter(c => c.status === "inoperacional").length || 0 },
    ]},
    { label: "Peças / Stock", icon: Package, data: q.parts, color: "orange", sub: [
      { label: "Stock Total", value: q.parts.data?.reduce((s, p) => s + (p.current_stock || 0), 0) || 0 },
      { label: "Stock Baixo", value: q.parts.data?.filter(p => (p.current_stock || 0) <= (p.min_stock || 0) && p.min_stock > 0).length || 0 },
      { label: "Crítico", value: q.parts.data?.filter(p => (p.current_stock || 0) <= (p.reorder_point || 0) && p.reorder_point > 0).length || 0 },
    ]},
    { label: "Movimentações", icon: Boxes, data: q.movements, color: "orange", sub: [
      { label: "Entradas", value: q.movements.data?.filter(m => m.movement_type === "entrada").length || 0 },
      { label: "Saídas", value: q.movements.data?.filter(m => m.movement_type === "saida").length || 0 },
    ]},
    { label: "Técnicos", icon: Users, data: q.technicians, color: "cyan", sub: [
      { label: "Disponíveis", value: q.technicians.data?.filter(t => t.status === "available").length || 0 },
      { label: "Ocupados", value: q.technicians.data?.filter(t => t.status === "busy").length || 0 },
      { label: "Fora serviço", value: q.technicians.data?.filter(t => t.status === "off_duty").length || 0 },
    ]},
    { label: "Ordens de Trabalho", icon: FileText, data: q.workOrders, color: "emerald", sub: [
      { label: "Pendentes", value: q.workOrders.data?.filter(w => w.status === "pendente").length || 0 },
      { label: "Em execução", value: q.workOrders.data?.filter(w => w.status === "em_execucao").length || 0 },
      { label: "Concluídas", value: q.workOrders.data?.filter(w => w.status === "concluida").length || 0 },
    ]},
    { label: "Relatórios Diários", icon: FileText, data: q.dailyReports, color: "cyan", sub: [] },
    { label: "Manutenção Preventiva", icon: CalendarClock, data: q.preventive, color: "emerald", sub: [
      { label: "Agendadas", value: q.preventive.data?.filter(p => p.status === "agendada").length || 0 },
      { label: "Atrasadas", value: q.preventive.data?.filter(p => p.status === "atrasada").length || 0 },
    ]},
    { label: "Logística", icon: Truck, data: q.logistics, color: "orange", sub: [] },
    { label: "Inventários", icon: Boxes, data: q.inventorySessions, color: "emerald", sub: [
      { label: "Abertos", value: q.inventorySessions.data?.filter(s => s.status === "aberto" || s.status === "em_contagem").length || 0 },
      { label: "Finalizados", value: q.inventorySessions.data?.filter(s => s.status === "finalizado").length || 0 },
    ]},
    { label: "Divergências", icon: Activity, data: q.divergences, color: "red", sub: [
      { label: "Pendentes", value: q.divergences.data?.filter(d => d.status === "pendente").length || 0 },
    ]},
    { label: "RFQs", icon: Mail, data: q.rfqs, color: "orange", sub: [
      { label: "Pendentes", value: q.rfqs.data?.filter(r => r.status === "pendente" || r.status === "enviada").length || 0 },
      { label: "Respondidas", value: q.rfqs.data?.filter(r => r.status === "respondida" || r.status === "aprovada").length || 0 },
    ]},
    { label: "Supervisores", icon: ShieldCheck, data: q.supervisors, color: "cyan", sub: [] },
    { label: "Logs de Auditoria", icon: Radar, data: q.auditLogs, color: "cyan", sub: [] },
    { label: "Sessões de Utilizador", icon: Clock, data: q.sessions, color: "cyan", sub: [] },
    { label: "Automação", icon: Workflow, data: q.automations, color: "purple", sub: [] },
    { label: "Tickets de Suporte", icon: LifeBuoy, data: q.tickets, color: "orange", sub: [
      { label: "Abertos", value: q.tickets.data?.filter(t => t.status === "aberto" || t.status === "em_andamento").length || 0 },
      { label: "Resolvidos", value: q.tickets.data?.filter(t => t.status === "resolvido" || t.status === "fechado").length || 0 },
    ]},
    { label: "Alertas de Segurança", icon: Fingerprint, data: q.securityAlerts, color: "red", sub: [] },
    { label: "Notificações", icon: MessageSquare, data: q.notifications, color: "purple", sub: [
      { label: "Não lidas", value: q.notifications.data?.filter(n => !n.read).length || 0 },
    ]},
    { label: "Manutenção de Selos", icon: Wrench, data: q.sealMaintenance, color: "emerald", sub: [
      { label: "Abertas", value: q.sealMaintenance.data?.filter(m => m.status === "aberta").length || 0 },
      { label: "Concluídas", value: q.sealMaintenance.data?.filter(m => m.status === "concluida").length || 0 },
    ]},
  ];

  const colorMap = {
    cyan: { text: "text-cyan-400", border: "border-cyan-500/20", glow: "hover:shadow-[0_0_15px_-3px_rgba(0,242,255,0.4)]", bg: "bg-cyan-500/10", dot: "bg-cyan-400" },
    emerald: { text: "text-emerald-400", border: "border-emerald-500/20", glow: "hover:shadow-[0_0_15px_-3px_rgba(0,255,136,0.4)]", bg: "bg-emerald-500/10", dot: "bg-emerald-400" },
    orange: { text: "text-orange-400", border: "border-orange-500/20", glow: "hover:shadow-[0_0_15px_-3px_rgba(255,153,0,0.4)]", bg: "bg-orange-500/10", dot: "bg-orange-400" },
    red: { text: "text-red-400", border: "border-red-500/20", glow: "hover:shadow-[0_0_15px_-3px_rgba(255,68,68,0.4)]", bg: "bg-red-500/10", dot: "bg-red-400" },
    purple: { text: "text-purple-400", border: "border-purple-500/20", glow: "hover:shadow-[0_0_15px_-3px_rgba(168,85,247,0.4)]", bg: "bg-purple-500/10", dot: "bg-purple-400" },
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
      {modules.map((m) => {
        const count = m.data?.data?.length ?? 0;
        const loading = m.data?.isLoading;
        const c = colorMap[m.color] || colorMap.cyan;
        return (
          <div key={m.label} className={cn("rounded-xl border bg-[#161c2d]/70 backdrop-blur-sm p-4 transition-all hover:scale-[1.02]", c.border, c.glow)}>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center", c.bg)}>
                  <m.icon className={cn("w-4 h-4", c.text)} />
                </div>
                <span className="text-xs font-medium text-slate-300">{m.label}</span>
              </div>
              {loading ? (
                <Loader2 className={cn("w-3.5 h-3.5 animate-spin", c.text)} />
              ) : (
                <div className="flex items-center gap-1.5">
                  <span className={cn("w-2 h-2 rounded-full animate-pulse", c.dot)} />
                  <span className="text-2xl font-bold text-slate-100">{count}</span>
                </div>
              )}
            </div>
            {m.sub.length > 0 && !loading && (
              <div className="mt-2 pt-2 border-t border-slate-700/30 flex flex-wrap gap-x-3 gap-y-1">
                {m.sub.map((s) => (
                  <div key={s.label} className="flex items-center gap-1 text-[10px]">
                    <span className="text-slate-500">{s.label}:</span>
                    <span className={cn("font-bold", s.value > 0 && (m.color === "red" || (s.label === "Crítico" || s.label === "Stock Baixo" || s.label === "Inoperacionais" || s.label === "Danificados")) ? "text-red-400" : "text-slate-300")}>{s.value}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function useQueries() {
  const equipment = useQuery({ queryKey: ["equipment"], queryFn: () => base44.entities.Equipment.list() });
  const cabins = useQuery({ queryKey: ["cabins"], queryFn: () => base44.entities.Cabin.list() });
  const parts = useQuery({ queryKey: ["parts"], queryFn: () => base44.entities.Part.list() });
  const movements = useQuery({ queryKey: ["partMovements"], queryFn: () => base44.entities.PartMovement.list() });
  const technicians = useQuery({ queryKey: ["technicians"], queryFn: () => base44.entities.Technician.list() });
  const workOrders = useQuery({ queryKey: ["workOrders"], queryFn: () => base44.entities.WorkOrder.list() });
  const dailyReports = useQuery({ queryKey: ["dailyReports"], queryFn: () => base44.entities.DailyReport.list() });
  const preventive = useQuery({ queryKey: ["preventiveMaintenance"], queryFn: () => base44.entities.PreventiveMaintenance.list() });
  const logistics = useQuery({ queryKey: ["logistics"], queryFn: () => base44.entities.Logistics.list() });
  const inventorySessions = useQuery({ queryKey: ["sealInventorySessions"], queryFn: () => base44.entities.SealInventorySession.list() });
  const divergences = useQuery({ queryKey: ["sealDivergences"], queryFn: () => base44.entities.SealDivergence.list() });
  const rfqs = useQuery({ queryKey: ["rfqs"], queryFn: () => base44.entities.RFQ.list() });
  const supervisors = useQuery({ queryKey: ["supervisors"], queryFn: () => base44.entities.Supervisor.list() });
  const auditLogs = useQuery({ queryKey: ["auditLogs"], queryFn: () => base44.entities.AuditLog.list() });
  const sessions = useQuery({ queryKey: ["userSessions"], queryFn: () => base44.entities.UserSession.list() });
  const automations = useQuery({ queryKey: ["automations"], queryFn: () => base44.entities.Automation.list() });
  const tickets = useQuery({ queryKey: ["supportTickets"], queryFn: () => base44.entities.SupportTicket.list() });
  const securityAlerts = useQuery({ queryKey: ["securityAlerts"], queryFn: () => base44.entities.SecurityAlert.list() });
  const notifications = useQuery({ queryKey: ["notifications"], queryFn: () => base44.entities.Notification.list() });
  const sealMaintenance = useQuery({ queryKey: ["sealMaintenanceEntries"], queryFn: () => base44.entities.SealMaintenanceEntry.list() });

  return { equipment, cabins, parts, movements, technicians, workOrders, dailyReports, preventive,
    logistics, inventorySessions, divergences, rfqs, supervisors, auditLogs, sessions,
    automations, tickets, securityAlerts, notifications, sealMaintenance };
}