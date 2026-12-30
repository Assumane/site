import { useOpsMetrics } from "@/hooks/useOpsMetrics";
import { Cpu, MemoryStick, HardDrive, Server, Activity } from "lucide-react";
import { cn } from "@/lib/utils";
import { AreaChart, Area, ResponsiveContainer, XAxis, Tooltip } from "recharts";

const Gauge = ({ value, label, icon: Icon, color, unit = "%" }) => {
  const radius = 40, circ = 2 * Math.PI * radius, offset = circ - (value / 100) * circ;
  return (
    <div className="bg-slate-800/60 rounded-xl border border-slate-700/50 p-4 flex flex-col items-center">
      <div className="relative w-28 h-28">
        <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
          <circle cx="50" cy="50" r={radius} fill="none" stroke="rgb(51,65,85)" strokeWidth="6" />
          <circle cx="50" cy="50" r={radius} fill="none" stroke={color} strokeWidth="6" strokeDasharray={circ} strokeDashoffset={offset} strokeLinecap="round" className="transition-all duration-700" />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <Icon className="w-4 h-4 text-slate-400 mb-1" />
          <span className="text-2xl font-bold text-white">{Math.round(value)}<span className="text-sm text-slate-400">{unit}</span></span>
        </div>
      </div>
      <p className="text-xs text-slate-400 mt-2">{label}</p>
    </div>
  );
};

export default function ResourceMonitor() {
  const m = useOpsMetrics();
  const chartData = m.history.map((h, i) => ({ i, cpu: h.server.cpu, ram: h.server.ram }));
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Gauge value={m.server.cpu} label="CPU" icon={Cpu} color="rgb(59,130,246)" />
        <Gauge value={m.server.ram} label="Memória RAM" icon={MemoryStick} color="rgb(168,85,247)" />
        <Gauge value={m.server.disk} label="Disco" icon={HardDrive} color="rgb(245,158,11)" />
        <div className="bg-slate-800/60 rounded-xl border border-slate-700/50 p-4 flex flex-col justify-center">
          <div className="flex items-center gap-2 mb-2"><Server className="w-4 h-4 text-emerald-400" /><span className="text-sm text-slate-300">Servidor</span></div>
          <div className="space-y-1 text-xs text-slate-400">
            <div>Uptime: <span className="text-white font-medium">{m.server.uptime}</span></div>
            <div>Cores: <span className="text-white font-medium">{m.server.cores}</span></div>
            <div>Processos: <span className="text-white font-medium">{m.server.processes}</span></div>
          </div>
        </div>
      </div>
      <div className="bg-slate-800/40 rounded-xl border border-slate-700/50 p-4">
        <h3 className="text-sm font-semibold text-white flex items-center gap-2 mb-3"><Activity className="w-4 h-4 text-blue-400" /> CPU & Memória (30s)</h3>
        <ResponsiveContainer width="100%" height={160}>
          <AreaChart data={chartData}>
            <defs>
              <linearGradient id="cpuG" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="rgb(59,130,246)" stopOpacity={0.4} /><stop offset="100%" stopColor="rgb(59,130,246)" stopOpacity={0} /></linearGradient>
              <linearGradient id="ramG" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="rgb(168,85,247)" stopOpacity={0.4} /><stop offset="100%" stopColor="rgb(168,85,247)" stopOpacity={0} /></linearGradient>
            </defs>
            <XAxis dataKey="i" hide />
            <Tooltip contentStyle={{ background: "rgb(30,41,59)", border: "1px solid rgb(51,65,85)", borderRadius: 8, fontSize: 12 }} labelStyle={{ color: "#94a3b8" }} />
            <Area type="monotone" dataKey="cpu" stroke="rgb(59,130,246)" strokeWidth={2} fill="url(#cpuG)" name="CPU %" />
            <Area type="monotone" dataKey="ram" stroke="rgb(168,85,247)" strokeWidth={2} fill="url(#ramG)" name="RAM %" />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}