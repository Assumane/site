import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { getMonthlyTrend } from "@/lib/executiveUtils";

export default function MainTrendCard({ reports }) {
  const data = getMonthlyTrend(reports, 6);
  const totals = data.reduce((a, d) => ({
    entrada: a.entrada + d.entrada, reparado: a.reparado + d.reparado, saida: a.saida + d.saida,
  }), { entrada: 0, reparado: 0, saida: 0 });

  return (
    <div className="bg-white rounded-2xl shadow-lg p-5 h-full flex flex-col">
      <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
        <h3 className="text-sm font-bold text-slate-800">Evolução Operacional (6 meses)</h3>
        <div className="flex gap-4">
          <div className="text-right">
            <p className="text-lg font-bold text-blue-500">{totals.entrada}</p>
            <p className="text-xs text-slate-400">Entrada</p>
          </div>
          <div className="text-right">
            <p className="text-lg font-bold text-teal-500">{totals.reparado}</p>
            <p className="text-xs text-slate-400">Reparado</p>
          </div>
          <div className="text-right">
            <p className="text-lg font-bold text-indigo-500">{totals.saida}</p>
            <p className="text-xs text-slate-400">Saída</p>
          </div>
        </div>
      </div>
      <ResponsiveContainer width="100%" height={220}>
        <AreaChart data={data} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
          <defs>
            <linearGradient id="mtEntr" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#3b82f6" stopOpacity={0.4} /><stop offset="95%" stopColor="#3b82f6" stopOpacity={0} /></linearGradient>
            <linearGradient id="mtRep" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#14b8a6" stopOpacity={0.4} /><stop offset="95%" stopColor="#14b8a6" stopOpacity={0} /></linearGradient>
            <linearGradient id="mtSai" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#6366f1" stopOpacity={0.4} /><stop offset="95%" stopColor="#6366f1" stopOpacity={0} /></linearGradient>
          </defs>
          <XAxis dataKey="mes" tick={{ fill: "#94a3b8", fontSize: 11 }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} axisLine={false} tickLine={false} />
          <Tooltip contentStyle={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 8, fontSize: 12 }} />
          <Legend formatter={v => ({ entrada: "Entrada", reparado: "Reparado", saida: "Saída" }[v] || v)} wrapperStyle={{ fontSize: 12 }} iconType="circle" />
          <Area type="monotone" dataKey="entrada" stroke="#3b82f6" fill="url(#mtEntr)" strokeWidth={2} dot={false} />
          <Area type="monotone" dataKey="reparado" stroke="#14b8a6" fill="url(#mtRep)" strokeWidth={2} dot={false} />
          <Area type="monotone" dataKey="saida" stroke="#6366f1" fill="url(#mtSai)" strokeWidth={2} dot={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}