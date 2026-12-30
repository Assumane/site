import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { RadarChart, Radar, PolarGrid, PolarAngleAxis, ResponsiveContainer, Tooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid } from "recharts";
import { Users } from "lucide-react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";

const STATUS_LABELS = { available: "Disponível", busy: "Ocupado", off_duty: "De Folga" };
const STATUS_COLORS = { available: "#10b981", busy: "#f59e0b", off_duty: "#64748b" };

const SPEC_LABELS = {
  electrical: "Eléctrico",
  mechanical: "Mecânico",
  hvac: "HVAC",
  plumbing: "Hidráulico",
  general: "Geral",
};

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-slate-900 border border-white/10 rounded-xl p-3 text-xs shadow-xl">
      <p className="text-white font-semibold mb-1">{label}</p>
      {payload.map(p => (
        <div key={p.dataKey} className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full" style={{ background: p.color }} />
          <span className="text-slate-300">{p.name}:</span>
          <span className="text-white font-medium">{p.value}</span>
        </div>
      ))}
    </div>
  );
};

export default function TechnicianWorkloadChart({ technicians }) {
  const bySpec = useMemo(() => {
    return Object.entries(SPEC_LABELS).map(([key, label]) => {
      const group = technicians.filter(t => t.specialization === key);
      return {
        spec: label,
        Disponível: group.filter(t => t.status === "available").length,
        Ocupado: group.filter(t => t.status === "busy").length,
        "De Folga": group.filter(t => t.status === "off_duty").length,
        total: group.length,
      };
    }).filter(d => d.total > 0);
  }, [technicians]);

  const statusSummary = useMemo(() => {
    return Object.entries(STATUS_LABELS).map(([key, label]) => ({
      key, label,
      count: technicians.filter(t => t.status === key).length,
      color: STATUS_COLORS[key],
    }));
  }, [technicians]);

  return (
    <Card className="border-0 bg-white/10 backdrop-blur-md shadow-xl border border-white/10">
      <CardHeader className="pb-2">
        <CardTitle className="text-white flex items-center gap-2 text-base">
          <Users className="w-5 h-5 text-purple-300" />
          Distribuição de Carga de Trabalho — Técnicos
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col sm:flex-row gap-6 items-start">
          {/* Status summary pills */}
          <div className="flex sm:flex-col gap-3 flex-wrap">
            {statusSummary.map(s => (
              <div key={s.key} className="flex items-center gap-2 bg-white/5 rounded-xl px-3 py-2">
                <div className="w-3 h-3 rounded-full" style={{ background: s.color }} />
                <div>
                  <p className="text-white font-bold text-lg leading-none">{s.count}</p>
                  <p className="text-slate-400 text-xs">{s.label}</p>
                </div>
              </div>
            ))}
            <Link to={createPageUrl("Technicians")} className="text-xs text-blue-400 hover:text-blue-300 mt-1">
              Ver técnicos →
            </Link>
          </div>
          {/* Bar chart by specialization */}
          <div className="flex-1 w-full">
            {bySpec.length === 0 ? (
              <p className="text-slate-400 text-sm text-center py-8">Nenhum técnico registado</p>
            ) : (
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={bySpec} layout="vertical" barSize={10} barGap={2}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" horizontal={false} />
                    <XAxis type="number" tick={{ fontSize: 10, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                    <YAxis type="category" dataKey="spec" tick={{ fontSize: 11, fill: "#cbd5e1" }} axisLine={false} tickLine={false} width={70} />
                    <Tooltip content={<CustomTooltip />} />
                    <Bar dataKey="Disponível" stackId="a" fill="#10b981" radius={[0, 0, 0, 0]} />
                    <Bar dataKey="Ocupado" stackId="a" fill="#f59e0b" />
                    <Bar dataKey="De Folga" stackId="a" fill="#64748b" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}