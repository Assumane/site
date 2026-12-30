import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Loader2, BarChart2, Package, Wrench, History, TrendingUp, CheckCircle2, Clock, AlertTriangle } from "lucide-react";
import { useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import RepairsByMonthChart from "@/components/analytics/RepairsByMonthChart";
import AvgRepairTimeChart from "@/components/analytics/AvgRepairTimeChart";
import ConsumableStockChart from "@/components/analytics/ConsumableStockChart";
import SealTimeline from "@/components/analytics/SealTimeline";

const TABS = [
  { key: "charts", label: "Gráficos", icon: BarChart2 },
  { key: "history", label: "Histórico de Selos", icon: History },
];

function KpiCard({ label, value, sub, icon: Icon, color }) {
  const colors = {
    blue: "bg-blue-500/20 text-blue-300 border-blue-400/20",
    green: "bg-emerald-500/20 text-emerald-300 border-emerald-400/20",
    amber: "bg-amber-500/20 text-amber-300 border-amber-400/20",
    red: "bg-red-500/20 text-red-300 border-red-400/20",
  };
  return (
    <div className={cn("rounded-2xl border backdrop-blur-sm p-5 flex items-center gap-4", colors[color] || colors.blue)}>
      <div className="w-11 h-11 rounded-xl bg-white/10 flex items-center justify-center flex-shrink-0">
        <Icon className="w-5 h-5" />
      </div>
      <div>
        <p className="text-2xl font-bold">{value}</p>
        <p className="text-xs font-medium opacity-80">{label}</p>
        {sub && <p className="text-xs opacity-60 mt-0.5">{sub}</p>}
      </div>
    </div>
  );
}

export default function AnalyticsDashboard() {
  const [tab, setTab] = useState("charts");

  const { data: equipment = [], isLoading: l1 } = useQuery({
    queryKey: ["equipment"],
    queryFn: () => base44.entities.Equipment.list(),
  });

  const { data: parts = [], isLoading: l2 } = useQuery({
    queryKey: ["parts"],
    queryFn: () => base44.entities.Part.list(),
  });

  const { data: logistics = [], isLoading: l3 } = useQuery({
    queryKey: ["logistics"],
    queryFn: () => base44.entities.Logistics.list("-delivery_date"),
  });

  const isLoading = l1 || l2 || l3;

  const kpis = useMemo(() => {
    const reparados = equipment.filter(e => e.status === "reparado").length;
    const emManutencao = equipment.filter(e => e.status === "sob-manutencao").length;
    const backlog = equipment.filter(e => e.status === "backlog").length;
    const baixoStock = parts.filter(p => (p.current_stock || 0) <= (p.min_stock || 0) && (p.min_stock || 0) > 0).length;
    return { reparados, emManutencao, backlog, baixoStock };
  }, [equipment, parts]);

  const consumibleParts = parts.filter(p => p.material_type === "consumivel");

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-blue-400" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-transparent">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">

        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold text-white drop-shadow">Dashboard Analítico</h1>
          <p className="text-slate-300 text-sm mt-1">Análise de desempenho de manutenção e histórico de selos</p>
        </div>

        {/* KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <KpiCard label="Selos Reparados" value={kpis.reparados} sub="prontos para envio" icon={CheckCircle2} color="green" />
          <KpiCard label="Em Manutenção" value={kpis.emManutencao} sub="a aguardar reparação" icon={Wrench} color="amber" />
          <KpiCard label="Backlog" value={kpis.backlog} sub="pendente de análise" icon={Clock} color="blue" />
          <KpiCard label="Stock Crítico" value={kpis.baixoStock} sub="consumíveis abaixo do mín." icon={AlertTriangle} color={kpis.baixoStock > 0 ? "red" : "green"} />
        </div>

        {/* Tab switcher */}
        <div className="flex gap-1 bg-white/10 rounded-xl p-1 border border-white/10 w-fit">
          {TABS.map(t => (
            <button key={t.key} onClick={() => setTab(t.key)}
              className={cn(
                "flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-medium transition-all",
                tab === t.key ? "bg-white text-slate-900 shadow-sm" : "text-slate-300 hover:text-white"
              )}>
              <t.icon className="w-4 h-4" />{t.label}
            </button>
          ))}
        </div>

        {/* Charts Tab */}
        {tab === "charts" && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <RepairsByMonthChart equipment={equipment} />
              <AvgRepairTimeChart equipment={equipment} />
            </div>
            <ConsumableStockChart parts={consumibleParts} />
          </div>
        )}

        {/* History Tab */}
        {tab === "history" && (
          <SealTimeline equipment={equipment} logistics={logistics} parts={parts} />
        )}

      </div>
    </div>
  );
}