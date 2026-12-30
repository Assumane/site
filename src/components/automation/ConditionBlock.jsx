import { ENTITY_FIELDS, CONDITION_OPERATORS } from "@/lib/automationConfig";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { X } from "lucide-react";

const NO_VALUE_OPS = ["is_empty", "is_not_empty"];
const DATE_OPS = ["days_until", "days_since"];

export default function ConditionBlock({ condition, entity, index, onChange, onRemove }) {
  const fields = ENTITY_FIELDS[entity] || [];
  const selectedField = fields.find(f => f.key === condition.field);
  const fieldType = selectedField?.type || "string";
  const needsValue = !NO_VALUE_OPS.includes(condition.operator);
  const isDateOp = DATE_OPS.includes(condition.operator);

  const renderValue = () => {
    if (!needsValue) return null;
    if (isDateOp) return <Input type="number" value={condition.value || ""} onChange={e => onChange("value", e.target.value)} placeholder="Nº de dias" className="bg-slate-800 border-slate-700 text-white h-9 text-sm" />;
    if (fieldType === "enum") return (
      <Select value={condition.value || ""} onValueChange={v => onChange("value", v)}>
        <SelectTrigger className="bg-slate-800 border-slate-700 text-white h-9 text-sm"><SelectValue placeholder="Valor..." /></SelectTrigger>
        <SelectContent>{(selectedField?.options || []).map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
      </Select>
    );
    if (fieldType === "number") return <Input type="number" value={condition.value || ""} onChange={e => onChange("value", e.target.value)} placeholder="Valor" className="bg-slate-800 border-slate-700 text-white h-9 text-sm" />;
    if (fieldType === "date") return <Input type="date" value={condition.value || ""} onChange={e => onChange("value", e.target.value)} className="bg-slate-800 border-slate-700 text-white h-9 text-sm" />;
    return <Input value={condition.value || ""} onChange={e => onChange("value", e.target.value)} placeholder="Valor" className="bg-slate-800 border-slate-700 text-white h-9 text-sm" />;
  };

  return (
    <div className="flex items-end gap-2">
      <div className="flex-1 space-y-1">
        <Label className="text-xs text-slate-400">Campo</Label>
        <Select value={condition.field || ""} onValueChange={v => onChange("field", v)}>
          <SelectTrigger className="bg-slate-800 border-slate-700 text-white h-9 text-sm"><SelectValue placeholder="Seleccionar..." /></SelectTrigger>
          <SelectContent>{fields.map(f => <SelectItem key={f.key} value={f.key}>{f.label}</SelectItem>)}{selectedField && !fields.find(f => f.key === condition.field) && <SelectItem value={condition.field}>{condition.field}</SelectItem>}</SelectContent>
        </Select>
      </div>
      <div className="flex-1 space-y-1">
        <Label className="text-xs text-slate-400">Operador</Label>
        <Select value={condition.operator || "equals"} onValueChange={v => onChange("operator", v)}>
          <SelectTrigger className="bg-slate-800 border-slate-700 text-white h-9 text-sm"><SelectValue /></SelectTrigger>
          <SelectContent>{CONDITION_OPERATORS.map(o => <SelectItem key={o.key} value={o.key}>{o.label}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      {needsValue && (
        <div className="flex-1 space-y-1">
          <Label className="text-xs text-slate-400">Valor</Label>
          {renderValue()}
        </div>
      )}
      <button onClick={onRemove} className="h-9 w-9 flex items-center justify-center rounded-lg text-slate-400 hover:text-red-400 hover:bg-slate-700 transition-colors flex-shrink-0">
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}