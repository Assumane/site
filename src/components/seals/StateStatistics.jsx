import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from "recharts";
import { Loader2 } from "lucide-react";
import { SEAL_STATES, countByState } from "@/lib/sealReconciliation";

const COLORS = ["#2563eb", "#16a34a", "#f59e0b", "#dc2626", "#9333ea", "#0891b2", "#475569", "#ea580c", "#0d9488", "#be185d", "#65a30d", "#7c3aed"];

export default function StateStatistics({ onStateClick }) {
  const { data: equipment = [], isLoading } = useQuery({
    queryKey: ["equipment"],
    queryFn: () => base44.entities.Equipment.list(),
  });

  if (isLoading) {
    return <div className="flex justify-center py-8"><Loader2 className="w-6 h-6 animate-spin text-blue-400" /></div>;
  }

  const stateData = SEAL_STATES
    .map(s => ({ key: s.key, name: s.label, count: countByState(equipment, s.key) }))
    .filter(d => d.count > 0);

  const corridors = ["Norte", "Centro", "Sul"];
  const corridorData = corridors.map(c => ({ name: c, count: equipment.filter(e => e.corridor === c).length })).filter(d => d.count > 0);

  const types = ["Granel", "Contentor", "Combustivel", "Master", "Slave"];
  const typeData = types.map(t => ({ name: t, count: equipment.filter(e => e.seal_type === t).length })).filter(d => d.count > 0);

  const suppliers = ["NUCTECH", "JOINTECH", "Jointech"];
  const supplierData = suppliers.map(s => ({ name: s, count: equipment.filter(e => e.supplier === s).length })).filter(d => d.count > 0);

  const confirmationData = [
    { name: "Confirmado", count: equipment.filter(e => e.physical_status === "confirmado").length, key: "physical" },
    { name: "Sem Confirmação", count: equipment.filter(e => e.physical_status !== "confirmado" && !["perdido", "furtado", "inutilizado", "destruido"].includes(e.status)).length, key: "sem_confirmacao" },
  ];

  // Tabulação cruzada: tipo por fabricante (JOINTECH = Master + Slave)
  const manufacturerTypes = [
    { manufacturer: "NUCTECH", typeKeys: ["Granel", "Contentor", "Combustivel"] },
    { manufacturer: "JOINTECH", typeKeys: ["Master", "Slave"] },
  ].map(m => {
    const seals = equipment.filter(e => {
      const sup = (e.supplier || "").toUpperCase() === "JOINTECH" ? "JOINTECH" : e.supplier;
      return sup === m.manufacturer;
    });
    const types = m.typeKeys.map(t => ({ name: t, count: seals.filter(s => s.seal_type === t).length })).filter(t => t.count > 0);
    return { manufacturer: m.manufacturer, types, total: seals.length };
  }).filter(m => m.total > 0);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* State distribution - clickable bars */}
        <div className="bg-white/90 rounded-xl p-4 shadow-sm border border-slate-100">
          <h3 className="font-semibold text-slate-700 mb-3 text-sm">Distribuição por Estado (clique para ver selos)</h3>
          {stateData.length === 0 ? (
            <p className="text-center text-slate-400 py-8 text-sm">Sem dados</p>
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={stateData} layout="vertical" margin={{ left: 20, right: 30 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="name" tick={{ fontSize: 10 }} width={120} />
                <Tooltip cursor={{ fill: "rgba(0,0,0,0.03)" }} />
                <Bar dataKey="count" fill="#2563eb" radius={[0, 4, 4, 0]} cursor="pointer" onClick={(d) => onStateClick?.(d.key, d.name)}>
                  {stateData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Confirmation status - clickable */}
        <div className="bg-white/90 rounded-xl p-4 shadow-sm border border-slate-100">
          <h3 className="font-semibold text-slate-700 mb-3 text-sm">Confirmação Física (clique para ver selos)</h3>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={confirmationData} margin={{ left: 0, right: 30 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip cursor={{ fill: "rgba(0,0,0,0.03)" }} />
              <Bar dataKey="count" radius={[4, 4, 0, 0]} cursor="pointer" onClick={(d) => onStateClick?.(d.key, d.name)}>
                <Cell fill="#16a34a" />
                <Cell fill="#f59e0b" />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Corridor distribution */}
        <div className="bg-white/90 rounded-xl p-4 shadow-sm border border-slate-100">
          <h3 className="font-semibold text-slate-700 mb-3 text-sm">Distribuição por Corredor</h3>
          {corridorData.length === 0 ? (
            <p className="text-center text-slate-400 py-8 text-sm">Sem dados</p>
          ) : (
            <ResponsiveContainer width="100%" height={250}>
              <PieChart>
                <Pie data={corridorData} dataKey="count" nameKey="name" cx="50%" cy="50%" outerRadius={80} label={{ fontSize: 11 }}>
                  {corridorData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Type by Manufacturer cross-tabulation */}
        <div className="bg-white/90 rounded-xl p-4 shadow-sm border border-slate-100">
          <h3 className="font-semibold text-slate-700 mb-3 text-sm">Distribuição por Fabricante e Tipo</h3>
          <div className="space-y-3">
            {manufacturerTypes.map((m, mi) => (
              <div key={m.manufacturer} className="border border-slate-100 rounded-lg p-3">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full" style={{ background: COLORS[(mi + 4) % COLORS.length] }} />
                    <span className="font-semibold text-sm text-slate-700">{m.manufacturer}</span>
                  </div>
                  <span className="text-sm font-bold text-slate-800">Total: {m.total}</span>
                </div>
                <div className="flex flex-wrap gap-2 pl-5">
                  {m.types.map((t, ti) => (
                    <div key={t.name} className="flex items-center gap-1.5 bg-slate-50 rounded-lg px-2.5 py-1">
                      <div className="w-2.5 h-2.5 rounded-full" style={{ background: COLORS[(mi * 3 + ti) % COLORS.length] }} />
                      <span className="text-xs text-slate-600">{t.name}</span>
                      <span className="text-xs font-bold text-slate-800">{t.count}</span>
                    </div>
                  ))}
                </div>
                {m.manufacturer === "JOINTECH" && m.types.length > 0 && (
                  <p className="text-xs text-slate-400 mt-1.5 pl-5">JOINTECH = Master + Slave = {m.types.reduce((sum, t) => sum + t.count, 0)}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}