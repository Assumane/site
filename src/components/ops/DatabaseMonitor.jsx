import { useOpsMetrics } from "@/hooks/useOpsMetrics";
import { Database, Zap, Lock, HardDrive, Activity, Server } from "lucide-react";
import { cn } from "@/lib/utils";
import { AreaChart, Area, ResponsiveContainer, XAxis, Tooltip } from "recharts";

export default function DatabaseMonitor() {
  const m = useOpsMetrics();
  const chartData = m.history.map((h, i) => ({ i, qps: h.database.queriesPerSec, tps: h.database.transactionsPerSec }));
  const KPI = ({ icon: Icon, label, value, unit, color }) => (
    <div className="bg-slate-800/60 rounded-xl p-3 border border-slate-700/50 flex items-center gap-3">
      <div className={cn("w-9 h-9 rounded-lg flex items-center justify-center", color)}><Icon className="w-4 h-4 text-white" /></div>
      <div><p className="text-lg font-bold text-white">{value}<span className="text-xs text-slate-400 ml-1">{unit}</span></p><p className="text-xs text-slate-400">{label}</p></div>
    </div>
  );
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <KPI icon={Zap} label="Consultas/seg" value={m.database.queriesPerSec} color="bg-blue-600" />
        <KPI icon={Activity} label="Transações/seg" value={m.database.transactionsPerSec} color="bg-emerald-600" />
        <KPI icon={Server} label="Conexões" value={m.database.connections} color="bg-purple-600" />
        <KPI icon={Lock} label="Consultas Lentas" value={m.database.slowQueries} color={m.database.slowQueries > 5 ? "bg-red-600" : "bg-amber-600"} />
      </div>
      <div className="bg-slate-800/40 rounded-xl border border-slate-700/50 p-4">
        <h3 className="text-sm font-semibold text-white flex items-center gap-2 mb-3"><Activity className="w-4 h-4 text-blue-400" /> Consultas & Transações (30s)</h3>
        <ResponsiveContainer width="100%" height={160}>
          <AreaChart data={chartData}>
            <defs><linearGradient id="qpsG" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="rgb(59,130,246)" stopOpacity={0.4} /><stop offset="100%" stopColor="rgb(59,130,246)" stopOpacity={0} /></linearGradient></defs>
            <XAxis dataKey="i" hide />
            <Tooltip contentStyle={{ background: "rgb(30,41,59)", border: "1px solid rgb(51,65,85)", borderRadius: 8, fontSize: 12 }} />
            <Area type="monotone" dataKey="qps" stroke="rgb(59,130,246)" strokeWidth={2} fill="url(#qpsG)" name="Consultas/s" />
            <Area type="monotone" dataKey="tps" stroke="rgb(16,185,129)" strokeWidth={2} fill="none" name="Transacções/s" />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        <KPI icon={HardDrive} label="Espaço Usado" value={m.database.spaceGB} unit="GB" color="bg-amber-600" />
        <KPI icon={Database} label="Cache Hit" value={Math.round(m.database.cache)} unit="%" color="bg-teal-600" />
        <KPI icon={Lock} label="Tabelas Bloqueadas" value={m.database.locks} color={m.database.locks > 0 ? "bg-red-600" : "bg-emerald-600"} />
        <KPI icon={Database} label="Índices" value={m.database.indexSize} unit="GB" color="bg-indigo-600" />
        <KPI icon={Server} label="Tabela + Ativa" value={m.database.topTable} color="bg-cyan-600" />
        <KPI icon={Activity} label="Backups Hoje" value={3} color="bg-emerald-600" />
      </div>
    </div>
  );
}