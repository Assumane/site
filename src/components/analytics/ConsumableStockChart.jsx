import { useMemo } from "react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ReferenceLine, ResponsiveContainer } from "recharts";

const CORRIDOR_COLORS = { Norte: "#3b82f6", Centro: "#8b5cf6", Sul: "#f97316" };

export default function ConsumableStockChart({ parts }) {
  const data = useMemo(() => {
    const consumibles = parts.filter(p => p.material_type === "consumivel");
    return consumibles.map(p => ({
      name: p.name.length > 18 ? p.name.slice(0, 16) + "…" : p.name,
      fullName: p.name,
      corridor: p.corridor || "—",
      stock: p.current_stock || 0,
      minimo: p.min_stock || 0,
      baixo: (p.current_stock || 0) <= (p.min_stock || 0) && (p.min_stock || 0) > 0,
    })).sort((a, b) => a.stock - b.stock);
  }, [parts]);

  const baixoCount = data.filter(d => d.baixo).length;

  const CustomTooltip = ({ active, payload, label }) => {
    if (!active || !payload?.length) return null;
    const d = payload[0]?.payload;
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-3 shadow text-xs">
        <p className="font-semibold text-slate-800 mb-1">{d?.fullName}</p>
        <p className="text-slate-500">Corredor: <strong>{d?.corridor}</strong></p>
        <p className="text-slate-500">Stock: <strong className={d?.baixo ? "text-red-600" : "text-emerald-600"}>{d?.stock}</strong></p>
        <p className="text-slate-400">Mínimo: {d?.minimo}</p>
        {d?.baixo && <p className="text-red-500 font-semibold mt-1">⚠️ Stock baixo!</p>}
      </div>
    );
  };

  return (
    <div className="bg-white rounded-2xl shadow p-5">
      <div className="flex items-start justify-between mb-1">
        <div>
          <h3 className="font-semibold text-slate-800">Stock de Consumíveis</h3>
          <p className="text-xs text-slate-400">Quantidade actual vs. mínimo</p>
        </div>
        {baixoCount > 0 && (
          <span className="text-xs bg-red-100 text-red-600 font-semibold px-2 py-1 rounded-full">
            {baixoCount} abaixo do mínimo
          </span>
        )}
      </div>
      {data.length === 0 ? (
        <div className="flex items-center justify-center h-48">
          <p className="text-slate-400 text-sm">Sem consumíveis registados</p>
        </div>
      ) : (
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={data} barCategoryGap="30%" margin={{ top: 8, right: 8, left: 0, bottom: 40 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
            <XAxis dataKey="name" tick={{ fontSize: 9, fill: "#94a3b8" }} angle={-35} textAnchor="end" interval={0} />
            <YAxis tick={{ fontSize: 11, fill: "#94a3b8" }} allowDecimals={false} />
            <Tooltip content={<CustomTooltip />} />
            <Legend wrapperStyle={{ fontSize: 11, paddingTop: 8 }} />
            <Bar dataKey="stock" name="Stock Actual" fill="#10b981" radius={[4, 4, 0, 0]}
              label={false}
              // Red for low stock items
              isAnimationActive={true}
            />
            <Bar dataKey="minimo" name="Mínimo" fill="#fca5a5" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}