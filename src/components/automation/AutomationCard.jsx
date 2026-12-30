import { cn } from "@/lib/utils";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { TRIGGER_ENTITIES, TRIGGER_TYPES, ACTION_TYPES } from "@/lib/automationConfig";
import { format } from "date-fns";
import { Zap, Pencil, Trash2, Clock, CheckCircle, XCircle } from "lucide-react";

const STATUS = {
  success: { label: "Sucesso", color: "text-emerald-400 bg-emerald-500/10", icon: CheckCircle },
  failed: { label: "Falhou", color: "text-red-400 bg-red-500/10", icon: XCircle },
  never: { label: "Nunca executada", color: "text-slate-400 bg-slate-500/10", icon: Clock },
};

export default function AutomationCard({ automation, onEdit, onDelete, onToggle }) {
  let config = {};
  try { config = JSON.parse(automation.config || "{}"); } catch {}
  const trigger = config.trigger || {};
  const tType = TRIGGER_TYPES.find(t => t.key === trigger.type)?.label || "—";
  const tEntity = TRIGGER_ENTITIES.find(e => e.key === trigger.entity)?.label || "";
  const conds = (config.conditions || []).length;
  const acts = (config.actions || []).length;
  const st = STATUS[automation.last_status] || STATUS.never;

  return (
    <div className={cn("rounded-xl border p-4 transition-all", automation.enabled ? "bg-slate-800/60 border-slate-700/50" : "bg-slate-800/30 border-slate-700/30 opacity-60")}>
      <div className="flex items-start justify-between gap-3 mb-2">
        <div className="flex items-center gap-2">
          <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center", automation.enabled ? "bg-blue-600" : "bg-slate-600")}>
            <Zap className="w-4 h-4 text-white" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">{automation.name}</h3>
            {automation.description && <p className="text-xs text-slate-400 truncate max-w-[200px]">{automation.description}</p>}
          </div>
        </div>
        <Switch checked={automation.enabled} onCheckedChange={() => onToggle(automation)} />
      </div>

      <div className="space-y-1.5 text-xs">
        <div className="flex items-center gap-1.5">
          <span className="text-blue-400 font-medium w-16">QUANDO:</span>
          <span className="text-slate-300">{tType}{tEntity ? ` · ${tEntity}` : ""}</span>
        </div>
        {conds > 0 && (
          <div className="flex items-center gap-1.5">
            <span className="text-amber-400 font-medium w-16">SE:</span>
            <span className="text-slate-300">{conds} condição(ões)</span>
          </div>
        )}
        <div className="flex items-center gap-1.5">
          <span className="text-emerald-400 font-medium w-16">ENTÃO:</span>
          <span className="text-slate-300">{acts} acção(ões)</span>
        </div>
      </div>

      <div className="flex items-center justify-between mt-3 pt-2 border-t border-slate-700/50">
        <div className="flex items-center gap-2">
          <span className={cn("text-xs px-2 py-0.5 rounded-full flex items-center gap-1", st.color)}>
            <st.icon className="w-3 h-3" />{st.label}
          </span>
          {automation.execution_count > 0 && <span className="text-xs text-slate-500">{automation.execution_count}x executada</span>}
          {automation.last_executed && <span className="text-xs text-slate-500">{format(new Date(automation.last_executed), "dd/MM HH:mm")}</span>}
        </div>
        <div className="flex gap-1">
          <Button size="icon" variant="ghost" onClick={() => onEdit(automation)} className="h-7 w-7 text-slate-400 hover:text-white hover:bg-slate-700">
            <Pencil className="w-3.5 h-3.5" />
          </Button>
          <Button size="icon" variant="ghost" onClick={() => onDelete(automation)} className="h-7 w-7 text-slate-400 hover:text-red-400 hover:bg-slate-700">
            <Trash2 className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>
    </div>
  );
}