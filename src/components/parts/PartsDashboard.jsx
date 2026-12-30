import { useMemo } from "react";
import { Archive, AlertTriangle, Package, TrendingUp, TrendingDown, DollarSign, Boxes, Clock, PiggyBank } from "lucide-react";
import { cn } from "@/lib/utils";
import { calculateStockValue, formatMZN, detectAnomalies, detectSavingsOpportunities, calculateStockStatus } from "@/lib/partsIntelligence";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";

const PIE_COLORS = ["#3b82f6", "#10b981", "#f59e0b", "#8b5cf6", "#ec4899", "#06b6d4", "#ef4444"];

export default function PartsDashboard({ parts, movements, costs, priceHistory, purchaseRequests, onEdit, setActiveTab }) {
  const kpis = useMemo(() => {
    const totalValue = calculateStockValue(parts);
    const lowStock = parts.filter(p => (p.current_stock ?? 0) <= (p.min_stock ?? 0) && (p.min_stock ?? 0) > 0).length;
    const critical = parts.filter(p => p.criticality === "critica").length;
    const noMovement = parts.filter(p => {
      const last = p.last_usage_date ? new Date(p.last_usage_date) : null;
      return !last || (Date.now() - last) > 180 * 86400000;
    }).length;
    const inTransit = parts.reduce((a, p) => a + (p.stock_in_transit || 0), 0);
    const monthCosts = costs.filter(c => new Date(c.date) >= new Date(Date.now() - 30 * 86400000));
    const monthCostTotal = monthCosts.reduce((a, c) => a + (c.total_real_cost || 0), 0);
    const yearCostTotal = costs.filter(c => new Date(c.date) >= new Date(Date.now() - 365 * 86400000)).reduce((a, c) => a + (c.total_real_cost || 0), 0);
    const pendingPurchases = (purchaseRequests || []).filter(pr => ["pendente_analise", "aprovado", "em_cotacao"].includes(pr.status)).length;
    return { total: parts.length, totalValue, lowStock, critical, noMovement, inTransit, monthCostTotal, yearCostTotal, pendingPurchases };
  }, [parts, costs, purchaseRequests]);

  const anomalies = useMemo(() => detectAnomalies(parts, movements, priceHistory, purchaseRequests), [parts, movements, priceHistory, purchaseRequests]);
  const savings = useMemo(() => detectSavingsOpportunities(parts, priceHistory, []), [parts, priceHistory]);
  const totalSavings = savings.reduce((a, s) => a + (s.potentialSavings || s.excessValue || s.value || 0), 0);

  // Cost by category
  const costByCategory = useMemo(() => {
    const map = {};
    costs.forEach(c => {
      const key = c.category || "Sem categoria";
      map[key] = (map[key] || 0) + (c.total_real_cost || 0);
    });
    return Object.entries(map).map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value).slice(0, 6);
  }, [costs]);

  // Stock status distribution
  const statusDist = useMemo(() => {
    const dist = { Normal: 0, Atenção: 0, Crítico: 0, "Ruptura": 0 };
    parts.forEach(p => {
      const { statusLabel } = calculateStockStatus(p);
      if (statusLabel in dist) dist[statusLabel]++;
      else dist["Normal"]++;
    });
    return Object.entries(dist).map(([label, value]) => ({ label, value }));
  }, [parts]);

  const kpiCards = [
    { label: "Valor em Stock", value: formatMZN(kpis.totalValue), icon: DollarSign, color: "text-emerald-600", bg: "bg-emerald-50" },
    { label: "Total Peças", value: kpis.total, icon: Archive, color: "text-blue-600", bg: "bg-blue-50" },
    { label: "Stock Baixo", value: kpis.lowStock, icon: AlertTriangle, color: kpis.lowStock > 0 ? "text-red-600" : "text-emerald-600", bg: kpis.lowStock > 0 ? "bg-red-50" : "bg-emerald-50" },
    { label: "Peças Críticas", value: kpis.critical, icon: Boxes, color: "text-orange-600", bg: "bg-orange-50" },
    { label: "Sem Movimento", value: kpis.noMovement, icon: Clock, color: "text-slate-600", bg: "bg-slate-100" },
    { label: "Em Trânsito", value: kpis.inTransit, icon: Package, color: "text-cyan-600", bg: "bg-cyan-50" },
    { label: "Custo Mensal", value: formatMZN(kpis.monthCostTotal), icon: TrendingUp, color: "text-purple-600", bg: "bg-purple-50" },
    { label: "Custo Anual", value: formatMZN(kpis.yearCostTotal), icon: TrendingDown, color: "text-indigo-600", bg: "bg-indigo-50" },
  ];

  return (
    <div className="space-y-5">
      {/* KPI Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {kpiCards.map(({ label, value, icon: Icon, color, bg }) => (
          <div key={label} className={cn("rounded-xl border border-slate-100 p-3 flex items-center gap-2.5", bg)}>
            <Icon className={cn("w-5 h-5 flex-shrink-0", color)} />
            <div className="min-w-0">
              <p className="text-slate-800 font-bold text-sm leading-tight truncate">{value}</p>
              <p className="text-slate-500 text-[11px] mt-0.5">{label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Alerts + Savings summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="rounded-xl border border-red-100 bg-red-50 p-4">
          <div className="flex items-center gap-2 mb-2">
            <AlertTriangle className="w-4 h-4 text-red-500" />
            <p className="text-sm font-bold text-red-700">Anomalias Detectadas</p>
          </div>
          <p className="text-2xl font-bold text-red-800">{anomalies.length}</p>
          <p className="text-xs text-red-600 mt-1">{anomalies.filter(a => a.severity === "critica").length} críticas, {anomalies.filter(a => a.severity === "alta").length} altas</p>
        </div>
        <div className="rounded-xl border border-green-100 bg-green-50 p-4">
          <div className="flex items-center gap-2 mb-2">
            <PiggyBank className="w-4 h-4 text-green-600" />
            <p className="text-sm font-bold text-green-700">Oportunidades de Economia</p>
          </div>
          <p className="text-2xl font-bold text-green-800">{formatMZN(totalSavings)}</p>
          <p className="text-xs text-green-600 mt-1">{savings.length} oportunidades identificadas</p>
        </div>
        <div className="rounded-xl border border-amber-100 bg-amber-50 p-4">
          <div className="flex items-center gap-2 mb-2">
            <Clock className="w-4 h-4 text-amber-500" />
            <p className="text-sm font-bold text-amber-700">Compras Pendentes</p>
          </div>
          <p className="text-2xl font-bold text-amber-800">{kpis.pendingPurchases}</p>
          <p className="text-xs text-amber-600 mt-1">Aguardando aprovação/cotação</p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Cost by category */}
        <div className="rounded-xl border border-slate-100 p-4">
          <h3 className="text-sm font-bold text-slate-700 mb-3">Custo por Categoria</h3>
          {costByCategory.length === 0 ? (
            <p className="text-slate-400 text-sm text-center py-8">Sem dados de custo</p>
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={costByCategory} layout="vertical" margin={{ left: 10, right: 10 }}>
                <XAxis type="number" tick={{ fontSize: 10 }} />
                <YAxis type="category" dataKey="label" tick={{ fontSize: 10 }} width={80} />
                <Tooltip formatter={(v) => formatMZN(v)} contentStyle={{ fontSize: 12 }} />
                <Bar dataKey="value" fill="#3b82f6" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Stock status distribution */}
        <div className="rounded-xl border border-slate-100 p-4">
          <h3 className="text-sm font-bold text-slate-700 mb-3">Estado do Stock</h3>
          <ResponsiveContainer width="100%" height={200}>
            <PieChart>
              <Pie data={statusDist} dataKey="value" nameKey="label" cx="50%" cy="50%" outerRadius={70} label={({ label, value }) => `${label}: ${value}`} labelLine={false} fontSize={10}>
                {statusDist.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
              </Pie>
              <Tooltip contentStyle={{ fontSize: 12 }} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Top anomalies */}
      <div className="rounded-xl border border-slate-100 p-4">
        <h3 className="text-sm font-bold text-slate-700 mb-3">Alertas Recentes</h3>
        {anomalies.length === 0 ? (
          <p className="text-slate-400 text-sm text-center py-4">Nenhuma anomalia detectada 🎉</p>
        ) : (
          <div className="space-y-2">
            {anomalies.slice(0, 5).map((a, i) => (
              <div key={i} className="flex items-center gap-3 p-2.5 rounded-lg bg-slate-50">
                <div className={cn("w-2 h-2 rounded-full flex-shrink-0",
                  a.severity === "critica" ? "bg-red-500" : a.severity === "alta" ? "bg-orange-500" : a.severity === "media" ? "bg-yellow-500" : "bg-slate-400")} />
                <p className="text-sm text-slate-700 flex-1">{a.message}</p>
              </div>
            ))}
            {anomalies.length > 5 && (
              <button onClick={() => setActiveTab?.("alerts")} className="text-xs text-blue-600 hover:underline mt-2">
                Ver todos os {anomalies.length} alertas →
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}