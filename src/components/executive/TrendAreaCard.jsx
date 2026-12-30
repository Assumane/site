import { AreaChart, Area, XAxis, Tooltip, ResponsiveContainer } from "recharts";
import { getMonthlyTrend } from "@/lib/executiveUtils";

function CircleStat({ value, max, label, color }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  const circ = 94.25;
  return (
    <div className="text-center">
      <div className="relative w-14 h-14 mx-auto">
        <svg viewBox="0 0 36 36" className="w-14 h-14 -rotate-90">
          <circle cx="18" cy="18" r="15" fill="none" stroke="#f1f5f9" strokeWidth="3" />
          <circle cx="18" cy="18" r="15" fill="none" stroke={color} strokeWidth="3"
            strokeDasharray={`${(pct / 100) * circ} ${circ}`} strokeLinecap="round" />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center text-sm font-bold text-slate-800">{value}</span>
      </div>
      <p className="text-xs text-slate-500 mt-1">{label}</p>
    </div>
  );
}

export default function TrendAreaCard({ reports, metrics }) {
  const data = getMonthlyTrend(reports, 6);
  return (
    <div className="bg-white rounded-2xl shadow-lg p-5 h-full flex flex-col">
      <h3 className="text-sm font-bold text-slate-800 mb-3">Tendência Entrada vs Reparação</h3>
      <ResponsiveContainer width="100%" height={140}>
        <AreaChart data={data} margin={{ top: 5, right: 5, left: -25, bottom: 0 }}>
          <defs>
            <linearGradient id="execEntr" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
              <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="execRep" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#14b8a6" stopOpacity={0.3} />
              <stop offset="95%" stopColor="#14b8a6" stopOpacity={0} />
            </linearGradient>
          </defs>
          <XAxis dataKey="mes" tick={{ fill: "#94a3b8", fontSize: 11 }} axisLine={false} tickLine={false} />
          <Tooltip contentStyle={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 8, fontSize: 12 }} />
          <Area type="monotone" dataKey="entrada" stroke="#3b82f6" fill="url(#execEntr)" strokeWidth={2} dot={false} />
          <Area type="monotone" dataKey="reparado" stroke="#14b8a6" fill="url(#execRep)" strokeWidth={2} dot={false} />
        </AreaChart>
      </ResponsiveContainer>
      <div className="grid grid-cols-3 gap-2 mt-4 pt-4 border-t border-slate-100">
        <CircleStat value={metrics.mttr} max={14} label="MTTR (d)" color="#6366f1" />
        <CircleStat value={metrics.repairRate} max={100} label="Taxa (%)" color="#14b8a6" />
        <CircleStat value={metrics.backlog} max={Math.max(metrics.backlog, 50)} label="Backlog" color="#f59e0b" />
      </div>
    </div>
  );
}