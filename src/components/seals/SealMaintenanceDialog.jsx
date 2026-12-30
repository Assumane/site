import { useState, useMemo } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Loader2, Wrench, Plus, Minus, LogIn, LogOut } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const DAMAGE_TYPES = [
  { value: "cabo-rebentado", label: "Cabo Rebentado" },
  { value: "falta-posicionamento-geografico", label: "Falta Posicionamento Geográfico" },
  { value: "problema-leds", label: "Problema LEDs" },
  { value: "bateria-danificada", label: "Bateria Danificada" },
  { value: "ponta-fixa-movel-danificada", label: "Ponta Fixa/Móvel Danificada" },
  { value: "placa-simcard-danificada", label: "Placa SIMCard Danificada" },
  { value: "selo-extraviado", label: "Selo Extraviado" },
  { value: "outro", label: "Outro" },
];

export default function SealMaintenanceDialog({ open, onClose, equipment, parts }) {
  const [mode, setMode] = useState("entrada"); // entrada | fecho
  const [reason, setReason] = useState("");
  const [damageType, setDamageType] = useState("");
  const [damageCategory, setDamageCategory] = useState("");
  const [damageDescription, setDamageDescription] = useState("");
  const [diagnosisNotes, setDiagnosisNotes] = useState("");
  const [entryDate, setEntryDate] = useState(new Date().toISOString().slice(0, 16));
  // fecho
  const [repairParts, setRepairParts] = useState([{ part_id: "", quantity: 1 }]);
  const [repairNotes, setRepairNotes] = useState("");
  const [testResult, setTestResult] = useState("nao_aplicavel");
  const [testNotes, setTestNotes] = useState("");
  const [exitState, setExitState] = useState("reparado");
  const [exitDate, setExitDate] = useState(new Date().toISOString().slice(0, 16));
  const [submitting, setSubmitting] = useState(false);

  const queryClient = useQueryClient();

  const reset = () => {
    setReason(""); setDamageType(""); setDamageCategory(""); setDamageDescription("");
    setDiagnosisNotes(""); setRepairParts([{ part_id: "", quantity: 1 }]);
    setRepairNotes(""); setTestResult("nao_aplicavel");
    setTestNotes(""); setExitState("reparado");
    setEntryDate(new Date().toISOString().slice(0, 16));
    setExitDate(new Date().toISOString().slice(0, 16));
  };

  const handleClose = () => { reset(); onClose(); };

  const consumibleParts = useMemo(
    () => (parts || []).filter((p) => p.material_type === "consumivel" && (!equipment || p.corridor === equipment.corridor)),
    [parts, equipment]
  );

  const addPart = () => setRepairParts((p) => [...p, { part_id: "", quantity: 1 }]);
  const removePart = (i) => setRepairParts((p) => p.filter((_, idx) => idx !== i));
  const updatePart = (i, k, v) => setRepairParts((p) => p.map((item, idx) => (idx === i ? { ...item, [k]: v } : item)));

  // Cálculo automático do custo a partir do cadastro de peças (preço registado).
  const autoCost = useMemo(() => {
    return repairParts.reduce((sum, rp) => {
      if (!rp.part_id) return sum;
      const part = consumibleParts.find((p) => p.id === rp.part_id);
      const unit = Number(part?.cost) || 0;
      return sum + unit * (Number(rp.quantity) || 0);
    }, 0);
  }, [repairParts, consumibleParts]);

  const hasPartsWithoutPrice = useMemo(
    () => repairParts.some((rp) => {
      if (!rp.part_id) return false;
      const part = consumibleParts.find((p) => p.id === rp.part_id);
      return part && (!Number(part.cost) || Number(part.cost) === 0);
    }),
    [repairParts, consumibleParts]
  );

  const fmtMZN = (v) => `${(v || 0).toLocaleString("pt-PT", { minimumFractionDigits: 0, maximumFractionDigits: 2 })} MZN`;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!equipment) return;
    setSubmitting(true);
    try {
      const payload = { equipment_id: equipment.id };
      if (mode === "entrada") {
        payload.action = "entrada";
        payload.entry_date = new Date(entryDate).toISOString();
        payload.reason = reason;
        payload.damage_type = damageType;
        payload.damage_category = damageCategory;
        payload.damage_description = damageDescription;
        payload.diagnosis_notes = diagnosisNotes;
      } else {
        payload.action = "fecho";
        // O preço unitário é resolvido server-side a partir do cadastro de peças.
        // O cliente envia apenas part_id e quantity — sem preços arbitrários.
        payload.repair_parts = repairParts.filter((p) => p.part_id).map((rp) => ({
          part_id: rp.part_id,
          quantity: rp.quantity,
        }));
        payload.repair_notes = repairNotes;
        payload.test_result = testResult;
        payload.test_notes = testNotes;
        payload.exit_state = exitState;
        payload.exit_date = new Date(exitDate).toISOString();
        payload.repair_date = new Date(exitDate).toISOString();
      }
      const res = await base44.functions.invoke("registerSealMaintenance", payload);
      if (res?.data?.error) throw new Error(res.data.error);
      if (res?.data?.low_stock?.length) {
        res.data.low_stock.forEach((ls) => toast.warning(`⚠️ Stock baixo: "${ls.name}" — ${ls.stock} un.`));
      }
      queryClient.invalidateQueries({ queryKey: ["equipment"] });
      queryClient.invalidateQueries({ queryKey: ["seal-maintenance-entries", equipment.id] });
      queryClient.invalidateQueries({ queryKey: ["seal-maintenance-stats"] });
      queryClient.invalidateQueries({ queryKey: ["seal-maintenance-finance"] });
      queryClient.invalidateQueries({ queryKey: ["parts"] });
      queryClient.invalidateQueries({ queryKey: ["partMovements"] });
      toast.success(mode === "entrada" ? "Entrada na manutenção registada!" : "Intervenção concluída!");
      handleClose();
    } catch (err) {
      toast.error(err.message || "Erro ao registar manutenção");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-lg max-h-[92vh] overflow-y-auto bg-slate-50">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-slate-800">
            <Wrench className="w-5 h-5 text-blue-600" />Histórico de Manutenção — {equipment?.equipment_number}
          </DialogTitle>
        </DialogHeader>

        {/* Mode toggle */}
        <div className="grid grid-cols-2 gap-2 mb-3">
          <button type="button" onClick={() => setMode("entrada")}
            className={cn("rounded-xl border-2 px-3 py-2.5 text-sm font-semibold transition-all flex items-center justify-center gap-2",
              mode === "entrada" ? "border-blue-500 bg-blue-50 text-blue-700" : "border-slate-200 bg-white text-slate-500 hover:border-blue-300")}>
            <LogIn className="w-4 h-4" />Nova Entrada
          </button>
          <button type="button" onClick={() => setMode("fecho")}
            className={cn("rounded-xl border-2 px-3 py-2.5 text-sm font-semibold transition-all flex items-center justify-center gap-2",
              mode === "fecho" ? "border-emerald-500 bg-emerald-50 text-emerald-700" : "border-slate-200 bg-white text-slate-500 hover:border-emerald-300")}>
            <LogOut className="w-4 h-4" />Concluir Intervenção
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          {mode === "entrada" ? (
            <>
              <div>
                <Label className="text-xs text-slate-600">Data e hora da entrada *</Label>
                <Input type="datetime-local" value={entryDate} onChange={(e) => setEntryDate(e.target.value)} className="mt-1" required />
              </div>
              <div>
                <Label className="text-xs text-slate-600">Motivo da avaria</Label>
                <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Resumo do motivo" className="mt-1" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label className="text-xs text-slate-600">Categoria</Label>
                  <Select value={damageCategory || "_none"} onValueChange={(v) => setDamageCategory(v === "_none" ? "" : v)}>
                    <SelectTrigger className="mt-1"><SelectValue placeholder="—" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="_none">—</SelectItem>
                      <SelectItem value="funcional">Funcional</SelectItem>
                      <SelectItem value="fisico">Físico</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-xs text-slate-600">Tipo de avaria</Label>
                  <Select value={damageType || "_none"} onValueChange={(v) => setDamageType(v === "_none" ? "" : v)}>
                    <SelectTrigger className="mt-1"><SelectValue placeholder="—" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="_none">—</SelectItem>
                      {DAMAGE_TYPES.map((d) => <SelectItem key={d.value} value={d.value}>{d.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div>
                <Label className="text-xs text-slate-600">Descrição detalhada</Label>
                <Textarea value={damageDescription} onChange={(e) => setDamageDescription(e.target.value)} rows={2} className="mt-1" />
              </div>
              <div>
                <Label className="text-xs text-slate-600">Diagnóstico técnico</Label>
                <Textarea value={diagnosisNotes} onChange={(e) => setDiagnosisNotes(e.target.value)} rows={2} className="mt-1" placeholder="Notas do diagnóstico inicial..." />
              </div>
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-2 text-[11px] text-blue-700">
                O selo será marcado como <strong>Sob Manutenção</strong>. O contador individual de entradas é incrementado automaticamente.
              </div>
            </>
          ) : (
            <>
              <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-2 text-[11px] text-emerald-700">
                Fecha a intervenção em curso. O stock de consumíveis é deduzido e o tempo de indisponibilidade calculado.
              </div>
              <div>
                <Label className="text-xs text-slate-600">Data de conclusão *</Label>
                <Input type="datetime-local" value={exitDate} onChange={(e) => setExitDate(e.target.value)} className="mt-1" required />
              </div>
              <div>
                <Label className="text-xs text-slate-600">Consumíveis utilizados</Label>
                <div className="space-y-2 mt-1 border-2 border-emerald-200 rounded-xl p-2 bg-emerald-50/60">
                  {repairParts.map((rp, i) => {
                    const part = consumibleParts.find((p) => p.id === rp.part_id);
                    const unit = Number(part?.cost) || 0;
                    const lineTotal = unit * (Number(rp.quantity) || 0);
                    return (
                      <div key={i} className="space-y-1">
                        <div className="flex gap-2 items-center">
                          <Select value={rp.part_id || "_none"} onValueChange={(v) => updatePart(i, "part_id", v === "_none" ? "" : v)}>
                            <SelectTrigger className="flex-1 text-xs h-8"><SelectValue placeholder="Consumível" /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="_none">—</SelectItem>
                              {consumibleParts.map((p) => <SelectItem key={p.id} value={p.id}>{p.name} ({p.code}) — Stock: {p.current_stock}</SelectItem>)}
                            </SelectContent>
                          </Select>
                          <Input type="number" min={1} value={rp.quantity} onChange={(e) => updatePart(i, "quantity", parseInt(e.target.value) || 1)} className="w-16 text-xs h-8" />
                          <Button type="button" size="icon" variant="ghost" onClick={() => removePart(i)} className="h-7 w-7 text-red-400"><Minus className="w-3.5 h-3.5" /></Button>
                        </div>
                        {rp.part_id && (
                          <div className="pl-1 text-[10px] space-y-0.5">
                            <div className="flex justify-between items-center">
                              <span className="text-slate-500">
                                Preço unit.: {unit > 0 ? fmtMZN(unit) : <span className="text-amber-600 font-semibold">Preço não definido</span>}
                              </span>
                              {unit > 0 && (
                                <span className="text-slate-600 font-semibold">
                                  {fmtMZN(unit)} × {Number(rp.quantity) || 0} = {fmtMZN(lineTotal)}
                                </span>
                              )}
                            </div>
                            {unit > 0 && (
                              <div className="text-slate-400 text-[9px] italic">
                                Fórmula: preço de cada unidade × quantidade de unidades
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                  <Button type="button" size="sm" variant="outline" onClick={addPart} className="h-7 text-xs"><Plus className="w-3 h-3 mr-1" />Adicionar</Button>
                </div>
                {hasPartsWithoutPrice && (
                  <div className="mt-1.5 bg-amber-50 border border-amber-200 rounded-lg p-2 text-[10px] text-amber-700">
                    Algumas peças não têm preço cadastrado. Actualize o cadastro de peças para contabilizar os custos correctamente.
                  </div>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label className="text-xs text-slate-600">Resultado do teste</Label>
                  <Select value={testResult} onValueChange={setTestResult}>
                    <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="passou">Passou</SelectItem>
                      <SelectItem value="nao_passou">Não Passou</SelectItem>
                      <SelectItem value="nao_aplicavel">Não Aplicável</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-xs text-slate-600">Estado de saída</Label>
                  <Select value={exitState} onValueChange={setExitState}>
                    <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="reparado">Reparado</SelectItem>
                      <SelectItem value="disponivel">Disponível</SelectItem>
                      <SelectItem value="bloqueado">Bloqueado</SelectItem>
                      <SelectItem value="retirado">Retirado (requer aprovação)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-emerald-700">Custo total da manutenção (auto-calculado)</span>
                  <span className="text-lg font-bold text-emerald-800">{fmtMZN(autoCost)}</span>
                </div>
                <p className="text-[10px] text-emerald-600 mt-1">
                  Fórmula: para cada peça, custo = preço de cada unidade × quantidade de unidades. O total é a soma de todas as peças. O preço é registado como snapshot no momento da reparação.
                </p>
              </div>
              <div>
                <Label className="text-xs text-slate-600">Notas da reparação</Label>
                <Textarea value={repairNotes} onChange={(e) => setRepairNotes(e.target.value)} rows={2} className="mt-1" />
              </div>
              <div>
                <Label className="text-xs text-slate-600">Notas do teste</Label>
                <Textarea value={testNotes} onChange={(e) => setTestNotes(e.target.value)} rows={1} className="mt-1" />
              </div>
            </>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
            <Button type="button" variant="outline" onClick={handleClose}>Cancelar</Button>
            <Button type="submit" disabled={submitting || !equipment}
              className={cn(mode === "entrada" ? "bg-blue-600 hover:bg-blue-700" : "bg-emerald-600 hover:bg-emerald-700")}>
              {submitting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {mode === "entrada" ? "Registar Entrada" : "Concluir Intervenção"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}