import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from
"recharts";
import { subMonths, format, startOfMonth, endOfMonth } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Package } from "lucide-react";

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-slate-900 border border-white/10 rounded-xl p-3 text-xs shadow-xl">
      <p className="text-white font-semibold mb-2">{label}</p>
      {payload.map((p) =>
      <div key={p.dataKey} className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full" style={{ background: p.color }} />
          <span className="text-slate-300">{p.name}:</span>
          <span className="text-white font-medium">{p.value}</span>
        </div>
      )}
    </div>);

};

export default function MaterialConsumptionChart({ parts, movements }) {
  const data = useMemo(() => {
    return [...Array(6)].map((_, i) => {
      const monthDate = subMonths(new Date(), 5 - i);
      const start = startOfMonth(monthDate);
      const end = endOfMonth(monthDate);
      const label = format(monthDate, "MMM/yy", { locale: ptBR });

      const monthMovements = (movements || []).filter((m) => {
        const d = new Date(m.date);
        return d >= start && d <= end;
      });

      const consumiveis = (parts || []).filter((p) => p.material_type === "consumivel").map((p) => p.id);
      const pecas = (parts || []).filter((p) => p.material_type === "peca").map((p) => p.id);

      const saidaConsumivel = monthMovements.
      filter((m) => m.movement_type === "saida" && consumiveis.includes(m.part_id)).
      reduce((s, m) => s + (m.quantity || 0), 0);

      const saidaPeca = monthMovements.
      filter((m) => m.movement_type === "saida" && pecas.includes(m.part_id)).
      reduce((s, m) => s + (m.quantity || 0), 0);

      const entrada = monthMovements.
      filter((m) => m.movement_type === "entrada").
      reduce((s, m) => s + (m.quantity || 0), 0);

      return { mes: label, Consumíveis: saidaConsumivel, Peças: saidaPeca, Entrada: entrada };
    });
  }, [parts, movements]);

  return (
    <Card className="border-0 bg-white/10 backdrop-blur-md shadow-xl border border-white/10">
      <CardHeader className="pb-2">
        <CardTitle className="text-white flex items-center gap-2 text-base">
          <Package className="w-5 h-5 text-blue-300" />
          Consumo Mensal de Materiais (últimos 6 meses)
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} barGap={4}>
              <CartesianGrid strokeDasharray="3 3" stroke="#ffffff15" />
              <XAxis dataKey="mes" tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
              <Tooltip content={<CustomTooltip />} />
              <Legend wrapperStyle={{ fontSize: 12, color: "#cbd5e1" }} />
              <Bar dataKey="Entrada" fill="#3b82f6" radius={[4, 4, 0, 0]} className="opacity-100" />
              <Bar dataKey="Consumíveis" fill="#f97316" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Peças" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>);

}