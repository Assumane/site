import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  AlertTriangle, Search, MapPin, Factory, Clock, User, Package,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  calculateDaysSinceValidation, getInventoryStatus, getAlertLevel,
  INVENTORY_STATUS, INVENTORY_STATUS_META, ALERT_LEVEL_META,
  formatValidationDate,
} from "@/lib/sealInventory";

export default function GhostSealsPanel() {
  const [filters, setFilters] = useState({
    corridor: "all", location: "all", seal_type: "all", supplier: "all",
    status: "sem_validacao", minDays: "all", search: "",
  });

  const { data: equipment = [] } = useQuery({
    queryKey: ["equipment"],
    queryFn: () => base44.entities.Equipment.list(),
  });

  // Enriquecer selos com estado de inventário calculado
  const enrichedSeals = useMemo(() => {
    return equipment.map(e => ({
      ...e,
      _invStatus: getInventoryStatus(e),
      _alertLevel: getAlertLevel(e),
      _daysSince: calculateDaysSinceValidation(e),
      _lastValidation: e.last_inventory_validation || e.last_physical_confirmation_date,
      _location: e.current_location || e.location || "",
    }));
  }, [equipment]);

  // Aplicar filtros
  const filteredSeals = useMemo(() => {
    return enrichedSeals.filter(s => {
      if (filters.corridor !== "all" && s.corridor !== filters.corridor) return false;
      if (filters.location !== "all" && s._location !== filters.location) return false;
      if (filters.seal_type !== "all" && s.seal_type !== filters.seal_type) return false;
      if (filters.supplier !== "all" && s.supplier !== filters.supplier) return false;
      if (filters.status === "sem_validacao") {
        if (s._invStatus !== INVENTORY_STATUS.PENDENTE) return false;
      } else if (filters.status !== "all" && s._invStatus !== filters.status) return false;
      if (filters.minDays !== "all") {
        const min = parseInt(filters.minDays);
        if (s._daysSince < min) return false;
      }
      if (filters.search) {
        const q = filters.search.toLowerCase();
        if (!String(s.equipment_number || "").toLowerCase().includes(q) &&
            !String(s.qr_code || "").toLowerCase().includes(q)) return false;
      }
      return true;
    }).sort((a, b) => b._daysSince - a._daysSince);
  }, [enrichedSeals, filters]);

  // Valores únicos para filtros
  const corridors = [...new Set(equipment.map(e => e.corridor).filter(Boolean))].sort();
  const locations = [...new Set(equipment.map(e => e.current_location || e.location).filter(Boolean))].sort();
  const sealTypes = [...new Set(equipment.map(e => e.seal_type).filter(Boolean))].sort();
  const suppliers = [...new Set(equipment.map(e => e.supplier).filter(Boolean))].sort();

  // Estatísticas rápidas
  const stats = useMemo(() => {
    let alerta90 = 0, alerta75 = 0, alerta60 = 0, confirmado = 0, pendente = 0;
    for (const s of enrichedSeals) {
      if (s._invStatus === INVENTORY_STATUS.CONFIRMADO) confirmado++;
      else if (s._invStatus === INVENTORY_STATUS.PENDENTE) pendente++;
      if (s._alertLevel === "90") alerta90++;
      else if (s._alertLevel === "75") alerta75++;
      else if (s._alertLevel === "60") alerta60++;
    }
    return { fantasma: alerta90, alerta90, alerta75, alerta60, confirmado, pendente, total: enrichedSeals.length };
  }, [enrichedSeals]);

  return (
    <div className="space-y-4">
      {/* Estatísticas */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <StatCard label="Pendentes (Aguarda Confirmação)" value={stats.pendente} color="amber" icon={Clock} />
        <StatCard label="Alerta 90+ dias" value={stats.fantasma} color="red" icon={AlertTriangle} />
        <StatCard label="Alerta 75 dias" value={stats.alerta75} color="orange" icon={AlertTriangle} />
        <StatCard label="Alerta 60 dias" value={stats.alerta60} color="yellow" icon={Clock} />
        <StatCard label="Confirmados" value={stats.confirmado} color="emerald" icon={Package} />
      </div>

      {/* Filtros */}
      <Card className="p-4 bg-white/95">
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-medium text-slate-700">
            <Search className="w-4 h-4 text-blue-600" />Filtros
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-3">
            <Input
              placeholder="Pesquisar por número/QR..."
              value={filters.search}
              onChange={e => setFilters(f => ({ ...f, search: e.target.value }))}
              className="md:col-span-2 lg:col-span-1"
            />
            <FilterSelect label="Corredor" value={filters.corridor} onChange={v => setFilters(f => ({ ...f, corridor: v }))} options={corridors} />
            <FilterSelect label="Localização" value={filters.location} onChange={v => setFilters(f => ({ ...f, location: v }))} options={locations} />
            <FilterSelect label="Tipo" value={filters.seal_type} onChange={v => setFilters(f => ({ ...f, seal_type: v }))} options={sealTypes} />
            <FilterSelect label="Fabricante" value={filters.supplier} onChange={v => setFilters(f => ({ ...f, supplier: v }))} options={suppliers} />
            <Select value={filters.status} onValueChange={v => setFilters(f => ({ ...f, status: v }))}>
              <SelectTrigger><SelectValue placeholder="Estado" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os estados</SelectItem>
                <SelectItem value="sem_validacao">Pendentes (Aguarda Confirmação)</SelectItem>
                <SelectItem value="confirmado">Confirmado</SelectItem>
                <SelectItem value="pendente">Pendente</SelectItem>
              </SelectContent>
            </Select>
            <Select value={filters.minDays} onValueChange={v => setFilters(f => ({ ...f, minDays: v }))}>
              <SelectTrigger><SelectValue placeholder="Dias sem validação" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Qualquer período</SelectItem>
                <SelectItem value="60">60+ dias</SelectItem>
                <SelectItem value="75">75+ dias</SelectItem>
                <SelectItem value="90">90+ dias (Fantasma)</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </Card>

      {/* Lista de selos */}
      <Card className="bg-white/95 overflow-hidden">
        <div className="p-3 border-b border-slate-100 flex items-center justify-between">
          <h3 className="font-semibold text-slate-700 text-sm flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-500" />Selos Pendentes que Aguardam Confirmação
          </h3>
          <Badge className="bg-slate-200 text-slate-700">{filteredSeals.length} de {enrichedSeals.length}</Badge>
        </div>
        <div className="max-h-[600px] overflow-y-auto">
          {filteredSeals.length === 0 ? (
            <p className="text-center py-8 text-slate-400 text-sm">Nenhum selo corresponde aos filtros.</p>
          ) : (
            <div className="divide-y divide-slate-50">
              {filteredSeals.map(s => {
                const statusMeta = INVENTORY_STATUS_META[s._invStatus];
                const alertMeta = ALERT_LEVEL_META[s._alertLevel];
                return (
                  <div key={s.id} className="px-4 py-3 hover:bg-slate-50">
                    <div className="flex items-start gap-3">
                      <div className={cn("w-2.5 h-2.5 rounded-full mt-1.5 flex-shrink-0", statusMeta.dot)} />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono font-bold text-slate-800 text-sm">{s.equipment_number}</span>
                          <Badge className={cn("text-xs", statusMeta.bg, statusMeta.text)}>{statusMeta.label}</Badge>
                          {s._alertLevel !== "none" && (
                            <Badge className={cn("text-xs", alertMeta.bg, alertMeta.text)}>{alertMeta.label}</Badge>
                          )}
                        </div>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-1.5 mt-1.5 text-xs text-slate-500">
                          <div className="flex items-center gap-1"><Package className="w-3 h-3" />{s.seal_type || "—"}</div>
                          <div className="flex items-center gap-1"><Factory className="w-3 h-3" />{s.supplier || "—"}</div>
                          <div className="flex items-center gap-1"><MapPin className="w-3 h-3" />{s.corridor || "—"}</div>
                          <div className="flex items-center gap-1"><MapPin className="w-3 h-3" />{s._location || "—"}</div>
                          <div className="flex items-center gap-1"><Clock className="w-3 h-3" />{s._daysSince} dias sem validação</div>
                          <div className="flex items-center gap-1"><Clock className="w-3 h-3" />Última: {formatValidationDate(s._lastValidation)}</div>
                          <div className="flex items-center gap-1"><User className="w-3 h-3" />{s.last_validation_user || s.confirmed_by || "—"}</div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}

function StatCard({ label, value, color, icon: Icon }) {
  const colors = {
    red: "bg-red-50 border-red-100 text-red-700",
    orange: "bg-orange-50 border-orange-100 text-orange-700",
    yellow: "bg-yellow-50 border-yellow-100 text-yellow-700",
    emerald: "bg-emerald-50 border-emerald-100 text-emerald-700",
    amber: "bg-amber-50 border-amber-100 text-amber-700",
  };
  return (
    <div className={cn("rounded-xl p-3 border", colors[color])}>
      <div className="flex items-center gap-2">
        <Icon className="w-4 h-4" />
        <p className="text-xs font-medium opacity-80">{label}</p>
      </div>
      <p className="text-2xl font-bold mt-1">{value}</p>
    </div>
  );
}

function FilterSelect({ label, value, onChange, options }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger><SelectValue placeholder={label} /></SelectTrigger>
      <SelectContent>
        <SelectItem value="all">Todos ({label})</SelectItem>
        {options.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}