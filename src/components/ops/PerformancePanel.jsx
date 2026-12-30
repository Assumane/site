import { useOpsMetrics } from "@/hooks/useOpsMetrics";
import { Gauge as GaugeIcon, Clock, Zap, Activity, Wifi } from "lucide-react";
import { cn } from "@/lib/utils";
import { AreaChart, Area, ResponsiveContainer, XAxis, Tooltip } from "recharts";

export default function PerformancePanel() {
  const m = useOpsMetrics();
  const chartData = m.history.map((h, i) => ({ i, page: h.performance.avgPageLoad, api: h.performance.avgApi, sync: h.performance.avgSync }));
  const KPI = ({ icon: Icon, label, value, unit, color }) => (
    <div className="bg-slate-800/60 rounded-xl p-3 border border-slate-700/50 flex items-center gap-3">
      <div className={cn("w-9 h-9 rounded-lg flex items-center justify-center", color)}><Icon className="w-4 h-4 text-white" /></div>
      <div><p className="text-lg font-bold text-white">{value}<span className="text-xs text-slate-400 ml-1">{unit}</span></p><p className="text-xs text-slate-400">{label}</p></div>
    </div>
  );
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <KPI icon={GaugeIcon} label="Páginas" value={m.performance.avgPageLoad} unit="ms" color="bg-blue-600" />
        <KPI icon={Zap} label="Consultas BD" value={m.performance.avgQuery} unit="ms" color="bg-emerald-600" />
        <KPI icon={Clock} label="Login" value={m.performance.avgLogin} unit="ms" color="bg-purple-600" />
        <KPI icon={Activity} label="API" value={m.performance.avgApi} unit="ms" color="bg-amber-600" />
        <KPI icon={Wifi} label="Sincronização" value={m.performance.avgSync} unit="ms" color="bg-teal-600" />
      </div>
      <div className="bg-slate-800/40 rounded-xl border border-slate-700/50 p-4">
        <h3 className="text-sm font-semibold text-white mb-3">Tempos de Resposta (30s)</h3>
        <ResponsiveContainer width="100%" height={200}>
          <AreaChart data={chartData}>
            <defs>
              <linearGradient id="pG" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="rgb(59,130,246)" stopOpacity={0.4} /><stop offset="100%" stopColor="rgb(59,130,246)" stopOpacity={0} /></linearGradient>
              <linearGradient id="aG" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="rgb(245,158,11)" stopOpacity={0.4} /><stop offset="100%" stopColor="rgb(245,158,11)" stopOpacity={0} /></linearGradient>
            </defs>
            <XAxis dataKey="i" hide />
            <Tooltip contentStyle={{ background: "rgb(30,41,59)", border: "1px solid rgb(51,65,85)", borderRadius: 8, fontSize: 12 }} />
            <Area type="monotone" dataKey="page" stroke="rgb(59,130,246)" strokeWidth={2} fill="url(#pG)" name="Páginas (ms)" />
            <Area type="monotone" dataKey="api" stroke="rgb(245,158,11)" strokeWidth={2} fill="url(#aG)" name="API (ms)" />
            <Area type="monotone" dataKey="sync" stroke="rgb(16,185,129)" strokeWidth={2} fill="none" name="Sync (ms)" />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}