import { useQuery, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { FileText, Wrench, Users, TrendingUp, Package, AlertTriangle, Loader2, BarChart2, Activity, RefreshCw, History, Boxes } from "lucide-react";
import { useGlitchEffect } from "@/hooks/useGlitchEffect";
import { cn } from "@/lib/utils";
import { subDays, subMonths, startOfMonth, endOfMonth } from "date-fns";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import KpiCard from "@/components/dashboard/KpiCard";
import MaterialConsumptionChart from "@/components/dashboard/MaterialConsumptionChart";
import EquipmentAvailabilityChart from "@/components/dashboard/EquipmentAvailabilityChart";
import TechnicianWorkloadChart from "@/components/dashboard/TechnicianWorkloadChart";
import LowStockAlert from "@/components/dashboard/LowStockAlert";
import RecentReportsList from "@/components/dashboard/RecentReportsList";
import UpcomingMaintenanceCalendar from "@/components/dashboard/UpcomingMaintenanceCalendar";
import RepairsByMonthChart from "@/components/analytics/RepairsByMonthChart";
import AvgRepairTimeChart from "@/components/analytics/AvgRepairTimeChart";
import ConsumableStockChart from "@/components/analytics/ConsumableStockChart";
import SealTimeline from "@/components/analytics/SealTimeline";
import RepairRateChart from "@/components/kpidashboard/RepairRateChart";
import MTTRChart from "@/components/kpidashboard/MTTRChart";
import BacklogByCorridorChart from "@/components/kpidashboard/BacklogByCorridorChart";
import KpiGauge from "@/components/kpidashboard/KpiGauge";
import FilterBar from "@/components/dashboard/FilterBar";
import InventoryView from "@/components/dashboard/InventoryView";
import SealListDialog from "@/components/dashboard/SealListDialog";
import { useRealtimeSync } from "@/hooks/useRealtimeSync";

const VIEWS = [
  { key: "overview", label: "Visão Geral", icon: BarChart2 },
  { key: "analytics", label: "Análise & Histórico", icon: History },
  { key: "kpis", label: "KPIs em Tempo Real", icon: Activity },
  { key: "inventario", label: "Inventário de Selos", icon: Boxes },
];

function StatBadge({ label, value, color }) {
  const colors = {
    green: "bg-emerald-500/20 text-emerald-300 border-emerald-400/20",
    blue: "bg-blue-500/20 text-blue-300 border-blue-400/20",
    amber: "bg-amber-500/20 text-amber-300 border-amber-400/20",
    red: "bg-red-500/20 text-red-300 border-red-400/20",
    purple: "bg-purple-500/20 text-purple-300 border-purple-400/20",
  };
  return (
    <div className={`rounded-2xl border backdrop-blur-sm p-5 flex flex-col gap-1 ${colors[color] || colors.blue}`}>
      <p className="text-3xl font-bold">{value}</p>
      <p className="text-xs font-medium opacity-80">{label}</p>
    </div>
  );
}

export default function Dashboard() {
  const [view, setView] = useState("overview");
  const [filters, setFilters] = useState({ startDate: "", endDate: "", corridor: "", sealType: "", technicianId: "" });
  const [selectedStatus, setSelectedStatus] = useState(null);
  const [listDialogOpen, setListDialogOpen] = useState(false);
  const queryClient = useQueryClient();

  const { data: reports = [], isLoading: l1 } = useQuery({
    queryKey: ["dailyReports"],
    queryFn: () => base44.entities.DailyReport.list("-date"),
  });
  const { data: equipment = [], isLoading: l2 } = useQuery({
    queryKey: ["equipment"],
    queryFn: () => base44.entities.Equipment.list(),
  });
  const { data: technicians = [], isLoading: l3 } = useQuery({
    queryKey: ["technicians"],
    queryFn: () => base44.entities.Technician.list(),
  });
  const { data: parts = [], isLoading: l4 } = useQuery({
    queryKey: ["parts"],
    queryFn: () => base44.entities.Part.list(),
  });
  const { data: movements = [], isLoading: l5 } = useQuery({
    queryKey: ["partMovements"],
    queryFn: () => base44.entities.PartMovement.list("-date"),
  });
  const { data: maintenancePlans = [], isLoading: l6 } = useQuery({
    queryKey: ["preventiveMaintenance"],
    queryFn: () => base44.entities.PreventiveMaintenance.list("-next_due_date"),
  });
  const { data: logistics = [] } = useQuery({
    queryKey: ["logistics"],
    queryFn: () => base44.entities.Logistics.list("-delivery_date"),
  });

  // Real-time sync via subscriptions (replaces 2-second polling to avoid rate limits)
  useRealtimeSync("DailyReport", ["dailyReports"]);
  useRealtimeSync("Equipment", ["equipment"]);
  useRealtimeSync("Technician", ["technicians"]);
  useRealtimeSync("Part", ["parts"]);
  useRealtimeSync("PartMovement", ["partMovements"]);
  useRealtimeSync("PreventiveMaintenance", ["preventiveMaintenance"]);
  useRealtimeSync("Logistics", ["logistics"]);

  const filteredReports = useMemo(() => reports.filter(r => {
    if (filters.startDate && new Date(r.date) < new Date(filters.startDate)) return false;
    if (filters.endDate && new Date(r.date) > new Date(filters.endDate)) return false;
    if (filters.corridor && r.location !== filters.corridor) return false;
    return true;
  }), [reports, filters]);

  const filteredEquipment = useMemo(() => equipment.filter(e => {
    if (filters.startDate && e.created_date && new Date(e.created_date) < new Date(filters.startDate)) return false;
    if (filters.endDate && e.created_date && new Date(e.created_date) > new Date(filters.endDate)) return false;
    if (filters.corridor && e.corridor !== filters.corridor) return false;
    if (filters.sealType && e.seal_type !== filters.sealType) return false;
    if (filters.technicianId && e.technician_id !== filters.technicianId) return false;
    return true;
  }), [equipment, filters]);

  const filteredKpis = useMemo(() => {
    const sf = filters.sealType
      ? { granel: filters.sealType === "Granel", contentor: filters.sealType === "Contentor", combustivel: filters.sealType === "Combustivel" }
      : { granel: true, contentor: true, combustivel: true };
    const sumP = (arr, p) => arr.reduce((s, r) => {
      let v = 0;
      if (sf.granel) v += r[`${p}_granel`] || 0;
      if (sf.contentor) v += r[`${p}_contentor`] || 0;
      if (sf.combustivel) v += r[`${p}_combustivel`] || 0;
      return s + v;
    }, 0);
    const entrada = sumP(filteredReports, "entrada");
    const reparado = sumP(filteredReports, "reparado");
    const repairRate = entrada > 0 ? Math.round((reparado / entrada) * 100) : 0;
    const repaired = filteredEquipment.filter(e => e.repair_date && e.created_date);
    const mttrVals = repaired.map(e => Math.max(0, Math.round((new Date(e.repair_date) - new Date(e.created_date)) / 86400000))).filter(d => d <= 365);
    const mttr = mttrVals.length > 0 ? Math.round(mttrVals.reduce((a, b) => a + b, 0) / mttrVals.length) : 0;
    const backlog = filteredEquipment.filter(e => e.status === "backlog").length;
    const emManutencao = filteredEquipment.filter(e => e.status === "sob-manutencao").length;
    const reparados = filteredEquipment.filter(e => e.status === "reparado").length;
    const danificados = filteredEquipment.filter(e => e.status === "danificados-totalidade").length;
    const entradaAtivos = filteredEquipment.filter(e => e.status === "entrada" || e.status === "por-reparar").length;
    const saidaAtivos = filteredEquipment.filter(e => e.status === "saida").length;
    return { repairRate, mttr, entrada, reparado, backlog, emManutencao, reparados, danificados, total: filteredEquipment.length, entradaAtivos, saidaAtivos };
  }, [filteredReports, filteredEquipment, filters.sealType]);

  const isLoading = l1 || l2 || l3 || l4 || l5 || l6;

  // Overview KPIs — cruzando Equipment com Logistics
  // Entrada: selos que deram entrada para reparação
  // Reparado: selos reparados que se encontram na logística (pendentes/em trânsito/aprovados)
  // Saída: selos que saíram da logística e foram entregues nas operações
  const totals = useMemo(() => {
    // Conjuntos de números de equipamento na logística
    const logisticsActive = new Set();  // na logística, ainda não entregues
    const logisticsDelivered = new Set(); // entregues nas operações
    logistics.forEach(l => {
      if (!l.equipment_numbers) return;
      const nums = l.equipment_numbers.split(",").map(n => n.trim()).filter(Boolean);
      if (l.status === "entregue") {
        nums.forEach(n => logisticsDelivered.add(n));
      } else if (l.status !== "cancelado") {
        nums.forEach(n => logisticsActive.add(n));
      }
    });

    return {
      entrada: equipment.filter(e => e.status === "entrada" || e.status === "por-reparar").length,
      reparado: equipment.filter(e =>
        e.status === "reparado" && logisticsActive.has(e.equipment_number)
      ).length,
      saida: equipment.filter(e =>
        e.status === "saida" || logisticsDelivered.has(e.equipment_number)
      ).length,
    };
  }, [equipment, logistics]);

  const lowStockCount = parts.filter(p => (p.current_stock ?? 0) <= (p.min_stock ?? 0) && (p.min_stock ?? 0) > 0).length;
  const availableTechs = technicians.filter(t => t.status === "available").length;

  // KPI Dashboard calcs
  const kpis = useMemo(() => {
    const now = new Date();
    const last30 = subDays(now, 30);
    const thisMonthStart = startOfMonth(now);
    const thisMonthEnd = endOfMonth(now);
    const lastMonthStart = startOfMonth(subMonths(now, 1));
    const lastMonthEnd = endOfMonth(subMonths(now, 1));

    const thisMonth = reports.filter(r => { const d = new Date(r.date); return d >= thisMonthStart && d <= thisMonthEnd; });
    const lastMonth = reports.filter(r => { const d = new Date(r.date); return d >= lastMonthStart && d <= lastMonthEnd; });
    const sum = (arr, fields) => arr.reduce((s, r) => s + fields.reduce((f, k) => f + (r[k] || 0), 0), 0);

    const entradaMes = sum(thisMonth, ["entrada_granel", "entrada_contentor", "entrada_combustivel"]);
    const reparadoMes = sum(thisMonth, ["reparado_granel", "reparado_contentor", "reparado_combustivel"]);
    const entradaMesAnterior = sum(lastMonth, ["entrada_granel", "entrada_contentor", "entrada_combustivel"]);
    const reparadoMesAnterior = sum(lastMonth, ["reparado_granel", "reparado_contentor", "reparado_combustivel"]);
    const taxaAtual = entradaMes > 0 ? Math.round((reparadoMes / entradaMes) * 100) : 0;
    const taxaAnterior = entradaMesAnterior > 0 ? Math.round((reparadoMesAnterior / entradaMesAnterior) * 100) : 0;
    const trendTaxa = taxaAnterior > 0 ? Math.round(taxaAtual - taxaAnterior) : 0;

    const repairedRecent = equipment.filter(eq => eq.repair_date && new Date(eq.repair_date) >= last30);
    const mttrValues = repairedRecent.map(eq => Math.max(0, Math.round((new Date(eq.repair_date) - new Date(eq.created_date)) / (1000 * 60 * 60 * 24)))).filter(d => d <= 365);
    const mttr = mttrValues.length > 0 ? Math.round(mttrValues.reduce((a, b) => a + b, 0) / mttrValues.length) : 0;

    const latestPerCorridor = ["Norte", "Centro", "Sul"].map(c => {
      const cr = reports.filter(r => r.location === c).sort((a, b) => new Date(b.date) - new Date(a.date))[0];
      return cr ? (cr.backlog_granel || 0) + (cr.backlog_contentor || 0) + (cr.backlog_combustivel || 0) : 0;
    });
    const backlogTotal = latestPerCorridor.reduce((a, b) => a + b, 0);
    const emManutencao = equipment.filter(e => e.status === "sob-manutencao").length;
    const reparados = equipment.filter(e => e.status === "reparado").length;
    const danificados = equipment.filter(e => e.status === "danificados-totalidade").length;
    const total = equipment.length;

    return { taxaAtual, trendTaxa, reparadoMes, entradaMes, mttr, emManutencao, reparados, danificados, backlogTotal, total };
  }, [reports, equipment]);

  const dataKey = `${reports.length}-${equipment.length}-${parts.length}`;
  const { glitching: kpiGlitch } = useGlitchEffect(dataKey);
  const consumibleParts = parts.filter(p => p.material_type === "consumivel");

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-blue-400" />
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">

        {/* View Switcher */}
        <div className="flex flex-wrap gap-2 bg-white/5 rounded-xl p-1.5 border border-white/10 w-fit">
          {VIEWS.map(v => (
            <button key={v.key} onClick={() => setView(v.key)}
              className={cn(
                "flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all font-mono",
                view === v.key
                  ? "border border-green-500/40 text-green-300"
                  : "text-slate-400 hover:text-slate-200"
              )}
              style={view === v.key ? { background: "rgba(0,255,136,0.08)", textShadow: "0 0 8px rgba(0,255,136,0.5)" } : {}}>
              <v.icon className="w-4 h-4" />{v.label}
            </button>
          ))}
          {view === "kpis" && (
            <button onClick={() => { queryClient.invalidateQueries({ queryKey: ["dailyReports"] }); queryClient.invalidateQueries({ queryKey: ["equipment"] }); }}
              className="flex items-center gap-1 px-3 py-2 rounded-lg text-xs text-slate-400 hover:text-slate-200 transition-all">
              <RefreshCw className="w-3.5 h-3.5" />Actualizar
            </button>
          )}
        </div>

        {/* ── OVERVIEW ── */}
        {view === "overview" && (
          <>
            <div className={cn("grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3", kpiGlitch && "glitch-load")}>
              <KpiCard title="Entrada" value={totals.entrada} subtitle="Gestão de Ativos" icon={TrendingUp} color="blue" glitching={kpiGlitch} />
              <KpiCard title="Reparado" value={totals.reparado} subtitle="Gestão de Ativos" icon={Wrench} color="green" glitching={kpiGlitch} />
              <KpiCard title="Saída" value={totals.saida} subtitle="Gestão de Ativos" icon={FileText} color="purple" glitching={kpiGlitch} />
              <KpiCard title="Alertas Stock" value={lowStockCount} subtitle="abaixo do mínimo" icon={Package} color={lowStockCount > 0 ? "red" : "green"} glitching={kpiGlitch} />
              <KpiCard title="Técnicos Disp." value={`${availableTechs}/${technicians.length}`} subtitle="disponíveis agora" icon={Users} color="purple" glitching={kpiGlitch} />
            </div>

            <MaterialConsumptionChart parts={parts} movements={movements} />

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <EquipmentAvailabilityChart equipment={equipment} />
              <TechnicianWorkloadChart technicians={technicians} />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <LowStockAlert parts={parts} />
              <RecentReportsList reports={reports} />
            </div>

            <UpcomingMaintenanceCalendar plans={maintenancePlans} equipment={equipment} />
          </>
        )}

        {/* ── ANALYTICS ── */}
        {view === "analytics" && (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-2">
              <StatBadge label="Selos Reparados" value={kpis.reparados} color="green" />
              <StatBadge label="Em Manutenção" value={kpis.emManutencao} color="amber" />
              <StatBadge label="Stock Crítico" value={lowStockCount} color={lowStockCount > 0 ? "red" : "green"} />
              <StatBadge label="Danificados Total" value={kpis.danificados} color={kpis.danificados > 0 ? "red" : "green"} />
            </div>

            {/* Tab switcher inside analytics */}
            <AnalyticsSubView equipment={equipment} parts={consumibleParts} logistics={logistics} />
          </>
        )}

        {/* ── KPIs ── */}
        {view === "kpis" && (
          <>
            <FilterBar filters={filters} setFilters={setFilters} technicians={technicians} />
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <StatBadge label="Taxa Reparação" value={`${filteredKpis.repairRate}%`} color={filteredKpis.repairRate >= 70 ? "green" : filteredKpis.repairRate >= 40 ? "amber" : "red"} />
              <StatBadge label="Reparados" value={filteredKpis.reparados} color="green" />
              <StatBadge label="Entrada" value={filteredKpis.entradaAtivos} color="blue" />
              <StatBadge label="MTTR (dias)" value={`${filteredKpis.mttr}d`} color={filteredKpis.mttr <= 3 ? "green" : filteredKpis.mttr <= 7 ? "amber" : "red"} />
              <StatBadge label="Backlog" value={filteredKpis.backlog} color={filteredKpis.backlog === 0 ? "green" : filteredKpis.backlog <= 20 ? "amber" : "red"} />
              <StatBadge label="Em Manutenção" value={filteredKpis.emManutencao} color="purple" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <KpiGauge label="Taxa de Reparação" value={filteredKpis.repairRate} unit="%" max={100}
                color={filteredKpis.repairRate >= 70 ? "green" : filteredKpis.repairRate >= 40 ? "amber" : "red"}
                sub="período filtrado" />
              <KpiGauge label="MTTR" value={filteredKpis.mttr} unit="d" max={14}
                color={filteredKpis.mttr <= 3 ? "green" : filteredKpis.mttr <= 7 ? "amber" : "red"}
                sub="período filtrado" />
              <KpiGauge label="Selos Reparados" value={filteredKpis.reparados} unit="" max={filteredKpis.total || 1}
                color="green" sub="prontos para envio" />
              <KpiGauge label="Danificados Total" value={filteredKpis.danificados} unit="" max={filteredKpis.total || 1}
                color={filteredKpis.danificados === 0 ? "green" : "red"} sub="danificação irreparável" />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <RepairRateChart reports={filteredReports} />
              <MTTRChart equipment={filteredEquipment} />
            </div>

            <BacklogByCorridorChart reports={filteredReports} />
          </>
        )}

        {/* ── INVENTÁRIO ── */}
        {view === "inventario" && (
          <>
            <FilterBar filters={filters} setFilters={setFilters} technicians={technicians} />
            <InventoryView
              equipment={filteredEquipment}
              onSelect={(status) => {
                setSelectedStatus({ status, seals: filteredEquipment.filter(e => e.status === status) });
                setListDialogOpen(true);
              }}
            />
          </>
        )}

      </div>
      <SealListDialog
        open={listDialogOpen}
        onClose={() => setListDialogOpen(false)}
        status={selectedStatus?.status}
        seals={selectedStatus?.seals || []}
      />
    </div>
  );
}

function AnalyticsSubView({ equipment, parts, logistics }) {
  const [subtab, setSubtab] = useState("charts");
  return (
    <div className="space-y-5">
      <div className="flex gap-1 bg-white/5 rounded-xl p-1 border border-white/10 w-fit">
        {[{ key: "charts", label: "Gráficos" }, { key: "history", label: "Histórico de Selos" }].map(t => (
          <button key={t.key} onClick={() => setSubtab(t.key)}
            className={cn(
              "px-4 py-2 rounded-lg text-sm font-medium transition-all font-mono",
              subtab === t.key ? "border border-green-500/30 text-green-300" : "text-slate-400 hover:text-slate-200"
            )}
            style={subtab === t.key ? { background: "rgba(0,255,136,0.06)" } : {}}>
            {t.label}
          </button>
        ))}
      </div>
      {subtab === "charts" && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <RepairsByMonthChart equipment={equipment} />
            <AvgRepairTimeChart equipment={equipment} />
          </div>
          <ConsumableStockChart parts={parts} />
        </div>
      )}
      {subtab === "history" && (
        <SealTimeline equipment={equipment} logistics={logistics} parts={parts} />
      )}
    </div>
  );
}