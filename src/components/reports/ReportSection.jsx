import {
  PieChart, Pie, Cell, BarChart, Bar, LineChart, Line, XAxis, YAxis,
  Tooltip, ResponsiveContainer, Legend, CartesianGrid,
} from "recharts";
import KpiGrid from "./KpiGrid";
import PercentualStats from "./PercentualStats";
import ComparisonPanel from "./ComparisonPanel";
import InsightsPanel from "./InsightsPanel";

const CHART_COLORS = ["#213773", "#3B82F6", "#F59E0B", "#EF4444", "#22C55E", "#A855F7", "#EC4899", "#14B8A6"];

/**
 * Renders a single report section: summary, kpis, table, chart,
 * percentual (distribuição percentual), comparison (períodos), insights.
 */
export default function ReportSection({ section }) {
  if (section.type === "percentual") {
    return <PercentualStats section={section} />;
  }

  if (section.type === "comparison") {
    return <ComparisonPanel section={section} />;
  }

  if (section.type === "insights") {
    return <InsightsPanel items={section.items} />;
  }

  if (section.type === "summary" || section.type === "kpis") {
    return (
      <div>
        <h3 className="text-lg font-semibold text-slate-800 mb-3">{section.title}</h3>
        <KpiGrid items={section.items} />
      </div>
    );
  }

  if (section.type === "table") {
    return (
      <div>
        <h3 className="text-lg font-semibold text-slate-800 mb-3">{section.title}</h3>
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#213773] text-white">
                  {section.headers.map((h, i) => (
                    <th key={i} className="text-left px-4 py-2.5 font-medium whitespace-nowrap">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {section.rows.length === 0 ? (
                  <tr>
                    <td colSpan={section.headers.length} className="px-4 py-6 text-center text-slate-400">
                      Sem dados para apresentar
                    </td>
                  </tr>
                ) : (
                  section.rows.map((row, i) => (
                    <tr key={i} className={i % 2 === 0 ? "bg-slate-50" : "bg-white"}>
                      {row.map((cell, j) => (
                        <td key={j} className="px-4 py-2 text-slate-700 whitespace-nowrap">
                          {cell ?? "—"}
                        </td>
                      ))}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  if (section.type === "chart") {
    return (
      <div>
        <h3 className="text-lg font-semibold text-slate-800 mb-3">{section.title}</h3>
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          {section.data.length === 0 ? (
            <p className="text-center text-slate-400 py-8">Sem dados para apresentar</p>
          ) : section.chartType === "pie" ? (
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie
                  data={section.data}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={90}
                  label={({ name, value }) => `${name}: ${value}`}
                >
                  {section.data.map((_, i) => (
                    <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          ) : section.chartType === "line" ? (
            <ResponsiveContainer width="100%" height={280}>
              <LineChart data={section.data} margin={{ left: 10, right: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Line type="monotone" dataKey="value" stroke="#213773" strokeWidth={2} dot={{ fill: "#3B82F6", r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={section.data} margin={{ left: 10, right: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} interval={0} angle={-15} textAnchor="end" height={60} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="value" fill="#213773" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    );
  }

  return null;
}