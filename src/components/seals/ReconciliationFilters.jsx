import { useMemo } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Filter, X, RotateCcw } from "lucide-react";
import { CORRIDORS, SEAL_TYPES, AGE_BUCKETS } from "@/lib/sealReconciliationStats";

/**
 * Barra de filtros dinâmicos da Reconciliação de Selos.
 * props:
 *  - filters, onChange(partial), onReset
 *  - terminals (lista de terminais/localizações disponíveis nos dados)
 */
export default function ReconciliationFilters({ filters, onChange, onReset, terminals = [] }) {
  const hasActive = useMemo(
    () => Object.values(filters).some(v => v && v !== "all" && v !== ""),
    [filters]
  );

  return (
    <div className="bg-white/95 rounded-xl border border-slate-100 shadow-sm p-4 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-slate-700">
          <Filter className="w-4 h-4 text-blue-600" />
          <h3 className="text-sm font-semibold">Filtros de Análise</h3>
          {hasActive && (
            <span className="text-[10px] bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded-full font-bold">
              {Object.values(filters).filter(v => v && v !== "all" && v !== "").length} activo(s)
            </span>
          )}
        </div>
        {hasActive && (
          <Button variant="ghost" size="sm" onClick={onReset} className="text-slate-500 hover:text-slate-700">
            <RotateCcw className="w-3.5 h-3.5 mr-1" />Limpar
          </Button>
        )}
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
        {/* Período */}
        <div className="space-y-1">
          <Label className="text-xs text-slate-500">Data inicial</Label>
          <Input
            type="date"
            value={filters.dateFrom || ""}
            onChange={e => onChange({ dateFrom: e.target.value })}
            className="h-9 text-sm"
          />
        </div>
        <div className="space-y-1">
          <Label className="text-xs text-slate-500">Data final</Label>
          <Input
            type="date"
            value={filters.dateTo || ""}
            onChange={e => onChange({ dateTo: e.target.value })}
            className="h-9 text-sm"
          />
        </div>

        {/* Corredor */}
        <div className="space-y-1">
          <Label className="text-xs text-slate-500">Corredor</Label>
          <Select value={filters.corridor || "all"} onValueChange={v => onChange({ corridor: v })}>
            <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Todos" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os corredores</SelectItem>
              {CORRIDORS.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        {/* Terminal / localização */}
        <div className="space-y-1">
          <Label className="text-xs text-slate-500">Terminal / Localização</Label>
          <Select value={filters.terminal || "all"} onValueChange={v => onChange({ terminal: v })}>
            <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Todos" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os terminais</SelectItem>
              {terminals.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        {/* Tipo de selo */}
        <div className="space-y-1">
          <Label className="text-xs text-slate-500">Tipo de selo</Label>
          <Select value={filters.sealType || "all"} onValueChange={v => onChange({ sealType: v })}>
            <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Todos" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os tipos</SelectItem>
              {SEAL_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        {/* Estado de reconciliação */}
        <div className="space-y-1">
          <Label className="text-xs text-slate-500">Estado de reconciliação</Label>
          <Select value={filters.status || "all"} onValueChange={v => onChange({ status: v })}>
            <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Todos" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os estados</SelectItem>
              <SelectItem value="confirmado">Confirmados</SelectItem>
              <SelectItem value="pendente">Pendentes</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Intervalo de antiguidade */}
        <div className="space-y-1">
          <Label className="text-xs text-slate-500">Antiguidade</Label>
          <Select value={filters.ageBucket || "all"} onValueChange={v => onChange({ ageBucket: v })}>
            <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Todos" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Qualquer antiguidade</SelectItem>
              {AGE_BUCKETS.map(b => <SelectItem key={b.key} value={b.key}>{b.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        {/* Identificador do selo */}
        <div className="space-y-1">
          <Label className="text-xs text-slate-500">Identificador do selo</Label>
          <Input
            value={filters.sealId || ""}
            onChange={e => onChange({ sealId: e.target.value })}
            placeholder="Nº do selo"
            className="h-9 text-sm"
          />
        </div>

        {/* Código QR */}
        <div className="space-y-1">
          <Label className="text-xs text-slate-500">Código QR</Label>
          <Input
            value={filters.qrCode || ""}
            onChange={e => onChange({ qrCode: e.target.value })}
            placeholder="QR Code"
            className="h-9 text-sm"
          />
        </div>

        {/* Responsável pela validação */}
        <div className="space-y-1">
          <Label className="text-xs text-slate-500">Responsável pela validação</Label>
          <Input
            value={filters.validator || ""}
            onChange={e => onChange({ validator: e.target.value })}
            placeholder="Nome do responsável"
            className="h-9 text-sm"
          />
        </div>
      </div>

      {hasActive && (
        <div className="flex flex-wrap gap-1.5 pt-1">
          {Object.entries(filters).map(([k, v]) => {
            if (!v || v === "all") return null;
            return (
              <span key={k} className="inline-flex items-center gap-1 bg-slate-100 text-slate-600 text-xs px-2 py-0.5 rounded-full">
                {labelFor(k)}: {String(v)}
                <button onClick={() => onChange({ [k]: k === "dateFrom" || k === "dateTo" ? "" : "all" })}>
                  <X className="w-3 h-3" />
                </button>
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}

const LABELS = {
  dateFrom: "Início", dateTo: "Fim", corridor: "Corredor", terminal: "Terminal",
  sealType: "Tipo", status: "Estado", ageBucket: "Antiguidade",
  sealId: "Selo", qrCode: "QR", validator: "Responsável",
};
const labelFor = (k) => LABELS[k] || k;