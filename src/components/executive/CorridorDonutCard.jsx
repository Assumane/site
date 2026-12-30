import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";

const COLORS = ["#3b82f6", "#14b8a6", "#6366f1"];
const CORRIDORS = ["Norte", "Centro", "Sul"];

export default function CorridorDonutCard({ equipment }) {
  const data = CORRIDORS.map((c, i) => ({
    name: c,
    value: equipment.filter(e => e.corridor === c).length,
    color: COLORS[i],
  }));
  const total = data.reduce((s, d) => s + d.value, 0);

  return (
    <div className="bg-white rounded-2xl shadow-lg p-5 h-full flex flex-col">
      <h3 className="text-sm font-bold text-slate-800 mb-3">Distribuição por Corredor</h3>
      <div className="flex items-center gap-4 flex-1">
        <div className="relative">
          <ResponsiveContainer width={130} height={130}>
            <PieChart>
              <Pie data={data} dataKey="value" innerRadius={38} outerRadius={58} paddingAngle={3}>
                {data.map((d, i) => <Cell key={i} fill={d.color} />)}
              </Pie>
              <Tooltip contentStyle={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 8, fontSize: 12 }} />
            </PieChart>
          </ResponsiveContainer>
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
            <span className="text-xl font-bold text-slate-800">{total}</span>
            <span className="text-[10px] text-slate-400">Total</span>
          </div>
        </div>
        <div className="flex-1 space-y-2.5">
          {data.map(d => (
            <div key={d.name} className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full" style={{ background: d.color }} />
                <span className="font-medium text-slate-600">{d.name}</span>
              </span>
              <span className="font-bold text-slate-800">{d.value}</span>
            </div>
          ))}
          {total === 0 && <p className="text-xs text-slate-400">Sem dados</p>}
        </div>
      </div>
    </div>
  );
}