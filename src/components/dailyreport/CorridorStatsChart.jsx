import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend, RadarChart, PolarGrid, PolarAngleAxis, Radar } from "recharts";
import { BarChart2 } from "lucide-react";

const CORRIDORS = ["Norte", "Centro", "Sul"];
const CORRIDOR_COLORS = { Norte: "#3b82f6", Centro: "#8b5cf6", Sul: "#f97316" };

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-3 text-xs shadow-lg">
      {label && <p className="font-semibold text-slate-700 mb-1">{label}</p>}
      {payload.map((p, i) => (
        <p key={i} style={{ color: p.fill || p.color }}>
          {p.name}: <span className="font-bold">{p.value}</span>
        </p>
      ))}
    </div>
  );
};

export default function CorridorStatsChart({ reports }) {
  // Aggregate by corridor across all reports
  const corridorTotals = useMemo(() => {
    return CORRIDORS.map(corridor => {
      const corridorReports = reports.filter(r => r.location === corridor);
      return {
        corredor: corridor,
        Entrada: corridorReports.reduce((s, r) => s + (r.entrada_granel || 0) + (r.entrada_contentor || 0) + (r.entrada_combustivel || 0), 0),
        Reparado: corridorReports.reduce((s, r) => s + (r.reparado_granel || 0) + (r.reparado_contentor || 0) + (r.reparado_combustivel || 0), 0),
        Saída: corridorReports.reduce((s, r) => s + (r.saida_granel || 0) + (r.saida_contentor || 0) + (r.saida_combustivel || 0), 0),
        Backlog: corridorReports.reduce((s, r) => s + (r.backlog_granel || 0) + (r.backlog_contentor || 0) + (r.backlog_combustivel || 0), 0),
        Relatórios: corridorReports.length,
      };
    });
  }, [reports]);

  // Per-type breakdown by corridor
  const typeBreakdown = useMemo(() => {
    return [
      {
        metric: "Granel",
        Norte: reports.filter(r => r.location === "Norte").reduce((s, r) => s + (r.entrada_granel || 0), 0),
        Centro: reports.filter(r => r.location === "Centro").reduce((s, r) => s + (r.entrada_granel || 0), 0),
        Sul: reports.filter(r => r.location === "Sul").reduce((s, r) => s + (r.entrada_granel || 0), 0),
      },
      {
        metric: "Contentor",
        Norte: reports.filter(r => r.location === "Norte").reduce((s, r) => s + (r.entrada_contentor || 0), 0),
        Centro: reports.filter(r => r.location === "Centro").reduce((s, r) => s + (r.entrada_contentor || 0), 0),
        Sul: reports.filter(r => r.location === "Sul").reduce((s, r) => s + (r.entrada_contentor || 0), 0),
      },
      {
        metric: "Combustível",
        Norte: reports.filter(r => r.location === "Norte").reduce((s, r) => s + (r.entrada_combustivel || 0), 0),
        Centro: reports.filter(r => r.location === "Centro").reduce((s, r) => s + (r.entrada_combustivel || 0), 0),
        Sul: reports.filter(r => r.location === "Sul").reduce((s, r) => s + (r.entrada_combustivel || 0), 0),
      },
    ];
  }, [reports]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-6">
      {/* Main grouped bar */}
      <Card className="border-0 shadow-sm bg-white/95">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold text-slate-700 flex items-center gap-2">
            <BarChart2 className="w-4 h-4 text-blue-500" />
            Totais por Corredor
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={corridorTotals} barSize={14} barGap={2}>
              <XAxis dataKey="corredor" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
              <Tooltip content={<CustomTooltip />} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="Entrada" fill="#3b82f6" radius={[3, 3, 0, 0]} />
              <Bar dataKey="Reparado" fill="#10b981" radius={[3, 3, 0, 0]} />
              <Bar dataKey="Saída" fill="#8b5cf6" radius={[3, 3, 0, 0]} />
              <Bar dataKey="Backlog" fill="#f97316" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Entrada por tipo + corredor */}
      <Card className="border-0 shadow-sm bg-white/95">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold text-slate-700 flex items-center gap-2">
            <BarChart2 className="w-4 h-4 text-purple-500" />
            Entradas por Tipo e Corredor
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={typeBreakdown} barSize={20} barGap={2}>
              <XAxis dataKey="metric" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
              <Tooltip content={<CustomTooltip />} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="Norte" fill="#3b82f6" radius={[3, 3, 0, 0]} />
              <Bar dataKey="Centro" fill="#8b5cf6" radius={[3, 3, 0, 0]} />
              <Bar dataKey="Sul" fill="#f97316" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Summary cards per corridor */}
      {corridorTotals.map(c => (
        <Card key={c.corredor} className="border-0 shadow-sm bg-white/95">
          <CardHeader className="pb-1">
            <CardTitle className="text-sm font-semibold" style={{ color: CORRIDOR_COLORS[c.corredor] }}>
              Corredor {c.corredor}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-2">
              {[
                { label: "Entrada", value: c.Entrada, color: "text-blue-600" },
                { label: "Reparado", value: c.Reparado, color: "text-emerald-600" },
                { label: "Saída", value: c.Saída, color: "text-purple-600" },
                { label: "Backlog", value: c.Backlog, color: "text-orange-600" },
              ].map(item => (
                <div key={item.label} className="bg-slate-50 rounded-lg p-3 text-center">
                  <p className={`text-2xl font-bold ${item.color}`}>{item.value}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{item.label}</p>
                </div>
              ))}
            </div>
            <p className="text-xs text-slate-400 text-right mt-2">{c.Relatórios} relatório(s)</p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}