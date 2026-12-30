import { useState, useMemo } from "react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Eye, Search, SlidersHorizontal, X, TrendingUp, Wrench, ArrowUpRight, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const CORRIDOR_COLORS = { Norte: "bg-blue-100 text-blue-700", Centro: "bg-purple-100 text-purple-700", Sul: "bg-orange-100 text-orange-700" };

function calcTotals(r) {
  const entrada = (r.entrada_granel||0)+(r.entrada_contentor||0)+(r.entrada_combustivel||0)+(r.entrada_handhelds||0)+(r.entrada_redes_nuctech||0)+(r.entrada_pontas_moveis||0)+(r.entrada_pontas_carregamento||0);
  const reparado = (r.reparado_granel||0)+(r.reparado_contentor||0)+(r.reparado_combustivel||0)+(r.reparado_handhelds||0)+(r.reparado_redes_nt||0)+(r.reparado_pontas_moveis||0)+(r.reparado_pontas_fixas||0)+(r.reparado_pontas_carregamento||0);
  const saida = (r.saida_granel||0)+(r.saida_contentor||0)+(r.saida_combustivel||0)+(r.saida_handhelds||0)+(r.saida_redes_nt||0)+(r.saida_redes_jt||0)+(r.saida_pontas_moveis||0)+(r.saida_pontas_carregamento||0);
  const backlog = (r.backlog_granel||0)+(r.backlog_contentor||0)+(r.backlog_combustivel||0);
  const stockAuto = (r.stock_concertar_granel||0)+(r.stock_concertar_contentor||0)+(r.stock_concertar_combustivel||0);
  return { entrada, reparado, saida, backlog, stockAuto };
}

