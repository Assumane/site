import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { useMemo, useState, useEffect } from "react";
import { Loader2, ShieldAlert, Crown } from "lucide-react";
import { startOfMonth, endOfMonth } from "date-fns";
import KpiSummaryCard from "@/components/executive/KpiSummaryCard";
import TrendAreaCard from "@/components/executive/TrendAreaCard";
import CorridorBarCard from "@/components/executive/CorridorBarCard";
import ManufacturerBarCard from "@/components/executive/ManufacturerBarCard";
import MainTrendCard from "@/components/executive/MainTrendCard";
import TechnicianListCard from "@/components/executive/TechnicianListCard";
import CorridorDonutCard from "@/components/executive/CorridorDonutCard";
import StatusBreakdownCard from "@/components/executive/StatusBreakdownCard";
import BacklogScatterCard from "@/components/executive/BacklogScatterCard";
import ReceivedFrequencyCard from "@/components/executive/ReceivedFrequencyCard";

export default function ExecutiveDashboard() {
  const [user, setUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);

  useEffect(() => {
    base44.auth.me().then(u => { setUser(u); setAuthChecked(true); }).catch(() => setAuthChecked(true));
  }, []);

  const { data: equipment = [], isLoading: el } = useQuery({
    queryKey: ["equipment_exec"],
    queryFn: () => base44.entities.Equipment.list(),
    refetchInterval: 60000,
  });
  const { data: reports = [], isLoading: rl } = useQuery({
    queryKey: ["reports_exec"],
    queryFn: () => base44.entities.DailyReport.list("-date"),
    refetchInterval: 60000,
  });
  const { data: technicians = [], isLoading: tl } = useQuery({
    queryKey: ["technicians_exec"],
    queryFn: () => base44.entities.Technician.list(),
    refetchInterval: 60000,
  });

  const metrics = useMemo(() => {
    const recebidos = equipment.length;
    const reparados = equipment.filter(e => e.status === "reparado").length;
    const danificados = equipment.filter(e => e.status === "danificados-totalidade").length;
    const backlogEquip = equipment.filter(e => e.status === "backlog").length;
    const backlogReports = ["Norte", "Centro", "Sul"].reduce((s, c) => {
      const cr = reports.filter(r => r.location === c).sort((a, b) => new Date(b.date) - new Date(a.date))[0];
      return s + (cr ? (cr.backlog_granel || 0) + (cr.backlog_contentor || 0) + (cr.backlog_combustivel || 0) : 0);
    }, 0);
    const backlog = Math.max(backlogEquip, backlogReports);

    const repairedRecent = equipment.filter(eq => eq.repair_date && eq.created_date);
    const mttrValues = repairedRecent.map(eq => Math.max(0, Math.round((new Date(eq.repair_date) - new Date(eq.created_date)) / 86400000))).filter(d => d <= 365);
    const mttr = mttrValues.length > 0 ? Math.round(mttrValues.reduce((a, b) => a + b, 0) / mttrValues.length) : 0;

    const now = new Date();
    const ms = startOfMonth(now), me = endOfMonth(now);
    const thisMonth = reports.filter(r => { const d = new Date(r.date); return d >= ms && d <= me; });
    const entradaMes = thisMonth.reduce((s, r) => s + (r.entrada_granel || 0) + (r.entrada_contentor || 0) + (r.entrada_combustivel || 0), 0);
    const reparadoMes = thisMonth.reduce((s, r) => s + (r.reparado_granel || 0) + (r.reparado_contentor || 0) + (r.reparado_combustivel || 0), 0);
    const repairRate = entradaMes > 0 ? Math.round((reparadoMes / entradaMes) * 100) : 0;

    return { recebidos, reparados, danificados, backlog, mttr, repairRate, entradaMes, reparadoMes };
  }, [equipment, reports]);

  if (!authChecked || el || rl || tl) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#0e1c2e] to-[#1e3a5f]">
        <Loader2 className="w-8 h-8 animate-spin text-teal-400" />
      </div>
    );
  }

  if (!user || (user.role !== "admin" && user.role !== "gestor")) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#0e1c2e] to-[#1e3a5f] px-4">
        <div className="bg-white rounded-2xl shadow-xl p-8 text-center max-w-md">
          <div className="w-14 h-14 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <ShieldAlert className="w-7 h-7 text-red-500" />
          </div>
          <h2 className="text-xl font-bold text-slate-800 mb-2">Acesso Restrito</h2>
          <p className="text-sm text-slate-500">
            O Dashboard Executivo está disponível apenas para <strong>Gestores</strong> e membros do <strong>Conselho de Administração</strong>.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0e1c2e] to-[#1e3a5f]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-teal-400 to-indigo-500 rounded-xl flex items-center justify-center">
              <Crown className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white">Dashboard Executivo</h1>
              <p className="text-xs text-slate-400">Indicadores estratégicos em tempo real</p>
            </div>
          </div>
          <div className="flex items-center gap-2 px-3 py-1.5 bg-emerald-500/10 border border-emerald-400/20 rounded-full">
            <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-xs font-medium text-emerald-300">Live</span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <KpiSummaryCard metrics={metrics} reports={reports} />
          <TrendAreaCard reports={reports} metrics={metrics} />
          <CorridorBarCard reports={reports} />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-5">
          <ManufacturerBarCard equipment={equipment} />
          <div className="lg:col-span-2"><MainTrendCard reports={reports} /></div>
          <TechnicianListCard technicians={technicians} />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-5">
          <CorridorDonutCard equipment={equipment} />
          <StatusBreakdownCard equipment={equipment} />
          <BacklogScatterCard equipment={equipment} />
          <ReceivedFrequencyCard reports={reports} />
        </div>
      </div>
    </div>
  );
}