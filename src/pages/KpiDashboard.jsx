import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { useMemo } from "react";
import { subDays, subMonths, startOfMonth, endOfMonth } from "date-fns";
import { Loader2, RefreshCw, Activity, Wrench, Clock, AlertTriangle, CheckCircle2, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useQueryClient } from "@tanstack/react-query";
import RepairRateChart from "@/components/kpidashboard/RepairRateChart";
import MTTRChart from "@/components/kpidashboard/MTTRChart";
import BacklogByCorridorChart from "@/components/kpidashboard/BacklogByCorridorChart";
import KpiGauge from "@/components/kpidashboard/KpiGauge";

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

export default function KpiDashboard() {
  const queryClient = useQueryClient();

  const { data: reports = [], isLoading: l1 } = useQuery({
    queryKey: ["dailyReports"],
    queryFn: () => base44.entities.DailyReport.list("-date"),
    refetchInterval: 60000,
  });
  const { data: equipment = [], isLoading: l2 } = useQuery({
    queryKey: ["equipment"],
    queryFn: () => base44.entities.Equipment.list(),
    refetchInterval: 60000,
  });

  const isLoading = l1 || l2;

  const kpis = useMemo(() => {
    const now = new Date();
    const last30 = subDays(now, 30);
    const thisMonthStart = startOfMonth(now);
    const thisMonthEnd = endOfMonth(now);
    const lastMonthStart = startOfMonth(subMonths(now, 1));
    const lastMonthEnd = endOfMonth(subMonths(now, 1));

    // Reports filtering
    const thisMonth = reports.filter(r => {
      const d = new Date(r.date);
      return d >= thisMonthStart && d <= thisMonthEnd;
    });
    const lastMonth = reports.filter(r => {
      const d = new Date(r.date);
      return d >= lastMonthStart && d <= lastMonthEnd;
    });

    const sum = (arr, fields) => arr.reduce((s, r) => s + fields.reduce((f, k) => f + (r[k] || 0), 0), 0);

    const entradaMes = sum(thisMonth, ["entrada_granel", "entrada_contentor", "entrada_combustivel"]);
    const reparadoMes = sum(thisMonth, ["reparado_granel", "reparado_contentor", "reparado_combustivel"]);
    const entradaMesAnterior = sum(lastMonth, ["entrada_granel", "entrada_contentor", "entrada_combustivel"]);
    const reparadoMesAnterior = sum(lastMonth, ["reparado_granel", "reparado_contentor", "reparado_combustivel"]);

    const taxaAtual = entradaMes > 0 ? Math.round((reparadoMes / entradaMes) * 100) : 0;
    const taxaAnterior = entradaMesAnterior > 0 ? Math.round((reparadoMesAnterior / entradaMesAnterior) * 100) : 0;
    const trendTaxa = taxaAnterior > 0 ? Math.round(taxaAtual - taxaAnterior) : 0;

    // MTTR: equipment repaired in last 30 days
    const repairedRecent = equipment.filter(eq => {
      if (!eq.repair_date) return false;
      return new Date(eq.repair_date) >= last30;
    });
    const mttrValues = repairedRecent.map(eq => {
      const created = new Date(eq.created_date);
      const repaired = new Date(eq.repair_date);
      return Math.max(0, Math.round((repaired - created) / (1000 * 60 * 60 * 24)));
    }).filter(d => d <= 365);
    const mttr = mttrValues.length > 0
      ? Math.round(mttrValues.reduce((a, b) => a + b, 0) / mttrValues.length)
      : 0;

    // Backlog totals
    const latestPerCorridor = ["Norte", "Centro", "Sul"].map(c => {
      const cr = reports.filter(r => r.location === c).sort((a, b) => new Date(b.date) - new Date(a.date))[0];
      return cr ? (cr.backlog_granel || 0) + (cr.backlog_contentor || 0) + (cr.backlog_combustivel || 0) : 0;
    });
    const backlogTotal = latestPerCorridor.reduce((a, b) => a + b, 0);

    // Equipment counts
    const emManutencao = equipment.filter(e => e.status === "sob-manutencao").length;
    const reparados = equipment.filter(e => e.status === "reparado").length;
    const danificados = equipment.filter(e => e.status === "danificados-totalidade").length;
    const total = equipment.length;

    return {
      taxaAtual, trendTaxa, reparadoMes, entradaMes,
      mttr, emManutencao, reparados, danificados, backlogTotal, total,
    };
  }, [reports, equipment]);

  const handleRefresh = () => {
    queryClient.invalidateQueries({ queryKey: ["dailyReports"] });
    queryClient.invalidateQueries({ queryKey: ["equipment"] });
  };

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
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-white drop-shadow flex items-center gap-2">
              <Activity className="w-6 h-6 text-blue-400" />
              Dashboard de KPIs
            </h1>
            <p className="text-slate-400 text-sm mt-1">Indicadores operacionais em tempo real · actualização automática a cada minuto</p>
          </div>
          <Button variant="outline" size="sm" onClick={handleRefresh}
            className="border-white/20 text-slate-300 hover:text-white hover:bg-white/10">
            <RefreshCw className="w-4 h-4 mr-1" />Actualizar
          </Button>
        </div>

        {/* KPI Gauges Row */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <StatBadge label="Taxa Reparação (mês)" value={`${kpis.taxaAtual}%`} color={kpis.taxaAtual >= 70 ? "green" : kpis.taxaAtual >= 40 ? "amber" : "red"} />
          <StatBadge label="Reparados este mês" value={kpis.reparadoMes} color="green" />
          <StatBadge label="Entrada este mês" value={kpis.entradaMes} color="blue" />
          <StatBadge label="MTTR (dias)" value={`${kpis.mttr}d`} color={kpis.mttr <= 3 ? "green" : kpis.mttr <= 7 ? "amber" : "red"} />
          <StatBadge label="Backlog Total" value={kpis.backlogTotal} color={kpis.backlogTotal === 0 ? "green" : kpis.backlogTotal <= 20 ? "amber" : "red"} />
          <StatBadge label="Em Manutenção" value={kpis.emManutencao} color="purple" />
        </div>

        {/* Gauge bars */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <KpiGauge label="Taxa de Reparação" value={kpis.taxaAtual} unit="%" max={100}
            color={kpis.taxaAtual >= 70 ? "green" : kpis.taxaAtual >= 40 ? "amber" : "red"}
            sub="mês actual" trend={kpis.trendTaxa} />
          <KpiGauge label="MTTR" value={kpis.mttr} unit="d" max={14}
            color={kpis.mttr <= 3 ? "green" : kpis.mttr <= 7 ? "amber" : "red"}
            sub="últimos 30 dias" />
          <KpiGauge label="Selos Reparados" value={kpis.reparados} unit="" max={kpis.total || 1}
            color="green" sub="prontos para envio" />
          <KpiGauge label="Danificados Total" value={kpis.danificados} unit="" max={kpis.total || 1}
            color={kpis.danificados === 0 ? "green" : "red"} sub="danificação irreparável" />
        </div>

        {/* Charts Row 1 */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <RepairRateChart reports={reports} />
          <MTTRChart equipment={equipment} />
        </div>

        {/* Charts Row 2 */}
        <BacklogByCorridorChart reports={reports} />

      </div>
    </div>
  );
}