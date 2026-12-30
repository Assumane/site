import { TRIGGER_TYPES, TRIGGER_ENTITIES, ENTITY_FIELDS } from "@/lib/automationConfig";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Zap } from "lucide-react";

export default function TriggerBlock({ trigger, onChange }) {
  const showEntity = trigger.type !== "stock_low";
  const showField = trigger.type === "field_changed";
  const fields = ENTITY_FIELDS[trigger.entity] || [];

  return (
    <div className="rounded-xl border border-blue-500/30 bg-blue-500/5 p-3">
      <div className="flex items-center gap-2 mb-3">
        <div className="w-7 h-7 rounded-lg bg-blue-600 flex items-center justify-center"><Zap className="w-3.5 h-3.5 text-white" /></div>
        <span className="text-sm font-semibold text-white">QUANDO (Gatilho)</span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <div className="space-y-1">
          <Label className="text-xs text-slate-400">Evento</Label>
          <Select value={trigger.type || "entity_created"} onValueChange={v => onChange("type", v)}>
            <SelectTrigger className="bg-slate-800 border-slate-700 text-white h-9 text-sm"><SelectValue /></SelectTrigger>
            <SelectContent>{TRIGGER_TYPES.map(t => <SelectItem key={t.key} value={t.key}>{t.label}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        {showEntity && (
          <div className="space-y-1">
            <Label className="text-xs text-slate-400">Entidade</Label>
            <Select value={trigger.entity || ""} onValueChange={v => onChange("entity", v)}>
              <SelectTrigger className="bg-slate-800 border-slate-700 text-white h-9 text-sm"><SelectValue placeholder="Seleccionar..." /></SelectTrigger>
              <SelectContent>{TRIGGER_ENTITIES.map(e => <SelectItem key={e.key} value={e.key}>{e.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        )}
        {trigger.type === "stock_low" && (
          <div className="flex items-end"><p className="text-xs text-slate-400">Monitoriza automaticamente peças com stock ≤ mínimo.</p></div>
        )}
        {trigger.type === "scheduled" && (
          <div className="flex items-end"><p className="text-xs text-slate-400">Verificação periódica a cada 5 minutos.</p></div>
        )}
      </div>
      {showField && (
        <div className="mt-2 space-y-1">
          <Label className="text-xs text-slate-400">Campo a Monitorizar</Label>
          <Select value={trigger.field || ""} onValueChange={v => onChange("field", v)}>
            <SelectTrigger className="bg-slate-800 border-slate-700 text-white h-9 text-sm"><SelectValue placeholder="Seleccionar campo..." /></SelectTrigger>
            <SelectContent>{fields.map(f => <SelectItem key={f.key} value={f.key}>{f.label}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      )}
    </div>
  );
}