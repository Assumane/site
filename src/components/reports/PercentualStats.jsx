import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from "recharts";
import { CHART_PALETTE } from "@/lib/reportEngine/design";

/**
 * Estatísticas percentuais obrigatórias — distribuição com contagem
 * e percentagem calculada automaticamente, + gráfico de queijo.
 */
export default function PercentualStats({ section }) {
  const { total, items } = section;
  const chartData = items.map((i) => ({ name: i.label, value: i.count }));

  return (
    <div>
      <h3 className="text-lg font-semibold text-slate-800 mb-1">{section.title}</h3>
      <p className="text-xs text-slate-500 mb-3">Percentagens calculadas automaticamente sobre o total de {total} registos</p>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Tabela de percentagens */}
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-[#213773] text-white">
                <th className="text-left px-4 py-2.5 font-medium">Categoria</th>
                <th className="text-right px-4 py-2.5 font-medium">Quantidade</th>
                <th className="text-right px-4 py-2.5 font-medium">Percentagem</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item, i) => (
                <tr key={i} className={i % 2 === 0 ? "bg-slate-50" : "bg-white"}>
                  <td className="px-4 py-2.5 text-slate-700 font-medium">{item.label}</td>
                  <td className="px-4 py-2.5 text-right text-slate-800 font-semibold">{item.count}</td>
                  <td className="px-4 py-2.5 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <div className="w-20 h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${item.percentage}%`, backgroundColor: `#${CHART_PALETTE[i % CHART_PALETTE.length]}` }}
                        />
                      </div>
                      <span className="text-slate-800 font-semibold w-14 text-right">{item.percentage.toFixed(1)}%</span>
                    </div>
                  </td>
                </tr>
              ))}
              <tr className="bg-slate-100 font-bold">
                <td className="px-4 py-2.5 text-slate-800">Total</td>
                <td className="px-4 py-2.5 text-right text-slate-900">{total}</td>
                <td className="px-4 py-2.5 text-right text-slate-900">100,0%</td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Gráfico de queijo */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          {chartData.length > 0 && (
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie data={chartData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={90} label={({ name, value }) => `${name}: ${value}`}>
                  {chartData.map((_, i) => (
                    <Cell key={i} fill={`#${CHART_PALETTE[i % CHART_PALETTE.length]}`} />
                  ))}
                </Pie>
                <Tooltip formatter={(v) => `${v} (${pct(v, total)}%)`} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </div>
  );
}

function pct(part, total) {
  if (!total) return "0.0";
  return ((part / total) * 100).toFixed(1);
}