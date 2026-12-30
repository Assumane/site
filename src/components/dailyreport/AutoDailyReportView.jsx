import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, RefreshCw, ArrowDownToLine, CheckCircle2, AlertOctagon, Clock, Filter } from "lucide-react";
import { cn } from "@/lib/utils";

const CORRIDORS = ["Norte", "Centro", "Sul"];
const SEAL_TYPES = ["Granel", "Contentor", "Combustivel"];

// Classifica um equipamento numa das 4 categorias do relatório
function classify(e) {
  if (e.status === "reparado") return "reparado";
  if (e.status === "danificados-totalidade") return "danificados";
  if (e.status === "backlog" || e.entry_type === "backlog") return "backlog";
  if (e.status === "entrada" || e.status === "por-reparar") return "entrada";
  return "outros"; // "normal", "sob-manutencao", etc.
}

const KPI_CONFIG = {
  entrada: { label: "Selos Recebidos (Entradas)", icon: ArrowDownToLine, color: "text-blue-300", bg: "bg-blue-500/10", border: "border-blue-500/20" },
  reparado: { label: "Selos Reparados", icon: CheckCircle2, color: "text-emerald-300", bg: "bg-emerald-500/10", border: "border-emerald-500/20" },
  danificados: { label: "Selos Danificados", icon: AlertOctagon, color: "text-red-300", bg: "bg-red-500/10", border: "border-red-500/20" },
  backlog: { label: "Selos em Backlog", icon: Clock, color: "text-orange-300", bg: "bg-orange-500/10", border: "border-orange-500/20" },
};

const CAT_LABELS = { entrada: "Entradas", reparado: "Reparados", danificados: "Danificados", backlog: "Backlog" };

