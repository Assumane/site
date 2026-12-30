import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { PERIOD_OPTIONS } from "@/lib/reportsPeriods";
import { FILTER_DEFS, REPORT_FILTER_CONFIG, getFilterOptions } from "@/lib/reportEngine/filters";
import { SlidersHorizontal, RotateCcw, ChevronDown, ChevronUp } from "lucide-react";
import { useState } from "react";

/**
 * Barra de Filtros Avançados dinâmica por tipo de relatório.
 * Combina vários critérios simultaneamente e actualiza automaticamente.
 */
export default function AdvancedReportFilters({ filters, onChange, reportType, rawData }) {
  const [expanded, setExpanded] = useState(true);
  const reportCfg = REPORT_FILTER_CONFIG[reportType] || [];

  const activeCount = Object.entries(filters).filter(
    ([k, v]) => k !== "period" && k !== "corridor" && k !== "customStart" && k !== "customEnd" && v && v !== "all" && v !== ""
  ).length;

  const reset = () => {
    const cleared = { ...filters };
    for (const k of Object.keys(cleared)) {
      if (k === "period") cleared[k] = "this_month";
      else if (k === "customStart" || k === "customEnd") cleared[k] = "";
      else if (k === "number_id") cleared[k] = "";
      else cleared[k] = "all";
    }
    onChange(cleared);
  };

  const renderFilter = (key) => {
    const def = FILTER_DEFS[key];
    if (!def) return null;
    const val = filters[key] ?? (def.type === "text" ? "" : "all");

    if (def.type === "text") {
      return (
        <div key={key} className="flex flex-col gap-1">
          <Label className="text-xs text-slate-500">{def.label}</Label>
          <Input
            value={val}
            onChange={(e) => onChange({ ...filters, [key]: e.target.value })}
            placeholder="Procurar..."
            className="w-40 h-8 text-sm"
          />
        </div>
      );
    }

    const options = def.type === "dynamic" ? getFilterOptions(def.source, rawData) : (def.options || []);
    return (
      <div key={key} className="flex flex-col gap-1">
        <Label className="text-xs text-slate-500">{def.label}</Label>
        <Select value={val} onValueChange={(v) => onChange({ ...filters, [key]: v })}>
          <SelectTrigger className="w-40 h-8 text-sm"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos</SelectItem>
            {options.map((opt) => (
              <SelectItem key={opt} value={opt}>{opt}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    );
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2.5 bg-slate-50 border-b border-slate-200">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="w-4 h-4 text-[#213773]" />
          <span className="text-sm font-semibold text-slate-700">Filtros Avançados</span>
          {activeCount > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-[#213773] text-white text-xs font-medium">
              {activeCount} activo{activeCount > 1 ? "s" : ""}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={reset} className="h-7 text-xs text-slate-500 hover:text-slate-700">
            <RotateCcw className="w-3 h-3 mr-1" />Limpar
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setExpanded(!expanded)} className="h-7 text-xs text-slate-500">
            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </Button>
        </div>
      </div>

      {expanded && (
        <div className="p-4 flex flex-wrap items-end gap-3">
          <div className="flex flex-col gap-1">
            <Label className="text-xs text-slate-500">Período</Label>
            <Select value={filters.period} onValueChange={(v) => onChange({ ...filters, period: v })}>
              <SelectTrigger className="w-40 h-8 text-sm"><SelectValue /></SelectTrigger>
              <SelectContent>
                {PERIOD_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {filters.period === "custom" && (
            <>
              <div className="flex flex-col gap-1">
                <Label className="text-xs text-slate-500">De</Label>
                <Input type="date" value={filters.customStart || ""} onChange={(e) => onChange({ ...filters, customStart: e.target.value })} className="w-36 h-8 text-sm" />
              </div>
              <div className="flex flex-col gap-1">
                <Label className="text-xs text-slate-500">Até</Label>
                <Input type="date" value={filters.customEnd || ""} onChange={(e) => onChange({ ...filters, customEnd: e.target.value })} className="w-36 h-8 text-sm" />
              </div>
            </>
          )}

          <div className="flex flex-col gap-1">
            <Label className="text-xs text-slate-500">Corredor</Label>
            <Select value={filters.corridor || "all"} onValueChange={(v) => onChange({ ...filters, corridor: v })}>
              <SelectTrigger className="w-36 h-8 text-sm"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                <SelectItem value="Norte">Norte</SelectItem>
                <SelectItem value="Centro">Centro</SelectItem>
                <SelectItem value="Sul">Sul</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {reportCfg.filter((k) => k !== "period" && k !== "corridor").map(renderFilter)}
        </div>
      )}
    </div>
  );
}