import { useMemo } from "react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Cell, ResponsiveContainer } from "recharts";

const DAMAGE_LABELS = {
  "cabo-rebentado": "Cabo Rebentado",
  "falta-posicionamento-geografico": "GPS",
  "problema-leds": "LEDs",
  "bateria-danificada": "Bateria",
  "ponta-fixa-movel-danificada": "Ponta Fixa/Móvel",
  "placa-simcard-danificada": "SIM Card",
  "selo-extraviado": "Extraviado",
  "outro": "Outro",
};

const COLORS = ["#6366f1","#3b82f6","#06b6d4","#10b981","#f59e0b","#f97316","#ef4444","#8b5cf6"];

export default function AvgRepairTimeChart({ equipment }) {
  const data = useMemo(() => {
    const map = {};
    equipment
      .filter(eq => eq.repair_date && eq.created_date && eq.damage_type)
      .forEach(eq => {
        const created = new Date(eq.created_date);
        const repaired = new Date(eq.repair_date);
        const days = Math.max(0, Math.round((repaired - created) / (1000 * 60 * 60 * 24)));
        if (!map[eq.damage_type]) map[eq.damage_type] = { total: 0, count: 0 };
        map[eq.damage_type].total += days;
        map[eq.damage_type].count++;
      });

    return Object.entries(map)
      .map(([type, { total, count }]) => ({
        label: DAMAGE_LABELS[type] || type,
        avg: parseFloat((total / count).toFixed(1)),
        count,
      }))
      .sort((a, b) => b.avg - a.avg);
  }, [equipment]);

  if (data.length === 0) {
    return (
      <div className="bg-white rounded-2xl shadow p-5 flex flex-col items-center justify-center min-h-[240px]">
        <p className="text-slate-400 text-sm">Sem dados suficientes</p>
        <p className="text-xs text-slate-300">Registe reparações com data para visualizar</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl shadow p-5">
      <h3 className="font-semibold text-slate-800 mb-1">Tempo Médio de Reparação</h3>
      <p className="text-xs text-slate-400 mb-4">Dias médios por tipo de avaria</p>
      <ResponsiveContainer width="100%" height={240}>
        <BarChart data={data} layout="vertical" barCategoryGap="25%">
          <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
          <XAxis type="number" tick={{ fontSize: 11, fill: "#94a3b8" }} unit=" dias" />
          <YAxis type="category" dataKey="label" width={110} tick={{ fontSize: 10, fill: "#64748b" }} />
          <Tooltip
            formatter={(v, _, props) => [`${v} dias (${props.payload.count} selos)`, "Média"]}
            contentStyle={{ fontSize: 12, borderRadius: 8 }}
          />
          <Bar dataKey="avg" radius={[0, 4, 4, 0]}>
            {data.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}