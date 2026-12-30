import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { BarChart2, PieChart as PieIcon } from "lucide-react";

const STATUS_LABELS = {
  entrada: "Entrada", saida: "Saída", "sob-manutencao": "Sob Manutenção",
  "danificados-totalidade": "Danificados", backlog: "Backlog",
};
const STATUS_COLORS = {
  entrada: "#3b82f6", saida: "#10b981", "sob-manutencao": "#f59e0b",
  "danificados-totalidade": "#ef4444", backlog: "#8b5cf6",
};
const DAMAGE_LABELS = {
  mecanico: "Mecânico", electrico: "Eléctrico", electronico: "Electrónico",
  software: "Software", fisico: "Físico", outro: "Outro",
};
const CORRIDOR_COLORS = { Norte: "#3b82f6", Centro: "#8b5cf6", Sul: "#f97316" };
const SEAL_COLORS = { Granel: "#f59e0b", Contentor: "#06b6d4", Combustivel: "#ef4444" };

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-3 text-xs shadow-lg">
      {label && <p className="font-semibold text-slate-700 mb-1">{label}</p>}
      {payload.map((p, i) => (
        <p key={i} style={{ color: p.color || p.fill }}>
          {p.name}: <span className="font-bold">{p.value}</span>
        </p>
      ))}
    </div>
  );
};

export default function EquipmentStatsCharts({ equipment }) {
  const byCorridorStatus = useMemo(() => {
    const corridors = ["Norte", "Centro", "Sul"];
    return corridors.map(c => {
      const eqs = equipment.filter(e => e.corridor === c);
      return {
        corridor: c,
        Entrada: eqs.filter(e => e.status === "entrada").length,
        Saída: eqs.filter(e => e.status === "saida").length,
        Manutenção: eqs.filter(e => e.status === "sob-manutencao").length,
        Danificados: eqs.filter(e => e.status === "danificados-totalidade").length,
        Backlog: eqs.filter(e => e.status === "backlog").length,
        total: eqs.length,
      };
    });
  }, [equipment]);

  const bySealType = useMemo(() => {
    return Object.entries(
      equipment.reduce((acc, e) => {
        if (e.seal_type) acc[e.seal_type] = (acc[e.seal_type] || 0) + 1;
        return acc;
      }, {})
    ).map(([name, value]) => ({ name, value, color: SEAL_COLORS[name] || "#94a3b8" }));
  }, [equipment]);

  const byDamageType = useMemo(() => {
    const damaged = equipment.filter(e => e.damage_type);
    return Object.entries(
      damaged.reduce((acc, e) => {
        const label = DAMAGE_LABELS[e.damage_type] || e.damage_type;
        acc[label] = (acc[label] || 0) + 1;
        return acc;
      }, {})
    ).map(([name, value]) => ({ name, value }));
  }, [equipment]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mt-6">
      {/* Status por corredor */}
      <Card className="lg:col-span-2 border-0 shadow-sm bg-white/95">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold text-slate-700 flex items-center gap-2">
            <BarChart2 className="w-4 h-4 text-blue-500" />
            Estado dos Activos por Corredor
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={byCorridorStatus} barSize={16} barGap={2}>
              <XAxis dataKey="corridor" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
              <Tooltip content={<CustomTooltip />} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="Entrada" fill="#3b82f6" radius={[3, 3, 0, 0]} />
              <Bar dataKey="Saída" fill="#10b981" radius={[3, 3, 0, 0]} />
              <Bar dataKey="Manutenção" fill="#f59e0b" radius={[3, 3, 0, 0]} />
              <Bar dataKey="Danificados" fill="#ef4444" radius={[3, 3, 0, 0]} />
              <Bar dataKey="Backlog" fill="#8b5cf6" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Tipo de equipamento */}
      <Card className="border-0 shadow-sm bg-white/95">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold text-slate-700 flex items-center gap-2">
            <PieIcon className="w-4 h-4 text-purple-500" />
            Distribuição por Tipo
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={140}>
            <PieChart>
              <Pie data={bySealType.length ? bySealType : [{ name: "Sem dados", value: 1, color: "#e2e8f0" }]}
                cx="50%" cy="50%" innerRadius={35} outerRadius={60}
                dataKey="value" paddingAngle={3}>
                {(bySealType.length ? bySealType : [{ color: "#e2e8f0" }]).map((entry, i) => (
                  <Cell key={i} fill={entry.color} stroke="transparent" />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
            </PieChart>
          </ResponsiveContainer>
          <div className="space-y-1 mt-1">
            {bySealType.map(item => (
              <div key={item.name} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-1.5">
                  <div className="w-2.5 h-2.5 rounded-full" style={{ background: item.color }} />
                  <span className="text-slate-600">{item.name}</span>
                </div>
                <span className="font-semibold text-slate-800">{item.value}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Tipos de dano */}
      {byDamageType.length > 0 && (
        <Card className="lg:col-span-3 border-0 shadow-sm bg-white/95">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-slate-700 flex items-center gap-2">
              <BarChart2 className="w-4 h-4 text-red-500" />
              Distribuição de Tipos de Dano
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={160}>
              <BarChart data={byDamageType} layout="vertical" barSize={18}>
                <XAxis type="number" tick={{ fontSize: 11 }} allowDecimals={false} />
                <YAxis dataKey="name" type="category" width={90} tick={{ fontSize: 11 }} />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="value" name="Equipamentos" fill="#ef4444" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}
    </div>
  );
}