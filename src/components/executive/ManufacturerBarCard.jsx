import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";

export default function ManufacturerBarCard({ equipment }) {
  const colors = ["#6366f1", "#14b8a6"];
  const data = ["NUCTECH", "Jointech"].map((m, i) => ({
    name: m,
    total: equipment.filter(e => e.supplier === m).length,
    reparados: equipment.filter(e => e.supplier === m && e.status === "reparado").length,
    color: colors[i],
  }));

  return (
    <div className="bg-white rounded-2xl shadow-lg p-5 h-full flex flex-col">
      <h3 className="text-sm font-bold text-slate-800 mb-1">Por Fabricante</h3>
      <p className="text-3xl font-bold text-slate-800 mb-1">{equipment.length}</p>
      <p className="text-xs text-slate-500 mb-4">Total de equipamentos</p>
      <ResponsiveContainer width="100%" height={140}>
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 15, left: 10, bottom: 0 }}>
          <XAxis type="number" tick={{ fill: "#94a3b8", fontSize: 11 }} axisLine={false} tickLine={false} />
          <YAxis type="category" dataKey="name" tick={{ fill: "#64748b", fontSize: 12 }} axisLine={false} tickLine={false} width={65} />
          <Tooltip contentStyle={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 8, fontSize: 12 }} cursor={{ fill: "#f8fafc" }} />
          <Bar dataKey="total" radius={[0, 6, 6, 0]} barSize={18}>
            {data.map((d, i) => <Cell key={i} fill={d.color} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
      <div className="space-y-2 mt-3 pt-3 border-t border-slate-100">
        {data.map(d => (
          <div key={d.name} className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 text-slate-600">
              <span className="w-2.5 h-2.5 rounded-full" style={{ background: d.color }} />{d.name}
            </span>
            <span className="font-bold text-slate-700">{d.reparados}/{d.total} reparados</span>
          </div>
        ))}
      </div>
    </div>
  );
}