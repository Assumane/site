import { useState } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { getMonthlyTrend } from "@/lib/executiveUtils";

const FILTERS = ["Todos", "Norte", "Centro", "Sul"];

export default function CorridorBarCard({ reports }) {
  const [filter, setFilter] = useState("Todos");
  const data = getMonthlyTrend(reports, 6, filter === "Todos" ? null : filter);

  return (
    <div className="bg-white rounded-2xl shadow-lg p-5 h-full flex flex-col">
      <h3 className="text-sm font-bold text-slate-800 mb-3">Tendência por Corredor</h3>
      <div className="flex gap-1.5 mb-3">
        {FILTERS.map(f => (
          <button key={f} onClick={() => setFilter(f)}
            className={`px-3 py-1 rounded-full text-xs font-medium transition-all ${filter === f ? "bg-indigo-500 text-white" : "bg-slate-100 text-slate-500 hover:bg-slate-200"}`}>
            {f}
          </button>
        ))}
      </div>
      <ResponsiveContainer width="100%" height={180}>
        <BarChart data={data} margin={{ top: 5, right: 5, left: -25, bottom: 0 }}>
          <XAxis dataKey="mes" tick={{ fill: "#94a3b8", fontSize: 11 }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} axisLine={false} tickLine={false} />
          <Tooltip contentStyle={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 8, fontSize: 12 }} cursor={{ fill: "#f8fafc" }} />
          <Legend wrapperStyle={{ fontSize: 11 }} iconType="circle" />
          <Bar dataKey="entrada" fill="#3b82f6" radius={[4, 4, 0, 0]} name="Entrada" />
          <Bar dataKey="reparado" fill="#14b8a6" radius={[4, 4, 0, 0]} name="Reparado" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}