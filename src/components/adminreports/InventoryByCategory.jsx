import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Loader2, Layers, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { useState, useMemo } from "react";
import ItemDetailModal from "./ItemDetailModal";

export default function InventoryByCategory() {
  const { data: cabins = [], isLoading: lc } = useQuery({ queryKey: ["cabins"], queryFn: () => base44.entities.Cabin.list() });
  const { data: equipment = [], isLoading: le } = useQuery({ queryKey: ["equipment"], queryFn: () => base44.entities.Equipment.list() });
  const { data: parts = [], isLoading: lp } = useQuery({ queryKey: ["parts"], queryFn: () => base44.entities.Part.list() });

  const [expandedCat, setExpandedCat] = useState(null);
  const [selectedItem, setSelectedItem] = useState(null);
  const [selectedType, setSelectedType] = useState(null);

  const isLoading = lc || le || lp;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="w-6 h-6 animate-spin text-cyan-400" />
      </div>
    );
  }

  const cabinTypes = groupBy(cabins, "type", ["fiscal", "aduaneira", "carregamento", "descarga", "pedaggio", "outra"], ["Fiscal", "Aduaneira", "Carregamento", "Descarga", "Pedágio", "Outra"], cabins, "cabin");
  const sealTypes = groupBy(equipment, "seal_type", ["Granel", "Contentor", "Combustivel", "Master", "Slave"], ["Granel", "Contentor", "Combustível", "Master", "Slave"], equipment, "equipment");
  const corridors = groupBy(equipment, "corridor", ["Norte", "Centro", "Sul"], ["Norte", "Centro", "Sul"], equipment, "equipment");
  const partTypes = groupBy(parts, "material_type", ["consumivel", "peca"], ["Consumível", "Peça"], parts, "part");
  const partCategories = groupByCount(parts, "category", parts, "part");

  const sections = [
    { title: "Cabines por Tipo", data: cabinTypes, color: "cyan" },
    { title: "Selos por Tipo", data: sealTypes, color: "emerald" },
    { title: "Activos por Corredor", data: corridors, color: "cyan" },
    { title: "Peças por Tipo de Material", data: partTypes, color: "orange" },
    { title: "Peças por Categoria", data: partCategories, color: "orange" },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {sections.map((sec) => (
          <CategoryCard
            key={sec.title}
            title={sec.title}
            data={sec.data}
            color={sec.color}
            expandedCat={expandedCat}
            setExpandedCat={setExpandedCat}
            onItemClick={(item, type) => { setSelectedItem(item); setSelectedType(type); }}
          />
        ))}
      </div>
      <ItemDetailModal item={selectedItem} type={selectedType} open={!!selectedItem} onClose={() => setSelectedItem(null)} />
    </div>
  );
}

function CategoryCard({ title, data, color, expandedCat, setExpandedCat, onItemClick }) {
  const total = data.reduce((s, d) => s + d.count, 0);
  const colorMap = {
    cyan: { text: "text-cyan-400", bar: "bg-cyan-400", border: "border-cyan-500/20", dot: "bg-cyan-400", bg: "bg-cyan-500/10" },
    emerald: { text: "text-emerald-400", bar: "bg-emerald-400", border: "border-emerald-500/20", dot: "bg-emerald-400", bg: "bg-emerald-500/10" },
    orange: { text: "text-orange-400", bar: "bg-orange-400", border: "border-orange-500/20", dot: "bg-orange-400", bg: "bg-orange-500/10" },
  };
  const c = colorMap[color] || colorMap.cyan;

  return (
    <div className={cn("rounded-2xl border bg-[#161c2d]/80 backdrop-blur-md p-5", c.border)}>
      <div className="flex items-center gap-2 mb-4">
        <Layers className={cn("w-4 h-4", c.text)} />
        <h4 className="text-sm font-semibold text-slate-200">{title}</h4>
        <span className="ml-auto text-xs text-slate-500">Total: <span className="text-slate-300 font-bold">{total}</span></span>
      </div>
      {data.length === 0 ? (
        <p className="text-xs text-slate-500 text-center py-4">Sem dados</p>
      ) : (
        <div className="space-y-2.5">
          {data.map((d) => {
            const pct = total > 0 ? Math.round((d.count / total) * 100) : 0;
            const isExpanded = expandedCat === `${title}-${d.label}`;
            const hasItems = d.items && d.items.length > 0;
            return (
              <div key={d.label}>
                <div
                  className={cn("flex items-center mb-1", hasItems && "cursor-pointer hover:bg-slate-700/20 rounded-lg -mx-1 px-1 py-0.5")}
                  onClick={() => hasItems && setExpandedCat(isExpanded ? null : `${title}-${d.label}`)}
                >
                  <div className="flex items-center gap-2 flex-1">
                    <span className={cn("w-2 h-2 rounded-full", c.dot)} />
                    <span className="text-xs text-slate-400">{d.label}</span>
                    {hasItems && (
                      <ChevronRight className={cn("w-3 h-3 text-slate-600 transition-transform", isExpanded && "rotate-90")} />
                    )}
                  </div>
                  <span className="text-xs text-slate-300 font-bold">{d.count} <span className="text-slate-600">({pct}%)</span></span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div className={cn("h-full rounded-full transition-all duration-500", c.bar)} style={{ width: `${pct}%` }} />
                </div>
                {isExpanded && hasItems && (
                  <div className="mt-2 space-y-1 pl-4 max-h-48 overflow-y-auto">
                    {d.items.slice(0, 30).map((item) => {
                      const name = item.name || item.equipment_number || item.code || "—";
                      const status = item.status || item.part_status || "—";
                      return (
                        <div
                          key={item.id}
                          onClick={(e) => { e.stopPropagation(); onItemClick(item, d.itemType); }}
                          className="flex items-center gap-2 rounded-lg bg-[#0a0e17]/60 border border-slate-700/30 p-2 cursor-pointer hover:border-slate-600 transition-all"
                        >
                          <span className={cn("w-1.5 h-1.5 rounded-full", c.dot)} />
                          <span className="text-xs text-slate-300 truncate flex-1">{name}</span>
                          <span className="text-[10px] text-slate-500">{status}</span>
                          <ChevronRight className="w-3 h-3 text-slate-600" />
                        </div>
                      );
                    })}
                    {d.items.length > 30 && <p className="text-[10px] text-slate-500 pl-4 pt-1">+{d.items.length - 30} mais...</p>}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function groupBy(items, field, order, labels, allItems, itemType) {
  const groups = {};
  allItems.forEach((i) => {
    const val = i[field];
    if (!val) return;
    if (!groups[val]) groups[val] = [];
    groups[val].push(i);
  });
  return order.map((key, idx) => ({
    label: labels[idx],
    count: groups[key]?.length || 0,
    items: groups[key] || [],
    itemType,
  })).filter((d) => d.count > 0);
}

function groupByCount(items, field, allItems, itemType) {
  const groups = {};
  allItems.forEach((i) => {
    const val = i[field];
    if (!val) return;
    if (!groups[val]) groups[val] = [];
    groups[val].push(i);
  });
  return Object.entries(groups)
    .map(([label, list]) => ({
      label: label.charAt(0).toUpperCase() + label.slice(1),
      count: list.length,
      items: list,
      itemType,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);
}