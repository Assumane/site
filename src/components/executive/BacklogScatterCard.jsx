import { ScatterChart, Scatter, XAxis, YAxis, Tooltip, ResponsiveContainer, ZAxis, CartesianGrid } from "recharts";

const STATUS_Y = {
  "reparado": 1,
  "entrada": 4,
  "sob-manutencao": 7,
  "backlog": 10,
  "danificados-totalidade": 12,
};

export default function BacklogScatterCard({ equipment }) {
  const data = equipment.filter(e => e.created_date).map((e, i) => ({
    x: i + 1,
    y: STATUS_Y[e.status] ?? 5,
    name: e.name || e.equipment_number,
    status: e.status,
  }));

  return (
    <div className="bg-white rounded-2xl shadow-lg p-5 h-full flex flex-col">
      <h3 className="text-sm font-bold text-slate-800 mb-1">Distribuição de Estados</h3>
      <p className="text-xs text-slate-400 mb-3">{equipment.length} selos mapeados por estado</p>
      <ResponsiveContainer width="100%" height={170}>
        <ScatterChart margin={{ top: 5, right: 10, left: -25, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
          <XAxis type="number" dataKey="x" tick={{ fill: "#94a3b8", fontSize: 10 }} axisLine={false} tickLine={false} />
          <YAxis type="number" dataKey="y" tick={{ fill: "#94a3b8", fontSize: 10 }} axisLine={false} tickLine={false} domain={[0, 13]} />
          <ZAxis range={[60, 60]} />
          <Tooltip contentStyle={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 8, fontSize: 12 }} cursor={{ stroke: "#e2e8f0" }} />
          <Scatter data={data} fill="#6366f1" fillOpacity={0.5} />
        </ScatterChart>
      </ResponsiveContainer>
    </div>
  );
}