import { useOpsMetrics } from "@/hooks/useOpsMetrics";
import { Wifi, Globe, Activity, Shield, Server, Cloud } from "lucide-react";
import { cn } from "@/lib/utils";

export default function NetworkMonitor() {
  const m = useOpsMetrics();
  const latency = m.network.latency;
  const latencyStatus = latency < 50 ? "online" : latency < 150 ? "degraded" : "offline";
  const STATUS = { online: { color: "text-emerald-400", dot: "bg-emerald-500", label: "Optimal" }, degraded: { color: "text-amber-400", dot: "bg-amber-500", label: "Degradado" }, offline: { color: "text-red-400", dot: "bg-red-500", label: "Crítico" } };
  const st = STATUS[latencyStatus];
  const KPI = ({ icon: Icon, label, value, unit, color }) => (
    <div className="bg-slate-800/60 rounded-xl p-3 border border-slate-700/50 flex items-center gap-3">
      <div className={cn("w-9 h-9 rounded-lg flex items-center justify-center", color)}><Icon className="w-4 h-4 text-white" /></div>
      <div><p className="text-lg font-bold text-white">{value}<span className="text-xs text-slate-400 ml-1">{unit}</span></p><p className="text-xs text-slate-400">{label}</p></div>
    </div>
  );
  const checks = [
    { name: "Internet", icon: Globe, status: "online", detail: `${m.network.downloadMBps.toFixed(1)} Mbps ↓` },
    { name: "Firewall", icon: Shield, status: "online", detail: "Activo" },
    { name: "DNS", icon: Cloud, status: "online", detail: `${m.network.dnsMs}ms` },
    { name: "API Gateway", icon: Server, status: "online", detail: `${m.network.latency}ms` },
    { name: "Load Balancer", icon: Activity, status: "online", detail: "2/2 nós" },
    { name: "CDN", icon: Globe, status: "online", detail: "Cache: 94%" },
  ];
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <KPI icon={Wifi} label="Latência" value={latency} unit="ms" color={latencyStatus === "online" ? "bg-emerald-600" : latencyStatus === "degraded" ? "bg-amber-600" : "bg-red-600"} />
        <KPI icon={Activity} label="Pacotes/seg" value={m.network.packetsPerSec} color="bg-blue-600" />
        <KPI icon={Globe} label="Download" value={m.network.downloadMBps.toFixed(1)} unit="MB/s" color="bg-purple-600" />
        <KPI icon={Globe} label="Upload" value={m.network.uploadMBps.toFixed(1)} unit="MB/s" color="bg-indigo-600" />
      </div>
      <div className="bg-slate-800/40 rounded-xl border border-slate-700/50 p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2"><Wifi className="w-4 h-4 text-blue-400" /> Estado da Rede</h3>
          <span className={cn("flex items-center gap-1.5 text-xs font-medium", st.color)}><span className={cn("w-2 h-2 rounded-full animate-pulse", st.dot)} />{st.label}</span>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
          {checks.map(c => {
            const cs = STATUS[c.status];
            return (
              <div key={c.name} className="bg-slate-700/40 rounded-lg p-3 flex items-center gap-2">
                <c.icon className="w-4 h-4 text-slate-400" />
                <div className="flex-1"><p className="text-sm text-white">{c.name}</p><p className="text-xs text-slate-400">{c.detail}</p></div>
                <span className={cn("w-2 h-2 rounded-full", cs.dot)} />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}