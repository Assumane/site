import { ACTION_TYPES, ACTION_CONFIGS, TRIGGER_ENTITIES } from "@/lib/automationConfig";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Bell, Mail, CheckSquare, Video, FileText, FilePlus, Info, X } from "lucide-react";

const ICONS = { send_notification: Bell, send_email: Mail, create_task: CheckSquare, create_meeting: Video, create_rfq: FileText, create_record: FilePlus, log_message: Info };

export default function ActionBlock({ action, index, onChange, onRemove }) {
  const actionType = ACTION_TYPES.find(t => t.key === action.type);
  const Icon = ICONS[action.type] || Bell;
  const configFields = ACTION_CONFIGS[action.type] || [];

  return (
    <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${actionType?.color || "bg-emerald-600"}`}><Icon className="w-3.5 h-3.5 text-white" /></div>
          <span className="text-sm font-semibold text-white">Acção {index + 1}</span>
        </div>
        <button onClick={onRemove} className="text-slate-400 hover:text-red-400 p-1"><X className="w-4 h-4" /></button>
      </div>
      <div className="space-y-2">
        <div className="space-y-1">
          <Label className="text-xs text-slate-400">Tipo de Acção</Label>
          <Select value={action.type} onValueChange={v => onChange("type", v)}>
            <SelectTrigger className="bg-slate-800 border-slate-700 text-white h-9 text-sm"><SelectValue /></SelectTrigger>
            <SelectContent>{ACTION_TYPES.map(t => <SelectItem key={t.key} value={t.key}>{t.label}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        {configFields.map(field => (
          <div key={field.key} className="space-y-1">
            <Label className="text-xs text-slate-400">{field.label}</Label>
            {field.type === "text" && <Input value={action.config?.[field.key] || ""} onChange={e => onChange(field.key, e.target.value)} placeholder={field.placeholder || ""} className="bg-slate-800 border-slate-700 text-white h-9 text-sm" />}
            {field.type === "textarea" && <Textarea value={action.config?.[field.key] || ""} onChange={e => onChange(field.key, e.target.value)} placeholder={field.placeholder || ""} className="bg-slate-800 border-slate-700 text-white text-sm min-h-[60px]" rows={2} />}
            {field.type === "number" && <Input type="number" value={action.config?.[field.key] || ""} onChange={e => onChange(field.key, e.target.value)} className="bg-slate-800 border-slate-700 text-white h-9 text-sm" />}
            {field.type === "select" && (
              <Select value={action.config?.[field.key] || ""} onValueChange={v => onChange(field.key, v)}>
                <SelectTrigger className="bg-slate-800 border-slate-700 text-white h-9 text-sm"><SelectValue placeholder="Seleccionar..." /></SelectTrigger>
                <SelectContent>{(field.options || []).map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
              </Select>
            )}
            {field.type === "select_entity" && (
              <Select value={action.config?.[field.key] || ""} onValueChange={v => onChange(field.key, v)}>
                <SelectTrigger className="bg-slate-800 border-slate-700 text-white h-9 text-sm"><SelectValue placeholder="Seleccionar..." /></SelectTrigger>
                <SelectContent>{TRIGGER_ENTITIES.map(e => <SelectItem key={e.key} value={e.key}>{e.label}</SelectItem>)}</SelectContent>
              </Select>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}