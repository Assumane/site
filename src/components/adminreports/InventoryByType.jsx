import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Building2, Wrench, Package, Boxes, Loader2, ChevronRight, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { useState, useMemo } from "react";
import ItemDetailModal from "./ItemDetailModal";

const COLOR_MAP = {
  cyan: { text: "text-cyan-400", border: "border-cyan-500/30", glow: "shadow-[0_0_20px_-5px_rgba(0,242,255,0.3)]", bg: "bg-cyan-500/10", bar: "bg-cyan-400" },
  emerald: { text: "text-emerald-400", border: "border-emerald-500/30", glow: "shadow-[0_0_20px_-5px_rgba(0,255,136,0.3)]", bg: "bg-emerald-500/10", bar: "bg-emerald-400" },
  orange: { text: "text-orange-400", border: "border-orange-500/30", glow: "shadow-[0_0_20px_-5px_rgba(255,153,0,0.3)]", bg: "bg-orange-500/10", bar: "bg-orange-400" },
};

export default function InventoryByType() {
  const { data: cabins = [], isLoading: lc } = useQuery({ queryKey: ["cabins"], queryFn: () => base44.entities.Cabin.list() });
  const { data: equipment = [], isLoading: le } = useQuery({ queryKey: ["equipment"], queryFn: () => base44.entities.Equipment.list() });
  const { data: parts = [], isLoading: lp } = useQuery({ queryKey: ["parts"], queryFn: () => base44.entities.Part.list() });

  const [activeType, setActiveType] = useState("cabine");
  const [search, setSearch] = useState("");
  const [selectedItem, setSelectedItem] = useState(null);
  const [selectedType, setSelectedType] = useState(null);

  const isLoading = lc || le || lp;

  const data = [
    { key: "cabine", label: "Cabines", icon: Building2, color: "cyan", total: cabins.length, items: cabins, type: "cabin",
      sub: { operacional: cabins.filter(c => c.status === "operacional").length, manutencao: cabins.filter(c => c.status === "em_manutencao").length, inoperacional: cabins.filter(c => c.status === "inoperacional").length } },
    { key: "equipamento", label: "Equipamentos (Selos)", icon: Wrench, color: "emerald", total: equipment.length, items: equipment, type: "equipment",
      sub: { disponivel: equipment.filter(e => e.status === "disponivel").length, manutencao: equipment.filter(e => e.status === "sob-manutencao").length, danificado: equipment.filter(e => e.status === "danificado").length } },
    { key: "material", label: "Materiais / Peças", icon: Package, color: "orange", total: parts.length, items: parts, type: "part",
      sub: { stockTotal: parts.reduce((s, p) => s + (p.current_stock || 0), 0), stockBaixo: parts.filter(p => (p.current_stock || 0) <= (p.min_stock || 0) && p.min_stock > 0).length, critico: parts.filter(p => (p.current_stock || 0) <= (p.reorder_point || 0) && p.reorder_point > 0).length } },
  ];

  const grandTotal = data.reduce((s, d) => s + d.total, 0);

  const activeRow = data.find(d => d.key === activeType);
  const filteredItems = useMemo(() => {
    if (!activeRow) return [];
    const items = activeRow.items;
    if (!search.trim()) return items;
    const q = search.toLowerCase();
    return items.filter(i =>
      (i.name || i.equipment_number || i.code || "").toLowerCase().includes(q) ||
      (i.code || i.qr_code || "").toLowerCase().includes(q) ||
      (i.status || i.part_status || "").toLowerCase().includes(q) ||
      (i.location || i.current_location || "").toLowerCase().includes(q) ||
      (i.corridor || "").toLowerCase().includes(q)
    );
  }, [activeRow, search]);

  const handleItemClick = (item, type) => {
    setSelectedItem(item);
    setSelectedType(type);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="w-6 h-6 animate-spin text-cyan-400" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Type cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {data.map((row) => {
          const c = COLOR_MAP[row.color];
          const pct = grandTotal > 0 ? Math.round((row.total / grandTotal) * 100) : 0;
          const subEntries = Object.entries(row.sub || {});
          const isActive = activeType === row.key;
          return (
            <div
              key={row.key}
              onClick={() => setActiveType(row.key)}
              className={cn("rounded-2xl border p-5 backdrop-blur-md bg-[#161c2d]/80 transition-all cursor-pointer",
                isActive ? "scale-[1.02] " + c.border + " " + c.glow : "border-slate-700/50 hover:border-slate-600")}
            >
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center", c.bg)}>
                    <row.icon className={cn("w-5 h-5", c.text)} />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-200">{row.label}</p>
                    <p className="text-xs text-slate-500">{pct}% do total</p>
                  </div>
                </div>
                <p className={cn("text-3xl font-bold", c.text)}>{row.total}</p>
              </div>
              <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden mb-3">
                <div className={cn("h-full rounded-full transition-all duration-500", c.bar)} style={{ width: `${pct}%` }} />
              </div>
              <div className="space-y-1.5">
                {subEntries.map(([key, val]) => (
                  <div key={key} className="flex items-center justify-between text-xs">
                    <span className="text-slate-400 capitalize">{key.replace(/_/g, " ")}</span>
                    <span className="text-slate-300 font-medium">{val}</span>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* Distribution bar */}
      <div className="rounded-2xl border border-slate-700/50 bg-[#161c2d]/60 backdrop-blur-md p-5">
        <div className="flex items-center gap-2 mb-4">
          <Boxes className="w-5 h-5 text-cyan-400" />
          <h4 className="text-sm font-semibold text-slate-200">Distribuição por Tipo de Activo</h4>
        </div>
        <div className="space-y-3">
          {data.map((row) => {
            const c = COLOR_MAP[row.color];
            const pct = grandTotal > 0 ? Math.round((row.total / grandTotal) * 100) : 0;
            return (
              <div key={row.key} className="flex items-center gap-3 cursor-pointer" onClick={() => setActiveType(row.key)}>
                <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0", c.bg)}>
                  <row.icon className={cn("w-4 h-4", c.text)} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs text-slate-400">{row.label}</span>
                    <span className="text-xs text-slate-300 font-bold">{row.total} ({pct}%)</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                    <div className={cn("h-full rounded-full transition-all duration-700", c.bar)} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        <div className="mt-4 pt-4 border-t border-slate-700/50 flex items-center justify-between">
          <span className="text-xs text-slate-500">Total Geral de Activos</span>
          <span className="text-2xl font-bold text-slate-100">{grandTotal}</span>
        </div>
      </div>

      {/* Item list for active type */}
      {activeRow && (
        <div className="rounded-2xl border border-slate-700/50 bg-[#0a0e17]/60 backdrop-blur-md p-5">
          <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <activeRow.icon className={cn("w-5 h-5", COLOR_MAP[activeRow.color].text)} />
              <h4 className="text-sm font-semibold text-slate-200">{activeRow.label} — Clique para detalhes</h4>
            </div>
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Pesquisar..."
                className="w-48 pl-8 pr-3 py-1.5 text-xs rounded-lg bg-[#161c2d] border border-slate-700 text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500/50"
              />
            </div>
          </div>
          {filteredItems.length === 0 ? (
            <p className="text-xs text-slate-500 text-center py-6">Nenhum item encontrado</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2 max-h-[400px] overflow-y-auto pr-1">
              {filteredItems.slice(0, 100).map((item) => {
                const name = item.name || item.equipment_number || item.code || "—";
                const sub = item.corridor || item.location || item.current_location || "";
                const status = item.status || item.part_status || "—";
                const c = COLOR_MAP[activeRow.color];
                return (
                  <div
                    key={item.id}
                    onClick={() => handleItemClick(item, activeRow.type)}
                    className="flex items-center gap-2 rounded-lg border border-slate-700/40 bg-[#161c2d]/50 p-2.5 cursor-pointer hover:border-slate-600 hover:bg-slate-700/20 transition-all group"
                  >
                    <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0", c.bg)}>
                      <activeRow.icon className={cn("w-3.5 h-3.5", c.text)} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-slate-200 truncate">{name}</p>
                      <p className="text-[10px] text-slate-500 truncate">{sub} {sub ? "· " : ""}<span className="text-slate-400">{status}</span></p>
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-600 group-hover:text-slate-400 flex-shrink-0" />
                  </div>
                );
              })}
              {filteredItems.length > 100 && (
                <p className="col-span-full text-center text-xs text-slate-500 py-2">
                  A mostrar 100 de {filteredItems.length} itens. Use a pesquisa para filtrar.
                </p>
              )}
            </div>
          )}
        </div>
      )}

      <ItemDetailModal item={selectedItem} type={selectedType} open={!!selectedItem} onClose={() => setSelectedItem(null)} />
    </div>
  );
}