export default function ReportsTable({ reports, onViewReport }) {
  const [showFilters, setShowFilters] = useState(false);
  const [search, setSearch] = useState("");
  const [corridorF, setCorridorF] = useState("all");
  const [sealF, setSealF] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const hasActiveFilters = corridorF !== "all" || sealF !== "all" || dateFrom || dateTo || search;

  const filtered = useMemo(() => {
    return reports.filter(r => {
      if (corridorF !== "all" && r.location !== corridorF) return false;
      if (dateFrom && r.date < dateFrom) return false;
      if (dateTo && r.date > dateTo) return false;
      if (search && !r.location?.toLowerCase().includes(search.toLowerCase()) && !r.created_by?.toLowerCase().includes(search.toLowerCase())) return false;
      if (sealF !== "all") {
        // filter by seal type: check if that type has any activity
        const keyMap = { Granel: "granel", Contentor: "contentor", Combustivel: "combustivel" };
        const k = keyMap[sealF];
        if (!k) return true;
        const hasActivity = (r[`entrada_${k}`]||0)+(r[`reparado_${k}`]||0)+(r[`saida_${k}`]||0) > 0;
        if (!hasActivity) return false;
      }
      return true;
    });
  }, [reports, corridorF, sealF, dateFrom, dateTo, search]);

  const clearFilters = () => { setCorridorF("all"); setSealF("all"); setDateFrom(""); setDateTo(""); setSearch(""); };

  return (
    <div className="space-y-4">
      {/* Filter Bar */}
      <div className="bg-white/10 backdrop-blur-sm border border-white/10 rounded-2xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
          <div className="flex items-center gap-3 flex-1">
            <Search className="w-4 h-4 text-slate-400 flex-shrink-0" />
            <Input
              placeholder="Buscar por corredor ou utilizador..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="border-0 bg-transparent text-white placeholder:text-slate-500 focus-visible:ring-0 h-8 p-0"
            />
          </div>
          <div className="flex items-center gap-2">
            {hasActiveFilters && (
              <Button size="sm" variant="ghost" className="text-red-400 hover:text-red-300 text-xs h-7 px-2" onClick={clearFilters}>
                <X className="w-3 h-3 mr-1" />Limpar
              </Button>
            )}
            <Button
              size="sm"
              variant="ghost"
              className={cn("text-xs h-7 px-3", showFilters ? "bg-blue-500/20 text-blue-300" : "text-slate-300 hover:text-white")}
              onClick={() => setShowFilters(v => !v)}
            >
              <SlidersHorizontal className="w-3.5 h-3.5 mr-1.5" />Filtros
              {hasActiveFilters && <span className="ml-1 w-1.5 h-1.5 rounded-full bg-blue-400 inline-block" />}
            </Button>
          </div>
        </div>

        {showFilters && (
          <div className="px-4 py-3 grid grid-cols-2 sm:grid-cols-4 gap-3 border-b border-white/10 bg-white/5">
            <div>
              <p className="text-xs text-slate-400 mb-1">Corredor</p>
              <Select value={corridorF} onValueChange={setCorridorF}>
                <SelectTrigger className="h-8 bg-white/10 border-white/20 text-white text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos</SelectItem>
                  <SelectItem value="Norte">Norte</SelectItem>
                  <SelectItem value="Centro">Centro</SelectItem>
                  <SelectItem value="Sul">Sul</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <p className="text-xs text-slate-400 mb-1">Tipo de Selo</p>
              <Select value={sealF} onValueChange={setSealF}>
                <SelectTrigger className="h-8 bg-white/10 border-white/20 text-white text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos</SelectItem>
                  <SelectItem value="Granel">Granel</SelectItem>
                  <SelectItem value="Contentor">Contentor</SelectItem>
                  <SelectItem value="Combustivel">Combustível</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <p className="text-xs text-slate-400 mb-1">Data Início</p>
              <Input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} className="h-8 bg-white/10 border-white/20 text-white text-xs" />
            </div>
            <div>
              <p className="text-xs text-slate-400 mb-1">Data Fim</p>
              <Input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} className="h-8 bg-white/10 border-white/20 text-white text-xs" />
            </div>
          </div>
        )}

        {/* Results count */}
        <div className="px-4 py-2 text-xs text-slate-400">
          {filtered.length} relatório(s) encontrado(s)
        </div>
      </div>

      {/* Cards List */}
      {filtered.length === 0 ? (
        <div className="text-center py-16 text-slate-400">
          <Search className="w-10 h-10 mx-auto mb-3 opacity-40" />
          <p>Nenhum relatório encontrado com estes filtros</p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map(report => {
            const { entrada, reparado, saida, backlog, stockAuto } = calcTotals(report);
            return (
              <div
                key={report.id}
                className="bg-white/95 rounded-2xl shadow-sm hover:shadow-md transition-all cursor-pointer group"
                onClick={() => onViewReport(report)}
              >
                <div className="flex flex-col sm:flex-row sm:items-center gap-3 p-4">
                  {/* Date + corridor */}
                  <div className="flex items-center gap-3 sm:w-44 flex-shrink-0">
                    <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center flex-shrink-0">
                      <span className="text-xs font-bold text-slate-600 leading-tight text-center">
                        {format(new Date(report.date), "dd\nMMM", { locale: ptBR })}
                      </span>
                    </div>
                    <div>
                      <p className="text-xs text-slate-400">{format(new Date(report.date), "EEEE", { locale: ptBR })}</p>
                      <Badge className={cn("text-xs mt-0.5", CORRIDOR_COLORS[report.location] || "bg-slate-100 text-slate-600")}>
                        {report.location}
                      </Badge>
                    </div>
                  </div>

                  {/* KPIs */}
                  <div className="flex flex-1 flex-wrap gap-3 sm:gap-4">
                    <Kpi icon={TrendingUp} label="Entrada" value={entrada} color="text-blue-600" />
                    <Kpi icon={Wrench} label="Reparado" value={reparado} color="text-emerald-600" />
                    <Kpi icon={ArrowUpRight} label="Saída" value={saida} color="text-purple-600" />
                    <Kpi icon={AlertTriangle} label="Backlog" value={backlog} color="text-orange-500" />
                    <div className="flex items-center gap-1.5 bg-slate-50 rounded-lg px-3 py-1.5">
                      <span className="text-xs text-slate-500">Stock Manutenção</span>
                      <span className="text-sm font-bold text-slate-800">{stockAuto}</span>
                    </div>
                  </div>

                  {/* Action */}
                  <Button size="sm" variant="ghost" className="text-slate-400 group-hover:text-blue-600 flex-shrink-0 ml-auto sm:ml-0">
                    <Eye className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Kpi({ icon: Icon, label, value, color }) {
  return (
    <div className="flex items-center gap-1.5">
      <Icon className={cn("w-3.5 h-3.5", color)} />
      <div>
        <p className="text-xs text-slate-400 leading-none">{label}</p>
        <p className={cn("text-sm font-bold leading-tight", color)}>{value}</p>
      </div>
    </div>
  );
}