import { useState, useEffect, useMemo, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Plus, Search, ArrowLeftRight, Loader2, Package, AlertTriangle,
  TrendingUp, TrendingDown, Archive, Bell, BellRing, Zap,
  ArrowUpCircle, ArrowDownCircle, RefreshCw, MapPin
} from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from "recharts";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { pt } from "date-fns/locale";
import PartForm from "@/components/parts/PartForm";
import MovementDialog from "@/components/parts/MovementDialog";
import StockLevelBar from "@/components/stock/StockLevelBar";
import AlertConfigDialog from "@/components/stock/AlertConfigDialog";

const CORRIDOR_COLORS = {
  Norte:  "bg-blue-100 text-blue-700",
  Centro: "bg-purple-100 text-purple-700",
  Sul:    "bg-orange-100 text-orange-700",
};

const TABS = [
  { key: "grid",    label: "Inventário",  icon: Package },
  { key: "table",   label: "Tabela",      icon: Archive },
  { key: "chart",   label: "Gráfico",     icon: TrendingUp },
  { key: "alerts",  label: "Alertas",     icon: BellRing },
];

export default function StockComponents() {
  const [activeTab, setActiveTab]       = useState("grid");
  const [search, setSearch]             = useState("");
  const [corridorFilter, setCorridorFilter] = useState("all");
  const [typeFilter, setTypeFilter]     = useState("all");
  const [stockFilter, setStockFilter]   = useState("all");
  const [formOpen, setFormOpen]         = useState(false);
  const [selectedPart, setSelectedPart] = useState(null);
  const [movOpen, setMovOpen]           = useState(false);
  const [movPreset, setMovPreset]       = useState(null);
  const [alertPart, setAlertPart]       = useState(null);
  const [liveIndicator, setLiveIndicator] = useState(false);
  const queryClient = useQueryClient();

  // ── Data ──────────────────────────────────────────────────────────────────
  const { data: parts = [], isLoading } = useQuery({
    queryKey: ["parts"],
    queryFn: () => base44.entities.Part.list(),
  });

  const { data: movements = [] } = useQuery({
    queryKey: ["partMovements"],
    queryFn: () => base44.entities.PartMovement.list("-date", 100),
  });

  const { data: equipment = [] } = useQuery({
    queryKey: ["equipment"],
    queryFn: () => base44.entities.Equipment.list(),
  });

  // ── Real-time subscription ─────────────────────────────────────────────────
  useEffect(() => {
    const unsub = base44.entities.Part.subscribe((event) => {
      queryClient.invalidateQueries({ queryKey: ["parts"] });
      setLiveIndicator(true);
      setTimeout(() => setLiveIndicator(false), 1500);
      if (event.type === "update") {
        const p = event.data;
        const isLow = (p.current_stock ?? 0) <= (p.min_stock ?? 0) && (p.min_stock ?? 0) > 0;
        if (isLow) toast.warning(`⚠️ Stock crítico: "${p.name}" — ${p.current_stock} un.`, { duration: 6000 });
      }
    });
    return unsub;
  }, [queryClient]);

  useEffect(() => {
    const unsub = base44.entities.PartMovement.subscribe(() => {
      queryClient.invalidateQueries({ queryKey: ["partMovements"] });
    });
    return unsub;
  }, [queryClient]);

  // ── Mutations ──────────────────────────────────────────────────────────────
  const createMutation = useMutation({
    mutationFn: (data) => base44.entities.Part.create(data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["parts"] }); setFormOpen(false); toast.success("Peça registada!"); },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.Part.update(id, data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["parts"] }); setFormOpen(false); setSelectedPart(null); toast.success("Peça actualizada!"); },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Part.delete(id),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["parts"] }); toast.success("Peça eliminada!"); },
  });

  const movMutation = useMutation({
    mutationFn: async (data) => {
      await base44.entities.PartMovement.create(data);
      const part = parts.find(p => p.id === data.part_id);
      const newStock = data.movement_type === "entrada"
        ? (part.current_stock || 0) + data.quantity
        : Math.max(0, (part.current_stock || 0) - data.quantity);
      await base44.entities.Part.update(data.part_id, { current_stock: newStock });
      return { part, newStock };
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["parts"] });
      queryClient.invalidateQueries({ queryKey: ["partMovements"] });
      setMovOpen(false); setMovPreset(null);
      toast.success("Movimentação registada!");
      if (res.newStock <= (res.part.min_stock || 0) && (res.part.min_stock || 0) > 0) {
        toast.warning(`⚠️ Stock baixo: "${res.part.name}" — ${res.newStock} un.`, { duration: 8000 });
      }
    },
    onError: (e) => toast.error(e.message || "Erro ao registar movimentação"),
  });

  const alertMutation = useMutation({
    mutationFn: ({ id, min_stock }) => base44.entities.Part.update(id, { min_stock }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["parts"] });
      setAlertPart(null);
      toast.success("Alerta configurado!");
    },
  });

  // ── Derived data ──────────────────────────────────────────────────────────
  const filtered = useMemo(() => parts.filter(p => {
    const matchSearch = p.name?.toLowerCase().includes(search.toLowerCase()) || p.code?.toLowerCase().includes(search.toLowerCase());
    const matchCorridor = corridorFilter === "all" || p.corridor === corridorFilter;
    const matchType = typeFilter === "all" || p.material_type === typeFilter;
    const isLow = (p.current_stock ?? 0) <= (p.min_stock ?? 0) && (p.min_stock ?? 0) > 0;
    const matchStock = stockFilter === "all" || (stockFilter === "low" && isLow) || (stockFilter === "ok" && !isLow);
    return matchSearch && matchCorridor && matchType && matchStock;
  }), [parts, search, corridorFilter, typeFilter, stockFilter]);

  const kpis = useMemo(() => ({
    total: parts.length,
    lowStock: parts.filter(p => (p.current_stock ?? 0) <= (p.min_stock ?? 0) && (p.min_stock ?? 0) > 0).length,
    totalUnits: parts.reduce((a, p) => a + (p.current_stock || 0), 0),
    totalValue: parts.reduce((a, p) => a + (p.cost || 0) * (p.current_stock || 0), 0),
    recentOut: movements.filter(m => {
      const d = new Date(m.date);
      return m.movement_type === "saida" && d >= new Date(Date.now() - 7 * 86400000);
    }).length,
  }), [parts, movements]);

  const chartData = useMemo(() =>
    [...filtered]
      .sort((a, b) => (b.current_stock || 0) - (a.current_stock || 0))
      .slice(0, 15)
      .map(p => ({
        name: p.name.length > 14 ? p.name.slice(0, 14) + "…" : p.name,
        stock: p.current_stock || 0,
        min: p.min_stock || 0,
        isLow: (p.current_stock ?? 0) <= (p.min_stock ?? 0) && (p.min_stock ?? 0) > 0,
      })),
    [filtered]
  );

  const alertParts = useMemo(() =>
    parts.filter(p => (p.min_stock ?? 0) > 0).sort((a, b) => {
      const aLow = (a.current_stock ?? 0) <= (a.min_stock ?? 0);
      const bLow = (b.current_stock ?? 0) <= (b.min_stock ?? 0);
      if (aLow && !bLow) return -1;
      if (!aLow && bLow) return 1;
      return 0;
    }),
    [parts]
  );

  const recentMovements = useMemo(() =>
    [...movements].slice(0, 20),
    [movements]
  );

  return (
    <div className="min-h-screen bg-transparent">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-5">

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <div>
              <h1 className="text-2xl font-bold text-white drop-shadow flex items-center gap-2">
                Stock de Componentes
                <span className={cn("inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full transition-all duration-300",
                  liveIndicator ? "bg-emerald-400 text-white animate-pulse" : "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                )}>
                  <Zap className="w-3 h-3" />LIVE
                </span>
              </h1>
              <p className="text-slate-300 text-sm mt-0.5">Inventário em tempo real · {parts.length} itens</p>
            </div>
          </div>
          <div className="flex gap-2 flex-wrap">
            <Button variant="outline" onClick={() => { setMovPreset(null); setMovOpen(true); }}
              className="bg-white/10 border-white/20 text-white hover:bg-white/20 text-sm">
              <ArrowLeftRight className="w-4 h-4 mr-2" />Movimentação
            </Button>
            <Button onClick={() => { setSelectedPart(null); setFormOpen(true); }}
              className="bg-blue-600 hover:bg-blue-700 text-sm">
              <Plus className="w-4 h-4 mr-2" />Nova Peça
            </Button>
          </div>
        </div>

        {/* KPIs */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {[
            { label: "Total Itens",    value: kpis.total,                       icon: Archive,       color: "text-blue-300",    bg: "bg-blue-500/15" },
            { label: "Stock Crítico",  value: kpis.lowStock,                    icon: AlertTriangle, color: kpis.lowStock > 0 ? "text-red-300" : "text-emerald-300", bg: kpis.lowStock > 0 ? "bg-red-500/20" : "bg-emerald-500/15" },
            { label: "Unidades",       value: kpis.totalUnits,                  icon: Package,       color: "text-cyan-300",    bg: "bg-cyan-500/15" },
            { label: "Valor em Stock", value: `${kpis.totalValue.toFixed(0)} MZN`, icon: TrendingUp, color: "text-emerald-300", bg: "bg-emerald-500/15" },
            { label: "Saídas (7d)",    value: kpis.recentOut,                   icon: TrendingDown,  color: "text-purple-300",  bg: "bg-purple-500/15" },
          ].map(({ label, value, icon: Icon, color, bg }) => (
            <div key={label} className={cn("rounded-2xl border border-white/10 p-4 flex items-center gap-3", bg)}>
              <Icon className={cn("w-5 h-5 flex-shrink-0", color)} />
              <div>
                <p className="text-white font-bold text-lg leading-none">{value}</p>
                <p className="text-slate-400 text-xs mt-0.5">{label}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Low stock banner */}
        {kpis.lowStock > 0 && (
          <div className="bg-red-500/15 border border-red-400/30 rounded-2xl px-4 py-3 flex items-center gap-3">
            <AlertTriangle className="w-4 h-4 text-red-300 flex-shrink-0" />
            <p className="text-red-200 text-sm">
              <strong>{kpis.lowStock}</strong> peça(s) com stock abaixo do nível mínimo configurado.
              {" "}<button className="underline underline-offset-2 text-red-300" onClick={() => { setStockFilter("low"); setActiveTab("table"); }}>Ver críticas</button>
            </p>
          </div>
        )}

        {/* Tabs */}
        <div className="flex gap-1 bg-white/10 rounded-xl p-1 border border-white/10 w-fit flex-wrap">
          {TABS.map(tab => (
            <button key={tab.key} onClick={() => setActiveTab(tab.key)}
              className={cn("flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all",
                activeTab === tab.key ? "bg-white text-slate-900 shadow-sm" : "text-slate-300 hover:text-white"
              )}>
              <tab.icon className="w-3.5 h-3.5" />{tab.label}
              {tab.key === "alerts" && kpis.lowStock > 0 && (
                <span className="bg-red-500 text-white text-xs rounded-full px-1.5 py-0.5 leading-none">{kpis.lowStock}</span>
              )}
            </button>
          ))}
        </div>

        {/* ── Filters (shared) ── */}
        {(activeTab === "grid" || activeTab === "table") && (
          <div className="bg-white/10 backdrop-blur-sm rounded-2xl border border-white/10 p-4 flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <Input placeholder="Buscar por nome ou código..." value={search} onChange={e => setSearch(e.target.value)} className="pl-10 bg-white/80" />
            </div>
            <Select value={corridorFilter} onValueChange={setCorridorFilter}>
              <SelectTrigger className="w-36 bg-white/80"><SelectValue placeholder="Corredor" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                <SelectItem value="Norte">Norte</SelectItem>
                <SelectItem value="Centro">Centro</SelectItem>
                <SelectItem value="Sul">Sul</SelectItem>
              </SelectContent>
            </Select>
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className="w-36 bg-white/80"><SelectValue placeholder="Tipo" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                <SelectItem value="peca">Peças</SelectItem>
                <SelectItem value="consumivel">Consumíveis</SelectItem>
              </SelectContent>
            </Select>
            <Select value={stockFilter} onValueChange={setStockFilter}>
              <SelectTrigger className="w-40 bg-white/80"><SelectValue placeholder="Stock" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                <SelectItem value="low">Stock Crítico</SelectItem>
                <SelectItem value="ok">Stock OK</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}

        {/* ── GRID TAB ── */}
        {activeTab === "grid" && (
          isLoading ? (
            <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-blue-400" /></div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-20">
              <Package className="w-12 h-12 text-slate-500 mx-auto mb-3" />
              <p className="text-slate-400">Nenhuma peça encontrada</p>
              <Button onClick={() => setFormOpen(true)} className="mt-4 bg-blue-600 hover:bg-blue-700">
                <Plus className="w-4 h-4 mr-2" />Registar Peça
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {filtered.map(part => {
                const stock = part.current_stock ?? 0;
                const isLow = stock <= (part.min_stock ?? 0) && (part.min_stock ?? 0) > 0;
                return (
                  <div key={part.id} className={cn(
                    "bg-white rounded-2xl shadow-sm hover:shadow-md transition-all border flex flex-col",
                    isLow ? "border-orange-200" : "border-slate-100"
                  )}>
                    <div className="p-4 flex-1">
                      {/* Header */}
                      <div className="flex items-start justify-between mb-3 gap-2">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <div className={cn("w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5", isLow ? "bg-orange-50" : "bg-slate-50")}>
                            <Package className={cn("w-4 h-4", isLow ? "text-orange-500" : "text-slate-400")} />
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 text-sm leading-tight">{part.name}</p>
                            <p className="text-xs text-slate-400 font-mono mt-0.5">{part.code}</p>
                          </div>
                        </div>
                        <button
                          onClick={() => setAlertPart(part)}
                          className={cn("flex-shrink-0 p-1.5 rounded-lg transition-colors",
                            (part.min_stock ?? 0) > 0 ? "text-amber-500 bg-amber-50 hover:bg-amber-100" : "text-slate-300 hover:text-amber-400 hover:bg-amber-50"
                          )}
                          title="Configurar alerta"
                        >
                          <Bell className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {/* Badges */}
                      <div className="flex flex-wrap gap-1.5 mb-3">
                        <Badge className={part.material_type === "consumivel" ? "bg-amber-100 text-amber-700 text-xs" : "bg-blue-100 text-blue-700 text-xs"}>
                          {part.material_type === "consumivel" ? "Consumível" : "Peça"}
                        </Badge>
                        {part.corridor && (
                          <Badge className={cn("text-xs", CORRIDOR_COLORS[part.corridor] || "bg-slate-100 text-slate-600")}>
                            <MapPin className="w-2.5 h-2.5 mr-0.5" />{part.corridor}
                          </Badge>
                        )}
                        {isLow && (
                          <Badge className="bg-red-100 text-red-600 text-xs">
                            <AlertTriangle className="w-2.5 h-2.5 mr-0.5" />Crítico
                          </Badge>
                        )}
                      </div>

                      {/* Stock bar */}
                      <StockLevelBar part={part} />

                      {/* Cost */}
                      {part.cost > 0 && (
                        <p className="text-xs text-emerald-600 font-semibold mt-2">{Number(part.cost).toFixed(2)} MZN/un.</p>
                      )}
                    </div>

                    {/* Actions */}
                    <div className="px-4 pb-4 flex gap-2 border-t border-slate-100 pt-3">
                      <Button size="sm" variant="outline" className="flex-1 h-7 text-xs text-emerald-700 border-emerald-200 hover:bg-emerald-50"
                        onClick={() => { setMovPreset({ part, type: "entrada" }); setMovOpen(true); }}>
                        <ArrowUpCircle className="w-3 h-3 mr-1" />Entrada
                      </Button>
                      <Button size="sm" variant="outline" className="flex-1 h-7 text-xs text-orange-700 border-orange-200 hover:bg-orange-50"
                        onClick={() => { setMovPreset({ part, type: "saida" }); setMovOpen(true); }}
                        disabled={stock === 0}>
                        <ArrowDownCircle className="w-3 h-3 mr-1" />Saída
                      </Button>
                      <Button size="sm" variant="ghost" className="h-7 text-xs text-slate-500 px-2"
                        onClick={() => { setSelectedPart(part); setFormOpen(true); }}>
                        Editar
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        )}

        {/* ── TABLE TAB ── */}
        {activeTab === "table" && (
          <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-100">
                    <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wide px-4 py-3">Peça</th>
                    <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wide px-4 py-3">Código</th>
                    <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wide px-4 py-3">Tipo</th>
                    <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wide px-4 py-3">Corredor</th>
                    <th className="text-center text-xs font-semibold text-slate-500 uppercase tracking-wide px-4 py-3">Stock</th>
                    <th className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wide px-4 py-3 min-w-[160px]">Nível</th>
                    <th className="text-right text-xs font-semibold text-slate-500 uppercase tracking-wide px-4 py-3">Custo/un.</th>
                    <th className="text-center text-xs font-semibold text-slate-500 uppercase tracking-wide px-4 py-3">Acções</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {filtered.map(part => {
                    const stock = part.current_stock ?? 0;
                    const isLow = stock <= (part.min_stock ?? 0) && (part.min_stock ?? 0) > 0;
                    return (
                      <tr key={part.id} className={cn("hover:bg-slate-50/50 transition-colors", isLow && "bg-orange-50/30")}>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            {isLow && <AlertTriangle className="w-3.5 h-3.5 text-orange-500 flex-shrink-0" />}
                            <span className="font-medium text-slate-800">{part.name}</span>
                          </div>
                          {part.supplier && <p className="text-xs text-slate-400">{part.supplier}</p>}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-500">{part.code}</td>
                        <td className="px-4 py-3">
                          <Badge className={part.material_type === "consumivel" ? "bg-amber-100 text-amber-700 text-xs" : "bg-blue-100 text-blue-700 text-xs"}>
                            {part.material_type === "consumivel" ? "Consumível" : "Peça"}
                          </Badge>
                        </td>
                        <td className="px-4 py-3">
                          {part.corridor && (
                            <Badge className={cn("text-xs", CORRIDOR_COLORS[part.corridor] || "")}>
                              {part.corridor}
                            </Badge>
                          )}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span className={cn("font-bold tabular-nums", stock === 0 ? "text-red-600" : isLow ? "text-orange-600" : "text-slate-800")}>
                            {stock}
                          </span>
                          <span className="text-slate-400 text-xs"> / {part.min_stock ?? 0}</span>
                        </td>
                        <td className="px-4 py-3">
                          <StockLevelBar part={part} compact />
                        </td>
                        <td className="px-4 py-3 text-right text-xs text-slate-500">
                          {part.cost > 0 ? `${Number(part.cost).toFixed(2)} MZN` : "—"}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-center gap-1">
                            <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-emerald-600"
                              onClick={() => { setMovPreset({ part, type: "entrada" }); setMovOpen(true); }}>
                              <ArrowUpCircle className="w-3.5 h-3.5" />
                            </Button>
                            <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-orange-500"
                              onClick={() => { setMovPreset({ part, type: "saida" }); setMovOpen(true); }}
                              disabled={stock === 0}>
                              <ArrowDownCircle className="w-3.5 h-3.5" />
                            </Button>
                            <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-amber-500"
                              onClick={() => setAlertPart(part)}>
                              <Bell className="w-3.5 h-3.5" />
                            </Button>
                            <Button size="sm" variant="ghost" className="h-7 text-xs text-slate-500 px-2"
                              onClick={() => { setSelectedPart(part); setFormOpen(true); }}>
                              Editar
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {filtered.length === 0 && (
                <div className="text-center py-16 text-slate-400">
                  <Package className="w-10 h-10 mx-auto mb-3 opacity-30" />
                  <p>Nenhuma peça encontrada</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── CHART TAB ── */}
        {activeTab === "chart" && (
          <div className="space-y-5">
            <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5">
              <h3 className="font-semibold text-slate-800 mb-1 text-sm">Nível de Stock por Componente</h3>
              <p className="text-xs text-slate-400 mb-5">Top 15 componentes · Vermelho = abaixo do mínimo</p>
              <ResponsiveContainer width="100%" height={320}>
                <BarChart data={chartData} layout="vertical" margin={{ left: 0, right: 20, top: 5, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 11, fill: "#94a3b8" }} />
                  <YAxis type="category" dataKey="name" tick={{ fontSize: 11, fill: "#475569" }} width={120} />
                  <Tooltip
                    contentStyle={{ fontSize: 12, borderRadius: 8, border: "1px solid #e2e8f0" }}
                    formatter={(v, name) => [v, name === "stock" ? "Stock actual" : "Mínimo"]}
                  />
                  <Bar dataKey="stock" name="Stock" radius={[0, 4, 4, 0]}>
                    {chartData.map((entry, i) => (
                      <Cell key={i} fill={entry.isLow ? "#f97316" : "#3b82f6"} />
                    ))}
                  </Bar>
                  <Bar dataKey="min" name="Mínimo" fill="#e2e8f0" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Recent movements mini-feed */}
            <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5">
              <h3 className="font-semibold text-slate-800 mb-4 text-sm">Últimas Movimentações</h3>
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {recentMovements.length === 0 ? (
                  <p className="text-slate-400 text-sm text-center py-6">Nenhuma movimentação registada</p>
                ) : recentMovements.map(mv => {
                  const part = parts.find(p => p.id === mv.part_id);
                  const isEntrada = mv.movement_type === "entrada";
                  return (
                    <div key={mv.id} className="flex items-center gap-3 px-3 py-2 rounded-xl bg-slate-50">
                      <div className={cn("w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0", isEntrada ? "bg-emerald-100" : "bg-orange-100")}>
                        {isEntrada ? <ArrowUpCircle className="w-4 h-4 text-emerald-600" /> : <ArrowDownCircle className="w-4 h-4 text-orange-500" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-slate-700 truncate">{part?.name || "—"}</p>
                        {mv.reason && <p className="text-xs text-slate-400 truncate">{mv.reason}</p>}
                      </div>
                      <div className="text-right flex-shrink-0">
                        <p className={cn("text-sm font-bold", isEntrada ? "text-emerald-600" : "text-orange-500")}>
                          {isEntrada ? "+" : "−"}{mv.quantity}
                        </p>
                        {mv.date && <p className="text-xs text-slate-400">{format(new Date(mv.date), "dd/MM", { locale: pt })}</p>}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ── ALERTS TAB ── */}
        {activeTab === "alerts" && (
          <div className="space-y-4">
            <div className="bg-white/10 backdrop-blur-sm rounded-2xl border border-white/10 p-4">
              <p className="text-slate-200 text-sm flex items-center gap-2">
                <Bell className="w-4 h-4 text-amber-400" />
                Configure o nível mínimo de cada peça. Quando o stock atingir esse valor, um alerta será emitido automaticamente.
              </p>
            </div>

            {/* Critical items */}
            {kpis.lowStock > 0 && (
              <div>
                <h3 className="text-white font-semibold mb-3 text-sm flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-400" />Itens Críticos ({kpis.lowStock})
                </h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  {parts.filter(p => (p.current_stock ?? 0) <= (p.min_stock ?? 0) && (p.min_stock ?? 0) > 0).map(part => (
                    <div key={part.id} className="bg-red-500/10 border border-red-400/30 rounded-2xl p-4 flex items-center gap-3">
                      <AlertTriangle className="w-5 h-5 text-red-400 flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-white text-sm truncate">{part.name}</p>
                        <p className="text-xs text-red-300">Stock: {part.current_stock} · Mínimo: {part.min_stock}</p>
                      </div>
                      <Button size="sm" onClick={() => { setMovPreset({ part, type: "entrada" }); setMovOpen(true); }}
                        className="bg-emerald-600 hover:bg-emerald-700 text-xs flex-shrink-0">
                        <ArrowUpCircle className="w-3 h-3 mr-1" />Repor
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* All alert configs */}
            <h3 className="text-white font-semibold text-sm mt-4 flex items-center gap-2">
              <Bell className="w-4 h-4 text-amber-400" />Todos os Alertas Configurados ({alertParts.length})
            </h3>
            {alertParts.length === 0 ? (
              <div className="bg-white/10 rounded-2xl border border-white/10 p-8 text-center">
                <Bell className="w-10 h-10 text-slate-500 mx-auto mb-3" />
                <p className="text-slate-400 text-sm">Nenhum alerta configurado ainda.</p>
                <p className="text-slate-500 text-xs mt-1">Clique no ícone 🔔 em qualquer peça para definir o stock mínimo.</p>
              </div>
            ) : (
              <div className="space-y-2">
                {alertParts.map(part => {
                  const isLow = (part.current_stock ?? 0) <= (part.min_stock ?? 0);
                  return (
                    <div key={part.id} className={cn(
                      "bg-white rounded-2xl shadow-sm border p-4 flex items-center gap-4",
                      isLow ? "border-red-200" : "border-slate-100"
                    )}>
                      <div className={cn("w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0",
                        isLow ? "bg-red-50" : "bg-amber-50"
                      )}>
                        {isLow ? <AlertTriangle className="w-4 h-4 text-red-500" /> : <Bell className="w-4 h-4 text-amber-500" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-semibold text-slate-800 text-sm">{part.name}</p>
                          {part.corridor && <Badge className={cn("text-xs", CORRIDOR_COLORS[part.corridor] || "")}>{part.corridor}</Badge>}
                          {isLow && <Badge className="bg-red-100 text-red-600 text-xs">CRÍTICO</Badge>}
                        </div>
                        <div className="mt-2 max-w-xs">
                          <StockLevelBar part={part} compact />
                        </div>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <p className="text-xs text-slate-400">Mínimo</p>
                        <p className="text-xl font-bold text-slate-800">{part.min_stock}</p>
                      </div>
                      <Button size="sm" variant="outline" onClick={() => setAlertPart(part)} className="text-xs">
                        <Bell className="w-3 h-3 mr-1" />Editar
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Parts without alerts */}
            {parts.filter(p => (p.min_stock ?? 0) === 0).length > 0 && (
              <div>
                <h3 className="text-slate-400 font-medium text-xs mt-4 mb-2 uppercase tracking-wide">
                  Sem alerta configurado ({parts.filter(p => (p.min_stock ?? 0) === 0).length} itens)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {parts.filter(p => (p.min_stock ?? 0) === 0).map(part => (
                    <button key={part.id} onClick={() => setAlertPart(part)}
                      className="bg-white/5 border border-white/10 rounded-xl p-3 text-left hover:bg-white/10 transition-colors flex items-center gap-3">
                      <Bell className="w-4 h-4 text-slate-500 flex-shrink-0" />
                      <div className="min-w-0">
                        <p className="text-sm text-slate-300 truncate">{part.name}</p>
                        <p className="text-xs text-slate-500 font-mono">{part.code}</p>
                      </div>
                      <span className="text-xs text-blue-400 ml-auto flex-shrink-0">+ Alerta</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── Dialogs ── */}
        <PartForm
          part={selectedPart}
          open={formOpen}
          onClose={() => { setFormOpen(false); setSelectedPart(null); }}
          onSubmit={data => selectedPart ? updateMutation.mutate({ id: selectedPart.id, data }) : createMutation.mutate(data)}
          isLoading={createMutation.isPending || updateMutation.isPending}
        />

        <MovementDialog
          open={movOpen}
          onClose={() => { setMovOpen(false); setMovPreset(null); }}
          onSubmit={data => movMutation.mutate(data)}
          isLoading={movMutation.isPending}
          parts={parts}
          equipment={equipment}
          preset={movPreset}
        />

        <AlertConfigDialog
          open={!!alertPart}
          onClose={() => setAlertPart(null)}
          part={alertPart}
          onSave={(id, min_stock) => alertMutation.mutate({ id, min_stock })}
          isSaving={alertMutation.isPending}
        />
      </div>
    </div>
  );
}