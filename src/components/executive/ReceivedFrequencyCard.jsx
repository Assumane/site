import { BarChart, Bar, XAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";
import { getMonthlyTrend } from "@/lib/executiveUtils";

export default function ReceivedFrequencyCard({ reports }) {
  const data = getMonthlyTrend(reports, 12);
  const total = data.reduce((s, d) => s + d.entrada, 0);

  return (
    <div className="bg-white rounded-2xl shadow-lg p-5 h-full flex flex-col">
      <h3 className="text-sm font-bold text-slate-800 mb-1">Frequência de Entrada</h3>
      <p className="text-2xl font-bold text-slate-800 mb-3">{total}<span className="text-sm font-normal text-slate-400 ml-1">/ 12 meses</span></p>
      <ResponsiveContainer width="100%" height={150}>
        <BarChart data={data} margin={{ top: 5, right: 5, left: -30, bottom: 0 }}>
          <XAxis dataKey="mes" tick={{ fill: "#94a3b8", fontSize: 10 }} axisLine={false} tickLine={false} interval={1} />
          <Tooltip contentStyle={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 8, fontSize: 12 }} cursor={{ fill: "#f8fafc" }} />
          <Bar dataKey="entrada" radius={[3, 3, 0, 0]} barSize={16}>
            {data.map((d, i) => <Cell key={i} fill={i === data.length - 1 ? "#14b8a6" : "#cbd5e1"} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}