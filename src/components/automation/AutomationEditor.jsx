import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import TriggerBlock from "./TriggerBlock";
import ConditionBlock from "./ConditionBlock";
import ActionBlock from "./ActionBlock";
import { Zap, Filter, Plus, Save, ArrowDown } from "lucide-react";

const DEFAULT_CONFIG = { trigger: { type: "entity_created", entity: "Equipment" }, conditions: [], actions: [] };

export default function AutomationEditor({ automation, open, onClose, onSave }) {
  const [name, setName] = useState(automation?.name || "");
  const [description, setDescription] = useState(automation?.description || "");
  const [config, setConfig] = useState(() => {
    try {
      const c = JSON.parse(automation?.config || "{}");
      return { trigger: c.trigger || DEFAULT_CONFIG.trigger, conditions: c.conditions || [], actions: c.actions || [] };
    } catch { return { ...DEFAULT_CONFIG }; }
  });

  const updateTrigger = (key, value) => setConfig(c => ({ ...c, trigger: { ...c.trigger, [key]: value } }));
  const addCondition = () => setConfig(c => ({ ...c, conditions: [...c.conditions, { field: "", operator: "equals", value: "" }] }));
  const updateCondition = (i, key, value) => setConfig(c => ({ ...c, conditions: c.conditions.map((cond, idx) => idx === i ? { ...cond, [key]: value } : cond) }));
  const removeCondition = (i) => setConfig(c => ({ ...c, conditions: c.conditions.filter((_, idx) => idx !== i) }));
  const addAction = () => setConfig(c => ({ ...c, actions: [...c.actions, { type: "send_notification", config: {} }] }));
  const updateAction = (i, key, value) => setConfig(c => ({ ...c, actions: c.actions.map((act, idx) => idx === i ? (key === "type" ? { type: value, config: {} } : { ...act, config: { ...act.config, [key]: value } }) : act) }));
  const removeAction = (i) => setConfig(c => ({ ...c, actions: c.actions.filter((_, idx) => idx !== i) }));

  const handleSave = () => {
    if (!name.trim()) return;
    onSave({ name: name.trim(), description: description.trim(), enabled: automation?.enabled ?? true, config: JSON.stringify(config), created_by_name: automation?.created_by_name || "" });
  };

  const Connector = () => <div className="flex justify-center py-0.5"><div className="w-0.5 h-5 bg-slate-600" /><ArrowDown className="w-3 h-3 text-slate-600 -ml-1.5 -mt-1" /></div>;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto bg-slate-900 border-slate-700">
        <DialogHeader>
          <DialogTitle className="text-white flex items-center gap-2"><Zap className="w-5 h-5 text-blue-400" /> {automation ? "Editar Automação" : "Nova Automação"}</DialogTitle>
        </DialogHeader>

        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-2">
            <div className="space-y-1"><Label className="text-xs text-slate-400">Nome *</Label><Input value={name} onChange={e => setName(e.target.value)} placeholder="Ex: Notificar supervisor sobre avarias críticas" className="bg-slate-800 border-slate-700 text-white h-9 text-sm" /></div>
            <div className="space-y-1"><Label className="text-xs text-slate-400">Descrição</Label><Input value={description} onChange={e => setDescription(e.target.value)} placeholder="Descreva o objectivo da automação" className="bg-slate-800 border-slate-700 text-white h-9 text-sm" /></div>
          </div>

          <TriggerBlock trigger={config.trigger} onChange={updateTrigger} />

          <Connector />

          {/* Conditions */}
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2"><div className="w-7 h-7 rounded-lg bg-amber-600 flex items-center justify-center"><Filter className="w-3.5 h-3.5 text-white" /></div><span className="text-sm font-semibold text-white">SE (Condições)</span></div>
            </div>
            {config.conditions.length === 0 ? <p className="text-xs text-slate-500 text-center py-2">Sem condições. A automação executará sempre que o gatilho disparar.</p> : (
              <div className="space-y-2">{config.conditions.map((cond, i) => <ConditionBlock key={i} condition={cond} entity={config.trigger.entity} index={i} onChange={(k, v) => updateCondition(i, k, v)} onRemove={() => removeCondition(i)} />)}</div>
            )}
            <Button size="sm" variant="outline" onClick={addCondition} className="mt-2 border-amber-600/50 text-amber-400 hover:bg-amber-600/10 h-7 text-xs"><Plus className="w-3 h-3 mr-1" />Adicionar Condição</Button>
          </div>

          <Connector />

          {/* Actions */}
          <div className="space-y-2">
            <div className="flex items-center gap-2 mb-1"><div className="w-7 h-7 rounded-lg bg-emerald-600 flex items-center justify-center"><Zap className="w-3.5 h-3.5 text-white" /></div><span className="text-sm font-semibold text-white">ENTÃO (Acções)</span></div>
            {config.actions.length === 0 ? <p className="text-xs text-slate-500 text-center py-2">Sem acções. Adicione pelo menos uma acção.</p> : (
              <div className="space-y-2">{config.actions.map((act, i) => <ActionBlock key={i} action={act} index={i} onChange={(k, v) => updateAction(i, k, v)} onRemove={() => removeAction(i)} />)}</div>
            )}
            <Button size="sm" variant="outline" onClick={addAction} className="border-emerald-600/50 text-emerald-400 hover:bg-emerald-600/10 h-7 text-xs"><Plus className="w-3 h-3 mr-1" />Adicionar Acção</Button>
          </div>

          {/* Save */}
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-700">
            <Button variant="outline" onClick={onClose} className="border-slate-700 text-slate-300 hover:bg-slate-800">Cancelar</Button>
            <Button onClick={handleSave} disabled={!name.trim()} className="bg-blue-600 hover:bg-blue-700"><Save className="w-4 h-4 mr-1.5" />Guardar Automação</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}