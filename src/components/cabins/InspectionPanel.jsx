import { useState, useMemo, useEffect } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import {
  ClipboardCheck, Plus, Trash2, Camera, X, CheckCircle2, AlertTriangle,
  Loader2, Save, FileText, Wrench, TrendingUp
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const CONDITION_OPTIONS = ["Bom", "Regular", "Danificado", "Inoperacional", "Não Aplicável"];
const TEST_OPTIONS = ["Aprovado", "Reprovado", "Não Testado", "Não Aplicável"];
const DAMAGE_SEVERITY = ["Sem dano", "Leve", "Moderado", "Grave", "Crítico"];

const DEFAULT_TEMPLATE = {
  sections: [
    {
      id: "structure", name: "Estrutura e Estado Físico", type: "condition", icon: "🏗️",
      items: [
        { id: "general", name: "Estado geral da cabine", result: "", notes: "", photos: [] },
        { id: "structure", name: "Estrutura física", result: "", notes: "", photos: [] },
        { id: "walls", name: "Paredes", result: "", notes: "", photos: [] },
        { id: "roof", name: "Teto", result: "", notes: "", photos: [] },
        { id: "floor", name: "Piso", result: "", notes: "", photos: [] },
        { id: "doors", name: "Portas", result: "", notes: "", photos: [] },
        { id: "locks", name: "Fechaduras", result: "", notes: "", photos: [] },
        { id: "glass", name: "Vidros", result: "", notes: "", photos: [] },
        { id: "windows", name: "Janelas", result: "", notes: "", photos: [] },
        { id: "corrosion", name: "Sinais de corrosão", result: "", notes: "", photos: [] },
        { id: "infiltration", name: "Infiltrações", result: "", notes: "", photos: [] },
        { id: "damage", name: "Danos físicos", result: "", notes: "", photos: [] },
        { id: "cleanliness", name: "Limpeza/condição geral", result: "", notes: "", photos: [] },
      ]
    },
    {
      id: "components", name: "Hub / Pontas Móveis / Componentes", type: "quantity", icon: "🔧",
      items: [
        { id: "rabes", name: "Hub", prevista: 0, encontrada: 0, danificada: 0, notes: "", photos: [] },
        { id: "pontas_moveis", name: "Pontas móveis", prevista: 0, encontrada: 0, danificada: 0, notes: "", photos: [] },
      ]
    },
    {
      id: "electrical", name: "Carregamento / Alimentação Eléctrica", type: "test", icon: "⚡",
      items: [
        { id: "charging", name: "Carregamento completo", result: "", notes: "", photos: [] },
        { id: "power_input", name: "Entrada de corrente", result: "", notes: "", photos: [] },
        { id: "outlets", name: "Tomadas", result: "", notes: "", photos: [] },
        { id: "cables", name: "Cabos", result: "", notes: "", photos: [] },
        { id: "panel", name: "Quadro eléctrico", result: "", notes: "", photos: [] },
        { id: "breakers", name: "Disjuntores", result: "", notes: "", photos: [] },
        { id: "protections", name: "Proteções", result: "", notes: "", photos: [] },
        { id: "ups", name: "UPS", result: "", notes: "", photos: [] },
        { id: "power_supply", name: "Fonte de alimentação", result: "", notes: "", photos: [] },
        { id: "grounding", name: "Aterramento", result: "", notes: "", photos: [] },
        { id: "lighting", name: "Iluminação", result: "", notes: "", photos: [] },
      ]
    },
    {
      id: "physical", name: "Vidros e Estado Físico Detalhado", type: "damage", icon: "🔍",
      items: [
        { id: "glass_detail", name: "Vidros", result: "", damage_type: "", severity: "", location: "", notes: "", photos: [], needs_repair: false },
        { id: "doors_detail", name: "Portas", result: "", damage_type: "", severity: "", location: "", notes: "", photos: [], needs_repair: false },
        { id: "windows_detail", name: "Janelas", result: "", damage_type: "", severity: "", location: "", notes: "", photos: [], needs_repair: false },
        { id: "locks_detail", name: "Fechaduras", result: "", damage_type: "", severity: "", location: "", notes: "", photos: [], needs_repair: false },
        { id: "structure_detail", name: "Estrutura", result: "", damage_type: "", severity: "", location: "", notes: "", photos: [], needs_repair: false },
        { id: "roof_detail", name: "Teto", result: "", damage_type: "", severity: "", location: "", notes: "", photos: [], needs_repair: false },
        { id: "floor_detail", name: "Piso", result: "", damage_type: "", severity: "", location: "", notes: "", photos: [], needs_repair: false },
        { id: "walls_detail", name: "Paredes", result: "", damage_type: "", severity: "", location: "", notes: "", photos: [], needs_repair: false },
      ]
    },
    {
      id: "custom", name: "Verificações Adicionais", type: "custom", icon: "➕",
      items: []
    }
  ]
};

function calculateCondition(sections) {
  let totalScore = 0, count = 0, problems = 0;
  sections.forEach(sec => {
    sec.items.forEach(item => {
      if (sec.type === "condition" || sec.type === "damage") {
        if (item.result && item.result !== "Não Aplicável") {
          count++;
          if (item.result === "Bom") totalScore += 100;
          else if (item.result === "Regular") { totalScore += 75; problems++; }
          else if (item.result === "Danificado") { totalScore += 25; problems++; }
          else if (item.result === "Inoperacional") { totalScore += 0; problems++; }
        }
      } else if (sec.type === "test") {
        if (item.result && item.result !== "Não Testado" && item.result !== "Não Aplicável") {
          count++;
          if (item.result === "Aprovado") totalScore += 100;
          else if (item.result === "Reprovado") { totalScore += 0; problems++; }
        }
      } else if (sec.type === "quantity") {
        if (item.prevista > 0) {
          count++;
          const ok = (item.encontrada || 0) - (item.danificada || 0);
          const score = (ok / item.prevista) * 100;
          totalScore += score;
          if (score < 100) problems++;
        }
      }
    });
  });
  const index = count > 0 ? Math.round(totalScore / count) : 100;
  let label = "boa";
  if (index < 30) label = "critica";
  else if (index < 60) label = "manutencao";
  else if (index < 85) label = "atencao";
  return { index, label, problems };
}

const CONDITION_LABELS = {
  boa: { text: "Boa condição", emoji: "🟢", color: "bg-emerald-100 text-emerald-700" },
  atencao: { text: "Atenção", emoji: "🟡", color: "bg-yellow-100 text-yellow-700" },
  manutencao: { text: "Necessita manutenção", emoji: "🟠", color: "bg-orange-100 text-orange-700" },
  critica: { text: "Crítica/Inoperacional", emoji: "🔴", color: "bg-red-100 text-red-700" },
};

export default function InspectionPanel({ cabin, currentUser, onClose, onGenerateOM, existingInspections = [] }) {
  const [template, setTemplate] = useState(() => {
    try { return JSON.parse(JSON.stringify(DEFAULT_TEMPLATE)); } catch { return DEFAULT_TEMPLATE; }
  });
  const [activeSection, setActiveSection] = useState(0);
  const [notes, setNotes] = useState("");
  const [customItemDialog, setCustomItemDialog] = useState(false);
  const [uploading, setUploading] = useState(false);
  const queryClient = useQueryClient();

  const { index, label, problems } = useMemo(() => calculateCondition(template.sections), [template]);
  const condCfg = CONDITION_LABELS[label];

  const saveMutation = useMutation({
    mutationFn: async (data) => base44.entities.CabinInspection.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["cabinInspections"] });
      queryClient.invalidateQueries({ queryKey: ["cabins"] });
      toast.success("Inspeção guardada!");
      onClose();
    },
  });

  const handleItemChange = (secIdx, itemIdx, field, value) => {
    setTemplate(prev => {
      const next = JSON.parse(JSON.stringify(prev));
      next.sections[secIdx].items[itemIdx][field] = value;
      if (field === "encontrada" || field === "danificada" || field === "prevista") {
        const item = next.sections[secIdx].items[itemIdx];
        item.falta = Math.max(0, (item.prevista || 0) - (item.encontrada || 0));
        if (item.prevista > 0) {
          const ok = (item.encontrada || 0) - (item.danificada || 0);
          item.estado = ok === item.prevista ? "Completo" : ok === 0 ? "Em falta" : "Parcial";
        }
      }
      return next;
    });
  };

  const handlePhotoUpload = async (secIdx, itemIdx, file) => {
    setUploading(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadPublicFile({ file });
      setTemplate(prev => {
        const next = JSON.parse(JSON.stringify(prev));
        if (!next.sections[secIdx].items[itemIdx].photos) next.sections[secIdx].items[itemIdx].photos = [];
        next.sections[secIdx].items[itemIdx].photos.push({ url: file_url, name: file.name, date: new Date().toISOString() });
        return next;
      });
      toast.success("Foto adicionada!");
    } catch (err) {
      toast.error("Erro ao carregar foto");
    } finally {
      setUploading(false);
    }
  };

  const addCustomItem = (name, resultType) => {
    setTemplate(prev => {
      const next = JSON.parse(JSON.stringify(prev));
      const customSec = next.sections.find(s => s.id === "custom");
      customSec.items.push({
        id: `custom_${Date.now()}`,
        name,
        resultType,
        result: "",
        notes: "",
        photos: [],
      });
      return next;
    });
    setCustomItemDialog(false);
  };

  const handleSave = () => {
    const data = {
      cabin_id: cabin.id,
      cabin_name: cabin.name,
      cabin_code: cabin.code,
      technician_id: currentUser?.id,
      technician_name: currentUser?.full_name,
      inspection_date: new Date().toISOString(),
      sections: JSON.stringify(template.sections),
      condition_index: index,
      condition_label: label,
      problems_found: problems,
      corridor: cabin.corridor,
      notes,
      status: "concluida",
    };
    saveMutation.mutate(data);
  };

  const handleGenerateOMs = () => {
    const problems = [];
    template.sections.forEach(sec => {
      sec.items.forEach(item => {
        if (sec.type === "condition" && ["Danificado", "Inoperacional"].includes(item.result)) {
          problems.push({ component: item.name, problem: `${item.name}: ${item.result}`, notes: item.notes });
        } else if (sec.type === "test" && item.result === "Reprovado") {
          problems.push({ component: item.name, problem: `${item.name}: Reprovado`, notes: item.notes });
        } else if (sec.type === "quantity" && item.falta > 0) {
          problems.push({ component: item.name, problem: `${item.name}: ${item.falta} em falta`, notes: item.notes });
        } else if (sec.type === "damage" && item.needs_repair) {
          problems.push({ component: item.name, problem: `${item.name}: ${item.damage_type || "Danificado"} (${item.severity || ""})`, notes: item.notes });
        }
      });
    });
    if (problems.length === 0) { toast.info("Nenhum problema encontrado para gerar OM."); return; }
    problems.forEach(p => onGenerateOM?.(p));
    toast.success(`${problems.length} OM(s) prontas para geração!`);
  };

  const section = template.sections[activeSection];

  return (
    <div className="fixed inset-0 z-50 flex justify-end" onClick={onClose}>
      <div className="absolute inset-0 bg-black/50" />
      <div className="relative w-full max-w-2xl bg-white shadow-2xl overflow-y-auto" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="sticky top-0 z-10 bg-white border-b border-slate-100 p-4 flex items-center justify-between">
          <div>
            <h3 className="font-bold text-slate-800 flex items-center gap-2"><ClipboardCheck className="w-5 h-5 text-blue-600" />Inspeção e Verificação</h3>
            <p className="text-xs text-slate-400">{cabin.name} · {cabin.code}</p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
        </div>

        {/* Condition banner */}
        <div className={cn("p-3 flex items-center justify-between", condCfg.color)}>
          <div className="flex items-center gap-2">
            <span className="text-2xl">{condCfg.emoji}</span>
            <div>
              <p className="font-bold text-sm">{condCfg.text}</p>
              <p className="text-xs opacity-80">Índice: {index}% · {problems} problema(s)</p>
            </div>
          </div>
          <div className="flex gap-1.5">
            <Button onClick={handleGenerateOMs} size="sm" variant="outline" className="bg-white/50">
              <Wrench className="w-3 h-3 mr-1" />Gerar OMs
            </Button>
            <Button onClick={handleSave} disabled={saveMutation.isPending} size="sm" className="bg-blue-600 hover:bg-blue-700">
              {saveMutation.isPending ? <Loader2 className="w-3 h-3 mr-1 animate-spin" /> : <Save className="w-3 h-3 mr-1" />}Guardar
            </Button>
          </div>
        </div>

        {/* Section tabs */}
        <div className="flex gap-1 p-2 overflow-x-auto bg-slate-50 border-b border-slate-100">
          {template.sections.map((sec, idx) => (
            <button key={sec.id} onClick={() => setActiveSection(idx)}
              className={cn("flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap transition-all",
                activeSection === idx ? "bg-slate-900 text-white shadow" : "bg-white text-slate-600 hover:bg-slate-100")}>
              <span>{sec.icon}</span>{sec.name}
            </button>
          ))}
        </div>

        {/* Section content */}
        <div className="p-4 space-y-3">
          {section.type === "quantity" && (
            <div className="bg-blue-50 rounded-lg p-2 text-xs text-blue-700">
              💡 O sistema calcula automaticamente: Em falta = Prevista − Encontrada
            </div>
          )}

          {section.items.map((item, itemIdx) => (
            <InspectionItem key={item.id} section={section} item={item} itemIdx={itemIdx}
              onItemChange={(field, value) => handleItemChange(activeSection, itemIdx, field, value)}
              onPhotoUpload={(file) => handlePhotoUpload(activeSection, itemIdx, file)}
              uploading={uploading} />
          ))}

          {section.id === "custom" && (
            <button onClick={() => setCustomItemDialog(true)}
              className="w-full p-3 rounded-xl border-2 border-dashed border-slate-200 text-slate-400 hover:border-blue-300 hover:text-blue-500 text-sm flex items-center justify-center gap-1.5">
              <Plus className="w-4 h-4" />Adicionar verificação
            </button>
          )}

          {/* Notes */}
          <div className="pt-3 border-t border-slate-100">
            <Label>Observações Gerais da Inspeção</Label>
            <Textarea value={notes} onChange={e => setNotes(e.target.value)} rows={3} placeholder="Observações sobre a inspeção..." />
          </div>

          {/* Previous inspections summary */}
          {existingInspections.length > 0 && (
            <div className="pt-3 border-t border-slate-100">
              <h4 className="text-sm font-bold text-slate-700 mb-2 flex items-center gap-1.5"><FileText className="w-4 h-4" />Inspeções Anteriores ({existingInspections.length})</h4>
              <div className="space-y-1.5">
                {existingInspections.slice(0, 5).map(insp => {
                  const cfg = CONDITION_LABELS[insp.condition_label] || CONDITION_LABELS.boa;
                  return (
                    <div key={insp.id} className="flex items-center justify-between p-2 rounded-lg bg-slate-50">
                      <div>
                        <p className="text-xs text-slate-700">{new Date(insp.inspection_date).toLocaleDateString("pt")} · {insp.technician_name || "—"}</p>
                        <p className="text-[10px] text-slate-400">{insp.problems_found || 0} problemas</p>
                      </div>
                      <span className={cn("text-xs font-bold px-2 py-0.5 rounded-full", cfg.color)}>{cfg.emoji} {insp.condition_index}%</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {customItemDialog && (
          <CustomItemDialog onClose={() => setCustomItemDialog(false)} onAdd={addCustomItem} />
        )}
      </div>
    </div>
  );
}

function InspectionItem({ section, item, itemIdx, onItemChange, onPhotoUpload, uploading }) {
  const [showDetails, setShowDetails] = useState(false);
  const hasProblem = (section.type === "condition" && ["Danificado", "Inoperacional"].includes(item.result)) ||
    (section.type === "test" && item.result === "Reprovado") ||
    (section.type === "quantity" && item.falta > 0) ||
    (section.type === "damage" && item.needs_repair);

  return (
    <div className={cn("rounded-xl border p-3", hasProblem ? "border-red-200 bg-red-50/30" : "border-slate-100")}>
      <div className="flex items-center justify-between mb-2">
        <p className="text-sm font-bold text-slate-800">{item.name}</p>
        {hasProblem && <AlertTriangle className="w-4 h-4 text-red-500" />}
      </div>

      {section.type === "condition" && (
        <Select value={item.result || ""} onValueChange={v => onItemChange("result", v)}>
          <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Seleccionar estado" /></SelectTrigger>
          <SelectContent>{CONDITION_OPTIONS.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
        </Select>
      )}

      {section.type === "test" && (
        <Select value={item.result || ""} onValueChange={v => onItemChange("result", v)}>
          <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Resultado do teste" /></SelectTrigger>
          <SelectContent>{TEST_OPTIONS.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
        </Select>
      )}

      {section.type === "quantity" && (
        <div className="grid grid-cols-4 gap-2">
          <div>
            <Label className="text-[10px]">Prevista</Label>
            <Input type="number" value={item.prevista || 0} onChange={e => onItemChange("prevista", +e.target.value)} className="h-8 text-xs" />
          </div>
          <div>
            <Label className="text-[10px]">Encontrada</Label>
            <Input type="number" value={item.encontrada || 0} onChange={e => onItemChange("encontrada", +e.target.value)} className="h-8 text-xs" />
          </div>
          <div>
            <Label className="text-[10px]">Em Falta</Label>
            <Input value={item.falta || 0} disabled className="h-8 text-xs bg-slate-50" />
          </div>
          <div>
            <Label className="text-[10px]">Danificada</Label>
            <Input type="number" value={item.danificada || 0} onChange={e => onItemChange("danificada", +e.target.value)} className="h-8 text-xs" />
          </div>
          {item.estado && <p className="col-span-4 text-[10px] text-slate-500">Estado: <strong>{item.estado}</strong></p>}
        </div>
      )}

      {section.type === "damage" && (
        <div className="space-y-2">
          <Select value={item.result || ""} onValueChange={v => onItemChange("result", v)}>
            <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Estado" /></SelectTrigger>
            <SelectContent>{CONDITION_OPTIONS.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
          </Select>
          {item.result && item.result !== "Bom" && item.result !== "Não Aplicável" && (
            <>
              <div className="grid grid-cols-2 gap-2">
                <Input value={item.damage_type || ""} onChange={e => onItemChange("damage_type", e.target.value)} placeholder="Tipo de dano" className="h-8 text-xs" />
                <Select value={item.severity || ""} onValueChange={v => onItemChange("severity", v)}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Gravidade" /></SelectTrigger>
                  <SelectContent>{DAMAGE_SEVERITY.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <Input value={item.location || ""} onChange={e => onItemChange("location", e.target.value)} placeholder="Localização do dano" className="h-8 text-xs" />
              <label className="flex items-center gap-2 text-xs">
                <input type="checkbox" checked={item.needs_repair || false} onChange={e => onItemChange("needs_repair", e.target.checked)} />
                Necessita reparação (gerar OM)
              </label>
            </>
          )}
        </div>
      )}

      {section.type === "custom" && (
        <Select value={item.result || ""} onValueChange={v => onItemChange("result", v)}>
          <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Resultado" /></SelectTrigger>
          <SelectContent>
            {["Conforme", "Não Conforme", "Funciona", "Não funciona", "Bom", "Regular", "Danificado"].map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}
          </SelectContent>
        </Select>
      )}

      {/* Notes + Photos toggle */}
      <button onClick={() => setShowDetails(!showDetails)} className="text-[10px] text-blue-600 hover:underline mt-2">
        {showDetails ? "▼" : "▶"} Observações & Fotos {(item.photos?.length || 0) > 0 && `(${item.photos.length})`}
      </button>
      {showDetails && (
        <div className="mt-2 space-y-2">
          <Textarea value={item.notes || ""} onChange={e => onItemChange("notes", e.target.value)} rows={2} placeholder="Observações..." className="text-xs" />
          <PhotoUploader photos={item.photos || []} onUpload={onPhotoUpload} uploading={uploading} onRemove={(idx) => {
            const newPhotos = (item.photos || []).filter((_, i) => i !== idx);
            onItemChange("photos", newPhotos);
          }} />
        </div>
      )}
    </div>
  );
}

function PhotoUploader({ photos, onUpload, uploading, onRemove }) {
  return (
    <div className="space-y-2">
      <div className="flex gap-2 flex-wrap">
        {photos.map((photo, idx) => (
          <div key={idx} className="relative group">
            <img src={photo.url} alt={photo.name} className="w-16 h-16 rounded-lg object-cover border border-slate-200" />
            <button onClick={() => onRemove(idx)} className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-500 text-white text-[10px] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"><X className="w-2.5 h-2.5" /></button>
          </div>
        ))}
        <label className="w-16 h-16 rounded-lg border-2 border-dashed border-slate-200 flex items-center justify-center cursor-pointer hover:border-blue-300 transition-colors">
          {uploading ? <Loader2 className="w-5 h-5 text-blue-400 animate-spin" /> : <Camera className="w-5 h-5 text-slate-400" />}
          <input type="file" accept="image/*" capture="environment" className="hidden" onChange={e => { if (e.target.files[0]) onUpload(e.target.files[0]); e.target.value = ""; }} />
        </label>
      </div>
    </div>
  );
}

function CustomItemDialog({ onClose, onAdd }) {
  const [name, setName] = useState("");
  const [resultType, setResultType] = useState("condition");

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="max-w-sm">
        <DialogHeader><DialogTitle>Adicionar Verificação</DialogTitle></DialogHeader>
        <div className="space-y-3 py-2">
          <div><Label>Nome da verificação *</Label><Input value={name} onChange={e => setName(e.target.value)} placeholder="Ex: Extintor" /></div>
          <div>
            <Label>Tipo de resultado</Label>
            <Select value={resultType} onValueChange={setResultType}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="condition">Bom/Regular/Danificado/Inoperacional</SelectItem>
                <SelectItem value="test">Aprovado/Reprovado</SelectItem>
                <SelectItem value="conformity">Conforme/Não Conforme</SelectItem>
                <SelectItem value="function">Funciona/Não funciona</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button onClick={() => { if (name) onAdd(name, resultType); }} disabled={!name}>Adicionar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}