import { useMemo } from "react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { subMonths, startOfMonth, endOfMonth, format } from "date-fns";
import { pt } from "date-fns/locale";

const CORRIDORS = ["Norte", "Centro", "Sul"];
const CORRIDOR_COLORS = { Norte: "#60a5fa", Centro: "#a78bfa", Sul: "#fb923c" };

export default function BacklogByCorridorChart({ reports }) {
  const { currentData, trendData } = useMemo(() => {
    // Current backlog per corridor (latest report per corridor)
    const currentData = CORRIDORS.map(corridor => {
      const corridorReports = reports
        .filter(r => r.location === corridor)
        .sort((a, b) => new Date(b.date) - new Date(a.date));
      const latest = corridorReports[0];
      return {
        corredor: corridor,
        backlog: latest
          ? (latest.backlog_granel || 0) + (latest.backlog_contentor || 0) + (latest.backlog_combustivel || 0)
          : 0,
        granel: latest?.backlog_granel || 0,
        contentor: latest?.backlog_contentor || 0,
        combustivel: latest?.backlog_combustivel || 0,
      };
    });

    // Trend: backlog sum per month (last 4 months) for all corridors
    const trendData = Array.from({ length: 4 }, (_, i) => {
      const d = subMonths(new Date(), 3 - i);
      const start = startOfMonth(d);
      const end = endOfMonth(d);
      const row = { mes: format(d, "MMM yy", { locale: pt }) };
      CORRIDORS.forEach(corridor => {
        const latestInMonth = reports
          .filter(r => r.location === corridor && new Date(r.date) >= start && new Date(r.date) <= end)
          .sort((a, b) => new Date(b.date) - new Date(a.date))[0];
        row[corridor] = latestInMonth
          ? (latestInMonth.backlog_granel || 0) + (latestInMonth.backlog_contentor || 0) + (latestInMonth.backlog_combustivel || 0)
          : 0;
      });
      return row;
    });

    return { currentData, trendData };
  }, [reports]);

  const totalBacklog = currentData.reduce((s, d) => s + d.backlog, 0);

  return (
    <div className="bg-white/10 backdrop-blur-sm border border-white/10 rounded-2xl p-5">
      <div className="flex items-start justify-between mb-1">
        <div>
          <h3 className="text-white font-semibold">Backlog por Corredor</h3>
          <p className="text-slate-400 text-xs mt-0.5">Estado actual e evolução dos últimos 4 meses</p>
        </div>
        <div className="text-right">
          <p className="text-2xl font-bold text-red-300">{totalBacklog}</p>
          <p className="text-xs text-slate-400">total em backlog</p>
        </div>
      </div>

      {/* Current backlog pills */}
      <div className="flex gap-3 my-4">
        {currentData.map(d => (
          <div key={d.corredor} className="flex-1 rounded-xl border border-white/10 bg-white/5 p-3 text-center">
            <p className="text-xl font-bold" style={{ color: CORRIDOR_COLORS[d.corredor] }}>{d.backlog}</p>
            <p className="text-xs text-slate-400 mt-0.5">{d.corredor}</p>
            <div className="flex justify-center gap-1.5 mt-1.5 text-xs text-slate-500 flex-wrap">
              {d.granel > 0 && <span>G:{d.granel}</span>}
              {d.contentor > 0 && <span>C:{d.contentor}</span>}
              {d.combustivel > 0 && <span>F:{d.combustivel}</span>}
            </div>
          </div>
        ))}
      </div>

      {/* Trend chart */}
      <ResponsiveContainer width="100%" height={180}>
        <BarChart data={trendData} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
          <XAxis dataKey="mes" tick={{ fill: "#94a3b8", fontSize: 11 }} />
          <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} />
          <Tooltip
            contentStyle={{ background: "#1e293b", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, color: "#f1f5f9" }}
          />
          <Legend wrapperStyle={{ color: "#94a3b8", fontSize: 12 }} />
          {CORRIDORS.map(c => (
            <Bar key={c} dataKey={c} fill={CORRIDOR_COLORS[c]} radius={[4, 4, 0, 0]} maxBarSize={32} stackId="a" />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}