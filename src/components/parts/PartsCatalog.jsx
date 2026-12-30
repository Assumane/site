import { useState, useMemo } from "react";
import { Search, Plus, Package, Edit2, Trash2, ArrowLeftRight, Mail } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { calculateStockStatus, formatMZN, calculateRecommendedPurchase } from "@/lib/partsIntelligence";

const STATUS_BADGE = {
  normal: "bg-emerald-100 text-emerald-700",
  warning: "bg-yellow-100 text-yellow-700",
  critical: "bg-orange-100 text-orange-700",
  rupture: "bg-red-100 text-red-700",
};

export default function PartsCatalog({ parts, onEdit, onDelete, onMovement, onRFQ, onNew }) {
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selected, setSelected] = useState(null);

  const categories = useMemo(() => [...new Set(parts.map(p => p.category).filter(Boolean))], [parts]);

  const filtered = useMemo(() => parts.filter(p => {
    const matchSearch = p.name?.toLowerCase().includes(search.toLowerCase()) || p.code?.toLowerCase().includes(search.toLowerCase()) || p.manufacturer_code?.toLowerCase().includes(search.toLowerCase());
    const matchCat = categoryFilter === "all" || p.category === categoryFilter;
    const { status } = calculateStockStatus(p);
    const matchStatus = statusFilter === "all" || status === statusFilter;
    return matchSearch && matchCat && matchStatus;
  }), [parts, search, categoryFilter, statusFilter]);

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <Input placeholder="Buscar por nome, código ou código de fabricante..." value={search} onChange={e => setSearch(e.target.value)} className="pl-10" />
        </div>
        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
          <SelectTrigger className="w-full sm:w-44"><SelectValue placeholder="Categoria" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas as categorias</SelectItem>
            {categories.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full sm:w-40"><SelectValue placeholder="Estado" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os estados</SelectItem>
            <SelectItem value="normal">Normal</SelectItem>
            <SelectItem value="warning">Atenção</SelectItem>
            <SelectItem value="critical">Crítico</SelectItem>
            <SelectItem value="rupture">Ruptura</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Grid */}
      {filtered.length === 0 ? (
        <div className="text-center py-16">
          <Package className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="text-slate-500 text-sm">Nenhhuma peça encontrada</p>
          <button onClick={onNew} className="mt-3 text-sm text-blue-600 hover:underline">Registar nova peça</button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {filtered.map(part => {
            const { status, statusLabel, ruptureForecastMonths } = calculateStockStatus(part);
            const { recommended, recommendedDate } = calculateRecommendedPurchase(part);
            const stockValue = (part.avg_price || part.cost || 0) * (part.current_stock || 0);
            return (
              <div key={part.id} className="rounded-xl border border-slate-100 bg-white p-3 hover:shadow-md transition-shadow cursor-pointer" onClick={() => setSelected(part)}>
                <div className="flex items-start justify-between mb-2">
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-sm text-slate-800 truncate">{part.name}</p>
                    <p className="text-xs text-slate-400">{part.code} {part.manufacturer_code && `· ${part.manufacturer_code}`}</p>
                  </div>
                  <span className={cn("text-[10px] font-bold px-2 py-0.5 rounded-full flex-shrink-0", STATUS_BADGE[status])}>{statusLabel}</span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs mb-2">
                  <div>
                    <p className="text-slate-400">Stock</p>
                    <p className="font-bold text-slate-700">{part.current_stock || 0} {part.unit || "un"}</p>
                  </div>
                  <div>
                    <p className="text-slate-400">Mínimo</p>
                    <p className="font-bold text-slate-700">{part.min_stock || 0}</p>
                  </div>
                  <div>
                    <p className="text-slate-400">Valor</p>
                    <p className="font-bold text-slate-700">{formatMZN(stockValue)}</p>
                  </div>
                  <div>
                    <p className="text-slate-400">Ruptura</p>
                    <p className="font-bold text-slate-700">{ruptureForecastMonths != null ? `${ruptureForecastMonths.toFixed(1)} meses` : "—"}</p>
                  </div>
                </div>
                {part.category && <p className="text-[10px] text-slate-400 mb-2">Categoria: {part.category}</p>}
                <div className="flex gap-1 pt-2 border-t border-slate-100" onClick={e => e.stopPropagation()}>
                  <button onClick={() => onEdit(part)} className="flex-1 text-xs py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center gap-1"><Edit2 className="w-3 h-3" />Editar</button>
                  <button onClick={() => onMovement(part, "saida")} className="flex-1 text-xs py-1.5 rounded-lg bg-blue-100 hover:bg-blue-200 text-blue-600 flex items-center justify-center gap-1"><ArrowLeftRight className="w-3 h-3" />Mov</button>
                  <button onClick={() => onRFQ(part)} className="px-2 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-600"><Mail className="w-3 h-3" /></button>
                  <button onClick={() => onDelete(part.id)} className="px-2 py-1.5 rounded-lg bg-red-100 hover:bg-red-200 text-red-600"><Trash2 className="w-3 h-3" /></button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Detail drawer */}
      {selected && <PartDetailDrawer part={selected} onClose={() => setSelected(null)} onEdit={onEdit} onMovement={onMovement} />}
    </div>
  );
}

function PartDetailDrawer({ part, onClose, onEdit, onMovement }) {
  const { statusLabel, ruptureForecastMonths } = calculateStockStatus(part);
  const { recommended, recommendedDate } = calculateRecommendedPurchase(part);
  const stockValue = (part.avg_price || part.cost || 0) * (part.current_stock || 0);

  return (
    <div className="fixed inset-0 z-50 flex justify-end" onClick={onClose}>
      <div className="absolute inset-0 bg-black/40" />
      <div className="relative w-full max-w-md bg-white shadow-2xl overflow-y-auto" onClick={e => e.stopPropagation()}>
        <div className="sticky top-0 bg-white border-b border-slate-100 p-4 flex items-center justify-between">
          <h3 className="font-bold text-slate-800">Ficha da Peça</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 text-xl">✕</button>
        </div>
        <div className="p-4 space-y-4">
          <div>
            <h2 className="text-lg font-bold text-slate-800">{part.name}</h2>
            <p className="text-sm text-slate-500">{part.code} {part.manufacturer_code && `· Fab: ${part.manufacturer_code}`}</p>
          </div>
          {part.description && <p className="text-sm text-slate-600 bg-slate-50 p-3 rounded-lg">{part.description}</p>}

          <div className="grid grid-cols-2 gap-3">
            <Field label="Categoria" value={part.category} />
            <Field label="Subcategoria" value={part.subcategory} />
            <Field label="Marca" value={part.brand} />
            <Field label="Modelo" value={part.model} />
            <Field label="Unidade" value={part.unit || "un"} />
            <Field label="Localização" value={part.location} />
            <Field label="Armazém" value={part.warehouse} />
            <Field label="Corredor" value={part.corridor} />
            <Field label="Lead Time" value={part.lead_time_days ? `${part.lead_time_days} dias` : "—"} />
            <Field label="Criticidade" value={part.criticality} />
          </div>

          <div className="border-t border-slate-100 pt-3">
            <h4 className="text-sm font-bold text-slate-700 mb-2">Stock</h4>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Stock Físico" value={`${part.current_stock || 0} ${part.unit || "un"}`} />
              <Field label="Stock Reservado" value={part.stock_reserved || 0} />
              <Field label="Stock em Trânsito" value={part.stock_in_transit || 0} />
              <Field label="Stock Mínimo" value={part.min_stock || 0} />
              <Field label="Stock Máximo" value={part.max_stock || 0} />
              <Field label="Ponto Reposição" value={part.reorder_point || 0} />
              <Field label="Estado" value={statusLabel} />
              <Field label="Previsão Ruptura" value={ruptureForecastMonths != null ? `${ruptureForecastMonths.toFixed(1)} meses` : "—"} />
            </div>
          </div>

          <div className="border-t border-slate-100 pt-3">
            <h4 className="text-sm font-bold text-slate-700 mb-2">Custos</h4>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Custo Unitário" value={part.cost ? formatMZN(part.cost) : "—"} />
              <Field label="Último Preço" value={part.last_purchase_price ? formatMZN(part.last_purchase_price) : "—"} />
              <Field label="Preço Médio" value={part.avg_price ? formatMZN(part.avg_price) : "—"} />
              <Field label="Menor Histórico" value={part.min_price_historical ? formatMZN(part.min_price_historical) : "—"} />
              <Field label="Maior Histórico" value={part.max_price_historical ? formatMZN(part.max_price_historical) : "—"} />
              <Field label="Custo Acumulado" value={part.total_cost_accumulated ? formatMZN(part.total_cost_accumulated) : "—"} />
              <Field label="Valor em Stock" value={formatMZN(stockValue)} />
              <Field label="Consumo Médio/mês" value={part.avg_consumption || 0} />
            </div>
          </div>

          <div className="border-t border-slate-100 pt-3">
            <h4 className="text-sm font-bold text-slate-700 mb-2">Reposição Inteligente</h4>
            <div className="bg-blue-50 rounded-lg p-3 space-y-1.5">
              <div className="flex justify-between text-sm"><span className="text-slate-500">Qtd. Recomendada:</span><span className="font-bold text-blue-700">{recommended} {part.unit || "un"}</span></div>
              <div className="flex justify-between text-sm"><span className="text-slate-500">Quando:</span><span className="font-bold text-blue-700">{recommendedDate || "—"}</span></div>
            </div>
          </div>

          {part.supplier && (
            <div className="border-t border-slate-100 pt-3">
              <h4 className="text-sm font-bold text-slate-700 mb-2">Fornecedor</h4>
              <Field label="Principal" value={part.supplier} />
              {part.supplier_email && <Field label="Email" value={part.supplier_email} />}
            </div>
          )}

          <div className="flex gap-2 pt-2">
            <button onClick={() => onEdit(part)} className="flex-1 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700">Editar</button>
            <button onClick={() => onMovement(part, "saida")} className="flex-1 py-2 rounded-lg bg-slate-100 text-slate-700 text-sm font-medium hover:bg-slate-200">Saída</button>
            <button onClick={() => onMovement(part, "entrada")} className="flex-1 py-2 rounded-lg bg-emerald-100 text-emerald-700 text-sm font-medium hover:bg-emerald-200">Entrada</button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Field({ label, value }) {
  return (
    <div>
      <p className="text-[10px] text-slate-400 uppercase tracking-wide">{label}</p>
      <p className="text-sm text-slate-700 font-medium">{value || "—"}</p>
    </div>
  );
}