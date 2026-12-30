import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search, Filter, Package, MapPin, Calendar, Factory, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";

const CORRIDOR_COLORS = {
  Norte: "bg-blue-100 text-blue-700",
  Centro: "bg-purple-100 text-purple-700",
  Sul: "bg-orange-100 text-orange-700",
};

/**
 * SealInventorySection — filtered seal list with Tipo, Corredor, Data, Fabricante filters.
 * Used for "Selos Entregues" (status=saida) and "Selos Disponíveis" (status=reparado).
 */
export default function SealInventorySection({ equipment, title, subtitle, accentColor }) {
  const [fType, setFType] = useState("all");
  const [fCorridor, setFCorridor] = useState("all");
  const [fDate, setFDate] = useState("");
  const [fSupplier, setFSupplier] = useState("all");
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => equipment.filter(eq => {
    if (fType !== "all" && eq.seal_type !== fType) return false;
    if (fCorridor !== "all" && eq.corridor !== fCorridor) return false;
    if (fSupplier !== "all" && eq.supplier !== fSupplier) return false;
    if (fDate) {
      const eqDate = eq.repair_date || eq.created_date?.split("T")[0];
      if (!eqDate || new Date(eqDate).getTime() !== new Date(fDate).getTime()) return false;
    }
    if (search) {
      const q = search.toLowerCase();
      if (!eq.equipment_number?.toLowerCase().includes(q) && !eq.name?.toLowerCase().includes(q)) return false;
    }
    return true;
  }), [equipment, fType, fCorridor, fSupplier, fDate, search]);

  const hasActiveFilters = fType !== "all" || fCorridor !== "all" || fSupplier !== "all" || fDate || search;

  const clearFilters = () => {
    setFType("all"); setFCorridor("all"); setFSupplier("all"); setFDate(""); setSearch("");
  };

  const borderAccent = accentColor === "green" ? "border-emerald-500/30" : "border-blue-500/30";
  const bgAccent = accentColor === "green" ? "bg-emerald-500/5" : "bg-blue-500/5";

  return (
    <div className={cn("rounded-2xl border p-5", borderAccent, bgAccent)}>
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-lg font-bold text-white flex items-center gap-2">
            <Package className={cn("w-5 h-5", accentColor === "green" ? "text-emerald-400" : "text-blue-400")} />
            {title}
          </h3>
          <p className="text-sm text-slate-400 mt-0.5">{subtitle}</p>
        </div>
        <div className="text-right">
          <p className={cn("text-3xl font-bold", accentColor === "green" ? "text-emerald-300" : "text-blue-300")}>{filtered.length}</p>
          <p className="text-xs text-slate-400">selo(s)</p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white/80 rounded-xl p-3 mb-4 space-y-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
          <Filter className="w-3.5 h-3.5" />
          Filtros
          {hasActiveFilters && (
            <button onClick={clearFilters} className="ml-auto text-xs text-red-500 hover:text-red-700 flex items-center gap-1">
              <X className="w-3 h-3" />Limpar
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
            <Input className="pl-8 h-9 text-sm" placeholder="Número / nome..." value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          {/* Tipo */}
          <Select value={fType} onValueChange={setFType}>
            <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Tipo" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os Tipos</SelectItem>
              <SelectItem value="Granel">Granel</SelectItem>
              <SelectItem value="Contentor">Contentor</SelectItem>
              <SelectItem value="Combustivel">Combustível</SelectItem>
            </SelectContent>
          </Select>
          {/* Corredor */}
          <Select value={fCorridor} onValueChange={setFCorridor}>
            <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Corredor" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os Corredores</SelectItem>
              <SelectItem value="Norte">Norte</SelectItem>
              <SelectItem value="Centro">Centro</SelectItem>
              <SelectItem value="Sul">Sul</SelectItem>
            </SelectContent>
          </Select>
          {/* Data */}
          <Input type="date" className="h-9 text-sm" value={fDate} onChange={e => setFDate(e.target.value)} />
          {/* Fabricante */}
          <Select value={fSupplier} onValueChange={setFSupplier}>
            <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Fabricante" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os Fabricantes</SelectItem>
              <SelectItem value="NUCTECH">NUCTECH</SelectItem>
              <SelectItem value="Jointech">Jointech</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Seal List */}
      {filtered.length === 0 ? (
        <div className="text-center py-12">
          <Package className="w-10 h-10 text-slate-500 mx-auto mb-2" />
          <p className="text-slate-400 text-sm">Nenhum selo encontrado com os filtros aplicados</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-[480px] overflow-y-auto pr-1">
          {filtered.map(eq => (
            <div key={eq.id} className="bg-white/90 rounded-lg border border-slate-200 p-3 hover:shadow-sm transition-all">
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-bold text-slate-800 font-mono truncate">{eq.equipment_number}</p>
                {eq.seal_type && <Badge className="text-xs bg-slate-100 text-slate-600 flex-shrink-0">{eq.seal_type}</Badge>}
              </div>
              <div className="flex flex-wrap gap-1 mt-1.5">
                {eq.supplier && <Badge className="text-xs bg-blue-100 text-blue-700">{eq.supplier}</Badge>}
                {eq.corridor && <Badge className={cn("text-xs", CORRIDOR_COLORS[eq.corridor] || "")}>{eq.corridor}</Badge>}
              </div>
              {(eq.repair_date || eq.created_date) && (
                <p className="text-xs text-slate-400 mt-1.5 flex items-center gap-1">
                  <Calendar className="w-3 h-3" />
                  {format(new Date(eq.repair_date || eq.created_date), "dd/MM/yyyy")}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}