export default function AutoDailyReportView() {
  const queryClient = useQueryClient();
  const [lastUpdate, setLastUpdate] = useState(new Date());
  const [filters, setFilters] = useState({ startDate: "", endDate: "", corridor: "", sealType: "", technicianId: "" });

  const { data: equipment = [], isLoading } = useQuery({
    queryKey: ["equipmentAll"],
    queryFn: () => base44.entities.Equipment.list("-updated_date", 1000),
  });

  const { data: technicians = [] } = useQuery({
    queryKey: ["technicians"],
    queryFn: () => base44.entities.Technician.list(),
  });

  // Actualização automática: subscrição em tempo real na Gestão de Activos
  useEffect(() => {
    const unsubscribe = base44.entities.Equipment.subscribe(() => {
      queryClient.invalidateQueries({ queryKey: ["equipmentAll"] });
      setLastUpdate(new Date());
    });
    return () => unsubscribe();
  }, [queryClient]);

  const filteredEquipment = useMemo(() => equipment.filter(e => {
    if (filters.startDate && e.created_date && new Date(e.created_date) < new Date(filters.startDate)) return false;
    if (filters.endDate && e.created_date && new Date(e.created_date) > new Date(filters.endDate)) return false;
    if (filters.corridor && e.corridor !== filters.corridor) return false;
    if (filters.sealType && e.seal_type !== filters.sealType) return false;
    if (filters.technicianId && e.technician_id !== filters.technicianId) return false;
    return true;
  }), [equipment, filters]);

  const stats = useMemo(() => {
    const counts = { entrada: 0, reparado: 0, danificados: 0, backlog: 0 };
    const byCorridor = {};
    const byType = {};
    CORRIDORS.forEach(c => { byCorridor[c] = { entrada: 0, reparado: 0, danificados: 0, backlog: 0 }; });
    SEAL_TYPES.forEach(t => { byType[t] = { entrada: 0, reparado: 0, danificados: 0, backlog: 0 }; });

    filteredEquipment.forEach(e => {
      const cat = classify(e);
      if (cat === "outros") return;
      counts[cat]++;
      if (e.corridor && byCorridor[e.corridor]) byCorridor[e.corridor][cat]++;
      if (e.seal_type && byType[e.seal_type]) byType[e.seal_type][cat]++;
    });
    return { counts, byCorridor, byType };
  }, [filteredEquipment]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-blue-400" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Indicador de actualização automática */}
      <div className="flex items-center gap-2 text-xs text-slate-300">
        <RefreshCw className="w-3.5 h-3.5 text-emerald-400" />
        <span>Actualizado automaticamente a cada 2 segundos</span>
        <span className="text-slate-500">· Última actualização: {lastUpdate.toLocaleTimeString("pt-PT")}</span>
      </div>

      {/* Filtros */}
      <Card className="border-0 shadow-sm bg-white/95">
        <CardContent className="p-4">
          <div className="flex items-center gap-2 mb-3">
            <Filter className="w-4 h-4 text-slate-500" />
            <p className="text-sm font-semibold text-slate-700">Filtros</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div>
              <label className="text-xs text-slate-500 mb-1 block">Data Início</label>
              <Input type="date" value={filters.startDate} onChange={e => setFilters(f => ({ ...f, startDate: e.target.value }))} className="text-sm" />
            </div>
            <div>
              <label className="text-xs text-slate-500 mb-1 block">Data Fim</label>
              <Input type="date" value={filters.endDate} onChange={e => setFilters(f => ({ ...f, endDate: e.target.value }))} className="text-sm" />
            </div>
            <div>
              <label className="text-xs text-slate-500 mb-1 block">Corredor</label>
              <Select value={filters.corridor || "all"} onValueChange={v => setFilters(f => ({ ...f, corridor: v === "all" ? "" : v }))}>
                <SelectTrigger className="text-sm"><SelectValue placeholder="Todos" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos</SelectItem>
                  {CORRIDORS.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs text-slate-500 mb-1 block">Tipo de Selo</label>
              <Select value={filters.sealType || "all"} onValueChange={v => setFilters(f => ({ ...f, sealType: v === "all" ? "" : v }))}>
                <SelectTrigger className="text-sm"><SelectValue placeholder="Todos" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos</SelectItem>
                  {SEAL_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs text-slate-500 mb-1 block">Técnico</label>
              <Select value={filters.technicianId || "all"} onValueChange={v => setFilters(f => ({ ...f, technicianId: v === "all" ? "" : v }))}>
                <SelectTrigger className="text-sm"><SelectValue placeholder="Todos" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos</SelectItem>
                  {technicians.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <p className="text-xs text-slate-400 mt-2">{filteredEquipment.length} registo(s) filtrado(s)</p>
        </CardContent>
      </Card>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Object.entries(KPI_CONFIG).map(([key, cfg]) => {
          const Icon = cfg.icon;
          return (
            <Card key={key} className={cn("border-0 shadow-sm bg-white/95", cfg.bg, cfg.border, "border")}>
              <CardContent className="p-5">
                <div className="flex items-center justify-between mb-3">
                  <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center", cfg.bg)}>
                    <Icon className={cn("w-5 h-5", cfg.color)} />
                  </div>
                </div>
                <p className={cn("text-3xl font-bold", cfg.color)}>{stats.counts[key]}</p>
                <p className="text-xs text-slate-500 mt-1">{cfg.label}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Tabela por Corredor */}
      <Card className="border-0 shadow-sm bg-white/95">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold text-slate-700">Distribuição por Corredor</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr>
                  <th className="text-left text-slate-500 font-semibold">Corredor</th>
                  {Object.keys(KPI_CONFIG).map(k => (
                    <th key={k} className="text-center text-slate-500 font-semibold">{CAT_LABELS[k]}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {CORRIDORS.map(c => (
                  <tr key={c}>
                    <td className="font-medium text-slate-700">{c}</td>
                    {Object.keys(KPI_CONFIG).map(k => (
                      <td key={k} className="text-center text-slate-700 font-semibold">
                        {stats.byCorridor[c][k]}
                      </td>
                    ))}
                  </tr>
                ))}
                <tr className="border-t-2 border-slate-200 bg-slate-50">
                  <td className="font-bold text-slate-800">Total</td>
                  {Object.keys(KPI_CONFIG).map(k => (
                    <td key={k} className="text-center font-bold text-slate-900">{stats.counts[k]}</td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Tabela por Tipo de Selo */}
      <Card className="border-0 shadow-sm bg-white/95">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold text-slate-700">Distribuição por Tipo de Selo</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr>
                  <th className="text-left text-slate-500 font-semibold">Tipo de Selo</th>
                  {Object.keys(KPI_CONFIG).map(k => (
                    <th key={k} className="text-center text-slate-500 font-semibold">{CAT_LABELS[k]}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {SEAL_TYPES.map(t => (
                  <tr key={t}>
                    <td className="font-medium text-slate-700">{t}</td>
                    {Object.keys(KPI_CONFIG).map(k => (
                      <td key={k} className="text-center text-slate-700 font-semibold">
                        {stats.byType[t][k]}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}