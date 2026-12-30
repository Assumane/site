import { useMemo } from "react";
import { formatMZN, calculateCostBreakdown } from "@/lib/partsIntelligence";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, LineChart, Line, CartesianGrid } from "recharts";
import { DollarSign, TrendingUp, Calendar } from "lucide-react";
import { cn } from "@/lib/utils";

export default function PartsCosts({ costs, parts }) {
  const summary = useMemo(() => {
    const now = new Date();
    const monthCosts = costs.filter(c => new Date(c.date) >= new Date(now.getFullYear(), now.getMonth(), 1));
    const yearCosts = costs.filter(c => new Date(c.date) >= new Date(now.getFullYear(), 0, 1));
    const monthTotal = monthCosts.reduce((a, c) => a + (c.total_real_cost || 0), 0);
    const yearTotal = yearCosts.reduce((a, c) => a + (c.total_real_cost || 0), 0);
    const avgUnit = costs.length > 0 ? costs.reduce((a, c) => a + (c.unit_real_cost || 0), 0) / costs.length : 0;
    return { monthTotal, yearTotal, avgUnit, count: costs.length };
  }, [costs]);

  const byCategory = useMemo(() => calculateCostBreakdown(costs, "category"), [costs]);
  const bySite = useMemo(() => calculateCostBreakdown(costs, "site"), [costs]);
  const bySupplier = useMemo(() => calculateCostBreakdown(costs, "supplier_name"), [costs]);

  // Monthly trend (last 12 months)
  const monthlyTrend = useMemo(() => {
    const months = [];
    const now = new Date();
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const label = d.toLocaleDateString("pt", { month: "short" });
      const total = costs.filter(c => {
        const cd = new Date(c.date);
        return cd.getMonth() === d.getMonth() && cd.getFullYear() === d.getFullYear();
      }).reduce((a, c) => a + (c.total_real_cost || 0), 0);
      months.push({ label, total });
    }
    return months;
  }, [costs]);

  // Top parts by cost
  const topParts = useMemo(() => {
    const map = {};
    costs.forEach(c => {
      const key = c.part_name || c.part_code || "—";
      if (!map[key]) map[key] = { name: key, total: 0, qty: 0 };
      map[key].total += c.total_real_cost || 0;
      map[key].qty += c.quantity || 0;
    });
    return Object.values(map).sort((a, b) => b.total - a.total).slice(0, 10);
  }, [costs]);

  return (
    <div className="space-y-5">
      {/* Summary cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-3">
          <DollarSign className="w-4 h-4 text-emerald-600 mb-1" />
          <p className="text-xs text-emerald-600">Custo Mensal</p>
          <p className="text-lg font-bold text-emerald-800">{formatMZN(summary.monthTotal)}</p>
        </div>
        <div className="rounded-xl border border-blue-100 bg-blue-50 p-3">
          <Calendar className="w-4 h-4 text-blue-600 mb-1" />
          <p className="text-xs text-blue-600">Custo Anual</p>
          <p className="text-lg font-bold text-blue-800">{formatMZN(summary.yearTotal)}</p>
        </div>
        <div className="rounded-xl border border-purple-100 bg-purple-50 p-3">
          <TrendingUp className="w-4 h-4 text-purple-600 mb-1" />
          <p className="text-xs text-purple-600">Custo Unit. Médio</p>
          <p className="text-lg font-bold text-purple-800">{formatMZN(summary.avgUnit)}</p>
        </div>
        <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
          <DollarSign className="w-4 h-4 text-slate-600 mb-1" />
          <p className="text-xs text-slate-600">Total Compras</p>
          <p className="text-lg font-bold text-slate-800">{summary.count}</p>
        </div>
      </div>

      {/* Monthly trend */}
      <div className="rounded-xl border border-slate-100 p-4">
        <h3 className="text-sm font-bold text-slate-700 mb-3">Tendência de Custos (12 meses)</h3>
        <ResponsiveContainer width="100%" height={220}>
          <LineChart data={monthlyTrend}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
            <XAxis dataKey="label" tick={{ fontSize: 10 }} />
            <YAxis tick={{ fontSize: 10 }} tickFormatter={(v) => v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v} />
            <Tooltip formatter={(v) => formatMZN(v)} contentStyle={{ fontSize: 12 }} />
            <Line type="monotone" dataKey="total" stroke="#3b82f6" strokeWidth={2} dot={{ r: 3 }} />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Breakdowns */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-xl border border-slate-100 p-4">
          <h3 className="text-sm font-bold text-slate-700 mb-3">Custo por Categoria</h3>
          {byCategory.length === 0 ? <p className="text-slate-400 text-sm text-center py-8">Sem dados</p> : (
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={byCategory} layout="vertical">
                <XAxis type="number" tick={{ fontSize: 10 }} tickFormatter={(v) => v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v} />
                <YAxis type="category" dataKey="label" tick={{ fontSize: 10 }} width={80} />
                <Tooltip formatter={(v) => formatMZN(v)} contentStyle={{ fontSize: 12 }} />
                <Bar dataKey="total" fill="#3b82f6" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
        <div className="rounded-xl border border-slate-100 p-4">
          <h3 className="text-sm font-bold text-slate-700 mb-3">Custo por Fornecedor</h3>
          {bySupplier.length === 0 ? <p className="text-slate-400 text-sm text-center py-8">Sem dados</p> : (
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={bySupplier} layout="vertical">
                <XAxis type="number" tick={{ fontSize: 10 }} tickFormatter={(v) => v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v} />
                <YAxis type="category" dataKey="label" tick={{ fontSize: 10 }} width={80} />
                <Tooltip formatter={(v) => formatMZN(v)} contentStyle={{ fontSize: 12 }} />
                <Bar dataKey="total" fill="#f59e0b" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Top parts by cost */}
      <div className="rounded-xl border border-slate-100 p-4">
        <h3 className="text-sm font-bold text-slate-700 mb-3">Top 10 Peças por Custo</h3>
        {topParts.length === 0 ? <p className="text-slate-400 text-sm text-center py-4">Sem dados de custo</p> : (
          <div className="space-y-2">
            {topParts.map((p, i) => (
              <div key={i} className="flex items-center gap-3 p-2 rounded-lg bg-slate-50">
                <span className={cn("w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0",
                  i === 0 ? "bg-yellow-100 text-yellow-700" : i < 3 ? "bg-slate-200 text-slate-700" : "bg-slate-100 text-slate-500")}>{i + 1}</span>
                <p className="text-sm text-slate-700 flex-1 truncate">{p.name}</p>
                <span className="text-xs text-slate-400">{p.qty} un</span>
                <span className="text-sm font-bold text-slate-800">{formatMZN(p.total)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}