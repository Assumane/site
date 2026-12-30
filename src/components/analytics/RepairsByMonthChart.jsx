import { useMemo } from "react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { format, subMonths, startOfMonth } from "date-fns";
import { pt } from "date-fns/locale";

const SEAL_COLORS = { Granel: "#f59e0b", Contentor: "#3b82f6", Combustivel: "#ef4444" };

export default function RepairsByMonthChart({ equipment }) {
  const data = useMemo(() => {
    const months = Array.from({ length: 6 }, (_, i) => {
      const d = subMonths(new Date(), 5 - i);
      return { key: format(d, "yyyy-MM"), label: format(d, "MMM yy", { locale: pt }), Granel: 0, Contentor: 0, Combustivel: 0 };
    });

    equipment
      .filter(eq => eq.status === "reparado" && eq.repair_date)
      .forEach(eq => {
        const key = eq.repair_date.slice(0, 7);
        const month = months.find(m => m.key === key);
        if (month && eq.seal_type && month[eq.seal_type] !== undefined) {
          month[eq.seal_type]++;
        }
      });

    return months;
  }, [equipment]);

  return (
    <div className="bg-white rounded-2xl shadow p-5">
      <h3 className="font-semibold text-slate-800 mb-1">Selos Reparados por Mês</h3>
      <p className="text-xs text-slate-400 mb-4">Últimos 6 meses — por tipo de selo</p>
      <ResponsiveContainer width="100%" height={240}>
        <BarChart data={data} barCategoryGap="30%">
          <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#94a3b8" }} />
          <YAxis tick={{ fontSize: 11, fill: "#94a3b8" }} allowDecimals={false} />
          <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          {Object.entries(SEAL_COLORS).map(([type, color]) => (
            <Bar key={type} dataKey={type} fill={color} radius={[4, 4, 0, 0]} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}