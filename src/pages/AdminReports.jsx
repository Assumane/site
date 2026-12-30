import { useState } from "react";
import { Boxes, Layers, Activity, Loader2, Cpu, Zap, TrendingUp, Users, DollarSign, Wrench, ShieldCheck, CalendarClock, FileText, AlertTriangle } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n";
import InventoryByType from "@/components/adminreports/InventoryByType";
import InventoryByCategory from "@/components/adminreports/InventoryByCategory";
import SystemModulesOverview from "@/components/adminreports/SystemModulesOverview";
import OnlineUsersPanel from "@/components/adminreports/OnlineUsersPanel";

const TABS = [
  { key: "modules", label: "Módulos do Sistema", icon: Activity, desc: "Visão em tempo real de todos os módulos" },
  { key: "online", label: "Utilizadores Online", icon: Users, desc: "Localizações e actividade em tempo real" },
  { key: "byType", label: "Inventário por Tipo", icon: Boxes, desc: "Agrupar por cabine, equipamento, material" },
  { key: "byCategory", label: "Inventário por Categoria", icon: Layers, desc: "Agrupar por categoria e corredor" },
];

export default function AdminReports() {
  const [tab, setTab] = useState("modules");
  const { t } = useTranslation();

  const { data: equipment = [] } = useQuery({ queryKey: ["equipment"], queryFn: () => base44.entities.Equipment.list() });
  const { data: parts = [] } = useQuery({ queryKey: ["parts"], queryFn: () => base44.entities.Part.list() });
  const { data: cabins = [] } = useQuery({ queryKey: ["cabins"], queryFn: () => base44.entities.Cabin.list() });
  const { data: workOrders = [] } = useQuery({ queryKey: ["workOrders"], queryFn: () => base44.entities.WorkOrder.list() });
  const { data: technicians = [] } = useQuery({ queryKey: ["technicians"], queryFn: () => base44.entities.Technician.list() });
  const { data: maintenance = [] } = useQuery({ queryKey: ["sealMaintenance"], queryFn: () => base44.entities.SealMaintenanceEntry.list() });
  const { data: activities = [] } = useQuery({ queryKey: ["userActivities"], queryFn: () => base44.entities.UserActivity.list(), refetchInterval: 15000 });

  const totalAssets = equipment.length + parts.length + cabins.length;
  const stockCritical = parts.filter(p => (p.current_stock || 0) <= (p.min_stock || 0) && p.min_stock > 0).length;
  const totalStockValue = parts.reduce((s, p) => s + ((p.current_stock || 0) * (p.cost || 0)), 0);
  const onlineCount = activities.filter(a => a.is_online !== false && a.presence_status !== "offline").length;
  const openWorkOrders = workOrders.filter(w => w.status === "pendente" || w.status === "em_execucao").length;
  const maintenanceCost = maintenance.reduce((s, m) => s + (m.repair_cost || 0), 0);
  const availableTechnicians = technicians.filter(t => t.status === "available").length;
  const cabinsOperational = cabins.filter(c => c.status === "operacional").length;
  const cabinsDown = cabins.filter(c => c.status === "inoperacional").length;
  const equipmentDamaged = equipment.filter(e => e.status === "danificado" || e.status === "sob-manutencao").length;
  const criticalAlerts = stockCritical + cabinsDown + equipmentDamaged;

  const kpis = [
    { label: "Total de Activos", value: totalAssets, icon: Boxes, color: "cyan" },
    { label: "Stock Crítico", value: stockCritical, icon: AlertTriangle, color: "red" },
    { label: "Valor de Stock (MZN)", value: totalStockValue.toLocaleString("pt-PT", { maximumFractionDigits: 0 }), icon: DollarSign, color: "orange" },
    { label: "Utilizadores Online", value: onlineCount, icon: Users, color: "emerald" },
    { label: "Ordens em Aberto", value: openWorkOrders, icon: FileText, color: "cyan" },
    { label: "Custo Manutenção (MZN)", value: maintenanceCost.toLocaleString("pt-PT", { maximumFractionDigits: 0 }), icon: Wrench, color: "orange" },
    { label: "Técnicos Disponíveis", value: `${availableTechnicians}/${technicians.length}`, icon: ShieldCheck, color: "emerald" },
    { label: "Alertas Críticos", value: criticalAlerts, icon: Zap, color: "red" },
  ];

  const kpiColors = {
    cyan: { text: "text-cyan-400", border: "border-cyan-500/30", glow: "shadow-[0_0_25px_-8px_rgba(0,242,255,0.4)]", bg: "bg-cyan-500/10" },
    red: { text: "text-red-400", border: "border-red-500/30", glow: "shadow-[0_0_25px_-8px_rgba(255,68,68,0.4)]", bg: "bg-red-500/10" },
    orange: { text: "text-orange-400", border: "border-orange-500/30", glow: "shadow-[0_0_25px_-8px_rgba(255,153,0,0.4)]", bg: "bg-orange-500/10" },
    emerald: { text: "text-emerald-400", border: "border-emerald-500/30", glow: "shadow-[0_0_25px_-8px_rgba(0,255,136,0.4)]", bg: "bg-emerald-500/10" },
  };

  // System health metrics
  const systemStats = [
    { label: "Cabines Operacionais", value: `${cabinsOperational}/${cabins.length}`, pct: cabins.length > 0 ? Math.round((cabinsOperational / cabins.length) * 100) : 0, color: "emerald", icon: Boxes },
    { label: "Equipamentos Danificados", value: equipmentDamaged, pct: equipment.length > 0 ? Math.round((equipmentDamaged / equipment.length) * 100) : 0, color: "red", icon: Wrench },
    { label: "Ordens Pendentes", value: openWorkOrders, pct: workOrders.length > 0 ? Math.round((openWorkOrders / workOrders.length) * 100) : 0, color: "orange", icon: CalendarClock },
    { label: "Técnicos Activos", value: `${availableTechnicians}/${technicians.length}`, pct: technicians.length > 0 ? Math.round((availableTechnicians / technicians.length) * 100) : 0, color: "cyan", icon: Users },
  ];

  const statColors = {
    emerald: { text: "text-emerald-400", bar: "bg-emerald-400" },
    red: { text: "text-red-400", bar: "bg-red-400" },
    orange: { text: "text-orange-400", bar: "bg-orange-400" },
    cyan: { text: "text-cyan-400", bar: "bg-cyan-400" },
  };

  return (
    <div className="min-h-full p-4 md:p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-100 flex items-center gap-2">
            <Cpu className="w-6 h-6 text-cyan-400" />
            {t("nav.admin_reports")}
          </h1>
          <p className="text-sm text-slate-400 mt-1">Centro de relatórios administrativos em tempo real</p>
        </div>
        <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-xs text-emerald-300 font-medium">Sistema Operacional</span>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {kpis.map((kpi) => {
          const c = kpiColors[kpi.color];
          return (
            <div key={kpi.label} className={cn("rounded-2xl border bg-[#161c2d]/80 backdrop-blur-md p-5 transition-all hover:scale-[1.02]", c.border, c.glow)}>
              <div className="flex items-center justify-between mb-2">
                <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center", c.bg)}>
                  <kpi.icon className={cn("w-5 h-5", c.text)} />
                </div>
              </div>
              <p className={cn("text-xl md:text-2xl font-bold", c.text)}>{kpi.value}</p>
              <p className="text-xs text-slate-400 mt-1">{kpi.label}</p>
            </div>
          );
        })}
      </div>

      {/* System Health Row */}
      <div className="rounded-2xl border border-slate-700/40 bg-[#0a0e17]/60 backdrop-blur-md p-5">
        <div className="flex items-center gap-2 mb-4">
          <TrendingUp className="w-5 h-5 text-cyan-400" />
          <h3 className="text-sm font-semibold text-slate-200">Saúde do Sistema</h3>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {systemStats.map((stat) => {
            const c = statColors[stat.color];
            return (
              <div key={stat.label} className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <stat.icon className={cn("w-3.5 h-3.5", c.text)} />
                    <span className="text-xs text-slate-400">{stat.label}</span>
                  </div>
                  <span className={cn("text-sm font-bold", c.text)}>{stat.value}</span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div className={cn("h-full rounded-full transition-all duration-500", c.bar)} style={{ width: `${stat.pct}%` }} />
                </div>
                <p className="text-[10px] text-slate-500 text-right">{stat.pct}%</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Tab Selector */}
      <div className="flex flex-wrap gap-2">
        {TABS.map((tb) => (
          <button
            key={tb.key}
            onClick={() => setTab(tb.key)}
            className={cn(
              "flex items-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-medium transition-all",
              tab === tb.key
                ? "bg-cyan-500/15 border-cyan-400/40 text-cyan-300 shadow-[0_0_20px_-5px_rgba(0,242,255,0.3)]"
                : "bg-[#161c2d]/60 border-slate-700/50 text-slate-400 hover:text-slate-200 hover:border-slate-600"
            )}
          >
            <tb.icon className="w-4 h-4" />
            {tb.label}
            {tb.key === "online" && onlineCount > 0 && (
              <span className="ml-1 px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">{onlineCount}</span>
            )}
          </button>
        ))}
      </div>

      {/* Tab Description */}
      <div className="flex items-center gap-2 text-xs text-slate-500">
        <span className="w-1 h-4 rounded-full bg-cyan-400" />
        {TABS.find((tb) => tb.key === tab)?.desc}
      </div>

      {/* Content */}
      <div className="rounded-2xl border border-slate-700/40 bg-[#0a0e17]/60 backdrop-blur-md p-5 md:p-6">
        {tab === "modules" && <SystemModulesOverview />}
        {tab === "online" && <OnlineUsersPanel />}
        {tab === "byType" && <InventoryByType />}
        {tab === "byCategory" && <InventoryByCategory />}
      </div>
    </div>
  );
}