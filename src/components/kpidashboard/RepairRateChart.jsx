import { useMemo } from "react";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { format, subMonths, startOfMonth, endOfMonth } from "date-fns";
import { pt } from "date-fns/locale";

export default function RepairRateChart({ reports }) {
  const data = useMemo(() => {
    const months = Array.from({ length: 6 }, (_, i) => {
      const d = subMonths(new Date(), 5 - i);
      const start = startOfMonth(d);
      const end = endOfMonth(d);
      const monthReports = reports.filter(r => {
        const rd = new Date(r.date);
        return rd >= start && rd <= end;
      });
      const entrada = monthReports.reduce((s, r) =>
        s + (r.entrada_granel || 0) + (r.entrada_contentor || 0) + (r.entrada_combustivel || 0), 0);
      const reparado = monthReports.reduce((s, r) =>
        s + (r.reparado_granel || 0) + (r.reparado_contentor || 0) + (r.reparado_combustivel || 0), 0);
      const taxa = entrada > 0 ? Math.round((reparado / entrada) * 100) : 0;
      return {
        mes: format(d, "MMM yy", { locale: pt }),
        entrada,
        reparado,
        taxa,
      };
    });
    return months;
  }, [reports]);

  return (
    <div className="bg-white/10 backdrop-blur-sm border border-white/10 rounded-2xl p-5">
      <h3 className="text-white font-semibold mb-1">Taxa de Reparação Mensal</h3>
      <p className="text-slate-400 text-xs mb-4">% de selos reparados sobre os que entraram</p>
      <ResponsiveContainer width="100%" height={220}>
        <AreaChart data={data} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
          <defs>
            <linearGradient id="gradTaxa" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#34d399" stopOpacity={0.4} />
              <stop offset="95%" stopColor="#34d399" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="gradEntrada" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#60a5fa" stopOpacity={0.3} />
              <stop offset="95%" stopColor="#60a5fa" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
          <XAxis dataKey="mes" tick={{ fill: "#94a3b8", fontSize: 11 }} />
          <YAxis yAxisId="left" tick={{ fill: "#94a3b8", fontSize: 11 }} />
          <YAxis yAxisId="right" orientation="right" tickFormatter={v => `${v}%`} tick={{ fill: "#94a3b8", fontSize: 11 }} />
          <Tooltip
            contentStyle={{ background: "#1e293b", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8, color: "#f1f5f9" }}
            formatter={(value, name) => {
              if (name === "taxa") return [`${value}%`, "Taxa de Reparação"];
              if (name === "entrada") return [value, "Entrada"];
              if (name === "reparado") return [value, "Reparado"];
              return [value, name];
            }}
          />
          <Legend formatter={(v) => ({ taxa: "Taxa (%)", entrada: "Entrada", reparado: "Reparado" }[v] || v)} wrapperStyle={{ color: "#94a3b8", fontSize: 12 }} />
          <Area yAxisId="left" type="monotone" dataKey="entrada" stroke="#60a5fa" fill="url(#gradEntrada)" strokeWidth={2} dot={false} />
          <Area yAxisId="left" type="monotone" dataKey="reparado" stroke="#34d399" fill="url(#gradTaxa)" strokeWidth={2} dot={false} />
          <Area yAxisId="right" type="monotone" dataKey="taxa" stroke="#f59e0b" fill="none" strokeWidth={2} strokeDasharray="5 3" dot={{ r: 3, fill: "#f59e0b" }} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}