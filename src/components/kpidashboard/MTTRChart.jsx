import { useMemo } from "react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, ReferenceLine } from "recharts";
import { format, subMonths, startOfMonth, endOfMonth } from "date-fns";
import { pt } from "date-fns/locale";

export default function MTTRChart({ equipment }) {
  const { data, avgGlobal } = useMemo(() => {
    const months = Array.from({ length: 6 }, (_, i) => {
      const d = subMonths(new Date(), 5 - i);
      const start = startOfMonth(d);
      const end = endOfMonth(d);

      // Equipment repaired this month that also have an entry_type (damage entry)
      const repaired = equipment.filter(eq => {
        if (!eq.repair_date) return false;
        const rd = new Date(eq.repair_date);
        return rd >= start && rd <= end;
      });

      // MTTR: avg days from created_date to repair_date
      const times = repaired
        .map(eq => {
          const created = new Date(eq.created_date);
          const repaired_d = new Date(eq.repair_date);
          const days = Math.max(0, Math.round((repaired_d - created) / (1000 * 60 * 60 * 24)));
          return days;
        })
        .filter(d => d >= 0 && d <= 365);

      const mttr = times.length > 0 ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : null;
      return {
        mes: format(d, "MMM yy", { locale: pt }),
        mttr,
        count: repaired.length,
      };
    });

    const valid = months.filter(m => m.mttr !== null);
    const avgGlobal = valid.length > 0
      ? Math.round(valid.reduce((s, m) => s + m.mttr, 0) / valid.length)
      : 0;

    return { data: months, avgGlobal };
  }, [equipment]);

  const getColor = (val) => {
    if (val === null) return "#475569";
    if (val <= 3) return "#34d399";
    if (val <= 7) return "#f59e0b";
    return "#f87171";
  };

  return (
    <div className="bg-white/10 backdrop-blur-sm border border-white/10 rounded-2xl p-5">
      <div className="flex items-start justify-between mb-1">
        <div>
          <h3 className="text-white font-semibold">MTTR — Tempo Médio de Reparação</h3>
          <p className="text-slate-400 text-xs mt-0.5">Dias médios entre registo e reparação</p>
        </div>
        <div className="text-right">
          <p className="text-2xl font-bold text-amber-300">{avgGlobal}d</p>
          <p className="text-xs text-slate-400">média global</p>
        </div>
      </div>
      <div className="mt-4">
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={data} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
            <XAxis dataKey="mes" tick={{ fill: "#94a3b8", fontSize: 11 }} />
            <YAxis tickFormatter={v => `${v}d`} tick={{ fill: "#94a3b8", fontSize: 11 }} />
            <Tooltip
              contentStyle={{ background: "#1e293b", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, color: "#f1f5f9" }}
              formatter={(value, name, props) => [
                value !== null ? `${value} dias (${props.payload.count} selos)` : "Sem dados",
                "MTTR"
              ]}
            />
            {avgGlobal > 0 && (
              <ReferenceLine y={avgGlobal} stroke="#f59e0b" strokeDasharray="5 3"
                label={{ value: `Média: ${avgGlobal}d`, position: "right", fill: "#f59e0b", fontSize: 11 }} />
            )}
            <Bar dataKey="mttr" radius={[6, 6, 0, 0]} maxBarSize={48}>
              {data.map((entry, i) => (
                <Cell key={i} fill={getColor(entry.mttr)} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="flex gap-4 mt-2 text-xs text-slate-400">
        <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-emerald-400 inline-block"/>≤ 3 dias</span>
        <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-amber-400 inline-block"/>4–7 dias</span>
        <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-red-400 inline-block"/>&gt; 7 dias</span>
      </div>
    </div>
  );
}