import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { Wrench } from "lucide-react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";

const STATUS_CONFIG = {
  entrada:              { label: "Entrada",           color: "#3b82f6" },
  saida:                { label: "Saída",             color: "#10b981" },
  "sob-manutencao":     { label: "Sob Manutenção",   color: "#f59e0b" },
  "danificados-totalidade": { label: "Danificados",  color: "#ef4444" },
  backlog:              { label: "Backlog",           color: "#8b5cf6" },
};

const CustomTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  const { name, value } = payload[0];
  return (
    <div className="bg-slate-900 border border-white/10 rounded-xl p-3 text-xs shadow-xl">
      <p className="text-white font-semibold">{name}</p>
      <p className="text-slate-300">{value} activo(s)</p>
    </div>
  );
};

export default function EquipmentAvailabilityChart({ equipment }) {
  const data = useMemo(() => {
    return Object.entries(STATUS_CONFIG).map(([key, cfg]) => ({
      name: cfg.label,
      value: equipment.filter(e => e.status === key).length,
      color: cfg.color,
    })).filter(d => d.value > 0);
  }, [equipment]);

  const total = equipment.length;
  const available = equipment.filter(e => e.status === "entrada" || e.status === "saida").length;
  const availablePct = total > 0 ? Math.round((available / total) * 100) : 0;

  return (
    <Card className="border-0 bg-white/10 backdrop-blur-md shadow-xl border border-white/10">
      <CardHeader className="pb-2">
        <CardTitle className="text-white flex items-center gap-2 text-base">
          <Wrench className="w-5 h-5 text-emerald-300" />
          Disponibilidade de Equipamentos
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col sm:flex-row items-center gap-4">
          <div className="h-52 w-full sm:w-52 flex-shrink-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data.length ? data : [{ name: "Sem dados", value: 1, color: "#334155" }]}
                  cx="50%" cy="50%"
                  innerRadius={55} outerRadius={85}
                  paddingAngle={3}
                  dataKey="value"
                >
                  {(data.length ? data : [{ color: "#334155" }]).map((entry, i) => (
                    <Cell key={i} fill={entry.color} stroke="transparent" />
                  ))}
                </Pie>
                <Tooltip content={<CustomTooltip />} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex-1 w-full space-y-2">
            <div className="text-center sm:text-left mb-3">
              <p className="text-3xl font-bold text-white">{availablePct}%</p>
              <p className="text-xs text-slate-400">taxa de disponibilidade</p>
            </div>
            {Object.entries(STATUS_CONFIG).map(([key, cfg]) => {
              const count = equipment.filter(e => e.status === key).length;
              const pct = total > 0 ? Math.round((count / total) * 100) : 0;
              return (
                <div key={key} className="flex items-center gap-2 text-sm">
                  <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: cfg.color }} />
                  <span className="text-slate-300 flex-1 text-xs">{cfg.label}</span>
                  <span className="text-white font-semibold text-xs">{count}</span>
                  <span className="text-slate-500 text-xs w-10 text-right">{pct}%</span>
                </div>
              );
            })}
            <Link to={createPageUrl("Equipment")} className="block mt-3 text-xs text-blue-400 hover:text-blue-300">
              Ver todos os activos →
            </Link>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}