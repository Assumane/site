import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { normalizeSealNumber, inferSealAttributes } from "@/lib/sealUtils";
import { normalizeManufacturer } from "@/lib/sealConfig";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Loader2, Plus, Minus, Package, MapPin, ScanLine, Search, CheckCircle2 } from "lucide-react";
import QRScannerDialog from "./QRScannerDialog";
import { cn } from "@/lib/utils";
import { StepField, StepFormWrapper } from "@/components/ui/StepForm";
import { useSealFieldGuard, stripProtectedSealFields } from "@/lib/sealFieldGuard";
import { ShieldAlert } from "lucide-react";

const SEAL_TYPES_BY_MFR = { NUCTECH: ["Granel", "Contentor", "Combustivel"], JOINTECH: ["Master", "Slave"] };
const SEAL_TYPES = ["Granel", "Contentor", "Combustivel", "Master", "Slave"];
const CORRIDORS = ["Norte", "Centro", "Sul"];
const SUPPLIERS = ["NUCTECH", "JOINTECH"];

const SITES = [
  "Nacala Porto Customs Terminal",
  "CDN Railways Terminal",
  "Machipanda Customs Terminal",
  "Milange Customs Border",
  "Matola Office",
  "Namaacha Customs Border",
];

const DAMAGE_CATEGORIES = ["funcional", "fisico"];

const FUNCTIONAL_OPTIONS = [
  { value: "problema-seerc", label: "Problema com o SEERC" },
  { value: "nao-aceita-selar", label: "Não aceita Selar" },
  { value: "posicionamento-geografico", label: "Posicionamento Geográfico" },
  { value: "outro-funcional", label: "Outros" },
];

const PHYSICAL_OPTIONS = [
  { value: "cabo-rebentado", label: "Cabo Rebentado" },
  { value: "pino-solto-partido", label: "Pino Solto/Partido" },
  { value: "outro-fisico", label: "Outros" },
];

const ENTRY_TYPES = [
  { value: "danificacao-total", label: "Danificação Total" },
  { value: "backlog", label: "Backlog" },
  { value: "por-reparar", label: "Por Reparar" },
];

const STATUS_OPTIONS = [
  { value: "entrada", label: "Entrada" },
  { value: "sob-manutencao", label: "Sob Manutenção" },
  { value: "danificados-totalidade", label: "Danificados na Totalidade" },
  { value: "backlog", label: "Backlog" },
  { value: "reparado", label: "Reparado" },
  { value: "saida", label: "Saída" },
];

const DEFAULT = {
  name: "", equipment_number: "", corridor: "", seal_type: "",
  supplier: "NUCTECH", damage_type: "", required_repair: "", entry_type: "por-reparar",
  status: "por-reparar", secondary_status: "", repair_parts_used: "", repair_notes: "",
  repair_date: "", material_supplier: "", estimated_repair_time: "",
  required_consumable: "", model: "", serial_number: "", location: "",
  purchase_date: "", warranty_expiry: "", last_maintenance: "", next_maintenance: "", notes: "",
};

// Alias local para compatibilidade
const FormStep = ({ label, children, visible, filled }) => (
  <StepField label={label} visible={visible} filled={filled}>{children}</StepField>
);

export default function EquipmentForm({ open, onOpenChange, onSubmit, initialData, isLoading, defaultCorridor }) {
  const [formData, setFormData] = useState({ ...DEFAULT });
  const [repairParts, setRepairParts] = useState([]);
  const [damageCategory, setDamageCategory] = useState("");
  const [damageOption, setDamageOption] = useState("");
  const [damageOtherText, setDamageOtherText] = useState("");
  const [scannerOpen, setScannerOpen] = useState(false);
  const [lastFiveDigits, setLastFiveDigits] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const { canEditProps, permissionMsg } = useSealFieldGuard();

  const { data: parts = [] } = useQuery({
    queryKey: ["parts"],
    queryFn: () => base44.entities.Part.list(),
  });

  const { data: allEquipment = [] } = useQuery({
    queryKey: ["equipment"],
    queryFn: () => base44.entities.Equipment.list(),
    enabled: open,
  });

  useEffect(() => {
    if (open) {
      const base = initialData ? { ...DEFAULT, ...initialData } : { ...DEFAULT };
      if (!base.corridor && defaultCorridor) base.corridor = defaultCorridor;
      setFormData(base);
      setDamageCategory("");
      setDamageOption("");
      setDamageOtherText("");
      setLastFiveDigits("");
      setSearchResults([]);
      if (base.repair_parts_used) {
        try { setRepairParts(JSON.parse(base.repair_parts_used)); } catch { setRepairParts([]); }
      } else {
        setRepairParts([]);
      }
    }
  }, [initialData, open, defaultCorridor]);

  const set = (k, v) => setFormData(f => ({ ...f, [k]: v }));

  const handleEquipmentNumberChange = (raw) => {
    const num = normalizeSealNumber(raw);
    const inferred = inferSealAttributes(num);
    setFormData(f => ({
      ...f,
      equipment_number: num,
      ...(inferred.supplier && !f._supplierManual ? { supplier: inferred.supplier } : {}),
      ...(inferred.seal_type && !f._sealTypeManual ? { seal_type: inferred.seal_type } : {}),
    }));
  };

  const handleLastFiveSearch = (val) => {
    setLastFiveDigits(val);
    if (val.length >= 3) {
      const results = allEquipment.filter(e =>
        e.equipment_number?.endsWith(val) ||
        e.equipment_number?.toLowerCase().includes(val.toLowerCase())
      ).slice(0, 8);
      setSearchResults(results);
    } else {
      setSearchResults([]);
    }
  };

  const handleSelectFromSearch = (eq) => {
    setFormData(f => ({
      ...f,
      equipment_number: eq.equipment_number,
      supplier: normalizeManufacturer(eq.supplier) || f.supplier,
      seal_type: eq.seal_type || f.seal_type,
      corridor: eq.corridor || f.corridor,
      estimated_repair_time: eq.estimated_repair_time || f.estimated_repair_time,
      name: eq.name || f.name,
    }));
    setLastFiveDigits("");
    setSearchResults([]);
  };

  const handleQRScan = (raw) => {
    setScannerOpen(false);
    try {
      const parsed = JSON.parse(raw);
      const num = parsed.num || parsed.equipment_number;
      const id = parsed.id;
      const found = allEquipment.find(e => e.id === id || e.equipment_number === num);
      if (found) { handleSelectFromSearch(found); return; }
    } catch {}
    const urlMatch = raw.match(/[?&]q=([^&]+)/);
    const num = urlMatch ? decodeURIComponent(urlMatch[1]) : raw.trim();
    const found = allEquipment.find(e => e.equipment_number === num);
    if (found) handleSelectFromSearch(found);
    else handleEquipmentNumberChange(num);
  };

  const addRepairPart = () => setRepairParts(p => [...p, { part_id: "", quantity: 1 }]);
  const removeRepairPart = (i) => setRepairParts(p => p.filter((_, idx) => idx !== i));
  const updateRepairPart = (i, k, v) => setRepairParts(p => p.map((item, idx) => idx === i ? { ...item, [k]: v } : item));

  const getDamageTypeValue = () => {
    if (!damageOption) return formData.damage_type || "";
    if (damageOption === "outro-funcional" || damageOption === "outro-fisico") return damageOtherText || "outro";
    return damageOption;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const filteredParts = repairParts.filter(p => p.part_id);
    let dataToSubmit = {
      model: formData.model || "",
      name: formData.name || formData.equipment_number,
      equipment_number: formData.equipment_number,
      corridor: formData.corridor,
      seal_type: formData.seal_type,
      supplier: normalizeManufacturer(formData.supplier || "NUCTECH"),
      status: "por-reparar",
      entry_type: formData.entry_type || "por-reparar",
      damage_type: getDamageTypeValue(),
      location: formData.location || "",
      estimated_repair_time: formData.estimated_repair_time || "",
      notes: formData.notes || "",
      repair_parts_used: filteredParts.length > 0 ? JSON.stringify(filteredParts) : "",
    };
    if (isEditing && !canEditProps) {
      dataToSubmit = stripProtectedSealFields(dataToSubmit, { role: "user" });
    }
    onSubmit(dataToSubmit, filteredParts);
  };

  const corridorParts = parts.filter(p => !formData.corridor || p.corridor === formData.corridor);
  const isEditing = !!initialData?.id;
  const propsLocked = isEditing && !canEditProps;

  // Step visibility logic — seal_type optional so corridor unlocks after number+supplier
  const hasNumber = !!formData.equipment_number;
  const hasSupplier = !!formData.supplier;
  const hasSealType = !!formData.seal_type;
  const hasCorridor = !!formData.corridor;
  const hasSource = !!formData.location;
  const hasDamage = !!damageCategory;
  const hasDamageOption = !!damageOption;
  // Corridor step unlocks after number (seal_type optional)
  const corridorUnlocked = hasNumber && hasSupplier;

  const isOtherOption = damageOption === "outro-funcional" || damageOption === "outro-fisico";
  const damageOptions = damageCategory === "funcional" ? FUNCTIONAL_OPTIONS : damageCategory === "fisico" ? PHYSICAL_OPTIONS : [];

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-xl max-h-[92vh] overflow-y-auto bg-slate-50">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold flex items-center gap-2 text-slate-800">
              <Package className="w-5 h-5 text-blue-600" />
              {isEditing ? "Editar Selo" : "Registar Novo Selo"}
            </DialogTitle>
          </DialogHeader>

          {/* Progress */}
          {(() => {
            const steps = [hasNumber, hasSupplier, hasSealType, hasCorridor];
            const done = steps.filter(Boolean).length;
            const pct = Math.round((done / steps.length) * 100);
            return (
              <div className="space-y-1">
                <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden">
                  <div className="h-full bg-blue-600 rounded-full transition-all duration-500" style={{ width: `${pct}%` }} />
                </div>
                <p className="text-xs text-slate-400 text-right">{done}/{steps.length} campos obrigatórios</p>
              </div>
            );
          })()}

          <form onSubmit={handleSubmit} className="space-y-4 mt-1">

            {/* QR Scan + Last 5 digits */}
            {!isEditing && (
              <div className="rounded-xl border border-blue-200 p-4 space-y-3 bg-blue-50/60">
                <p className="text-xs font-medium text-blue-600">Identificar selo via QR Code ou últimos 5 dígitos:</p>
                <div className="flex gap-2">
                  <Button type="button" size="sm" variant="outline"
                    className="border-blue-400 text-blue-600 hover:bg-blue-100 text-xs flex-shrink-0"
                    onClick={() => setScannerOpen(true)}>
                    <ScanLine className="w-4 h-4 mr-1" />Scan QR
                  </Button>
                  <div className="flex-1 relative">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                    <Input
                      placeholder="Últimos 5 dígitos do selo..."
                      value={lastFiveDigits}
                      onChange={e => handleLastFiveSearch(e.target.value)}
                      className="pl-8 text-xs h-9"
                    />
                  </div>
                </div>
                {searchResults.length > 0 && (
                  <div className="rounded-lg border border-green-500/20 overflow-hidden">
                    {searchResults.map(eq => (
                      <button key={eq.id} type="button" onClick={() => handleSelectFromSearch(eq)}
                        className="w-full text-left px-3 py-2 hover:bg-green-500/10 border-b border-green-500/10 last:border-0 transition-colors">
                        <p className="text-xs font-mono text-green-300">{eq.equipment_number}</p>
                        <div className="flex gap-1.5 mt-0.5">
                          <Badge className="text-xs bg-blue-500/20 text-blue-300">{eq.supplier}</Badge>
                          <Badge className="text-xs bg-slate-700 text-slate-300">{eq.seal_type}</Badge>
                          <Badge className="text-xs bg-slate-700 text-slate-300">{eq.corridor}</Badge>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
                {formData.equipment_number && !isEditing && (
                  <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                    <p className="text-xs text-emerald-700 font-mono font-semibold">{formData.equipment_number}</p>
                    {formData.supplier && <Badge className="text-xs bg-blue-100 text-blue-700">{formData.supplier}</Badge>}
                    {formData.seal_type && <Badge className="text-xs bg-slate-100 text-slate-700">{formData.seal_type}</Badge>}
                  </div>
                )}
              </div>
            )}

            {propsLocked && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3">
                <ShieldAlert className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
                <p className="text-xs text-amber-800 font-medium">{permissionMsg}</p>
              </div>
            )}

            {/* Step 0: Modelo */}
            <FormStep label="Modelo" visible={true} filled={!!formData.model}>
              <Input
                value={formData.model || ""}
                onChange={e => set("model", e.target.value)}
                placeholder="Ex: NUCTECH 3000 (opcional)"
                readOnly={propsLocked}
                disabled={propsLocked}
                className={propsLocked ? "opacity-60 cursor-not-allowed bg-slate-100" : ""}
              />
            </FormStep>

            {/* Step 1: Número do Selo */}
            <FormStep label="Número do Selo *" visible={true} filled={hasNumber}>
              <Input
                value={formData.equipment_number}
                onChange={e => handleEquipmentNumberChange(e.target.value)}
                placeholder="NT-001 ou JT-0042"
                required
                readOnly={propsLocked}
                disabled={propsLocked}
                className={cn("font-mono border-2 transition-all", propsLocked && "opacity-60 cursor-not-allowed bg-slate-100", !propsLocked && (hasNumber ? "border-blue-200 bg-white" : "border-blue-500 bg-white placeholder:text-blue-400"))}
              />
            </FormStep>

            {/* Step 2: Fabricante */}
            <FormStep label="Fabricante *" visible={hasNumber} filled={hasSupplier}>
              <Select value={formData.supplier} disabled={propsLocked} onValueChange={v => setFormData(f => {
                const updated = { ...f, supplier: v, _supplierManual: true };
                if (f.seal_type && !(SEAL_TYPES_BY_MFR[v] || []).includes(f.seal_type)) updated.seal_type = "";
                return updated;
              })}>
                <SelectTrigger className={propsLocked ? "opacity-60 cursor-not-allowed" : ""}><SelectValue /></SelectTrigger>
                <SelectContent>
                  {SUPPLIERS.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
            </FormStep>

            {/* Step 3: Tipo de Selo */}
            <FormStep label="Tipo de Selo *" visible={hasNumber && hasSupplier} filled={hasSealType} >
              <Select value={formData.seal_type || "_none"} disabled={propsLocked} onValueChange={v => setFormData(f => ({ ...f, seal_type: v === "_none" ? "" : v, _sealTypeManual: true }))}>
                <SelectTrigger className={propsLocked ? "opacity-60 cursor-not-allowed" : ""}><SelectValue placeholder="Seleccionar" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="_none">—</SelectItem>
                  {(SEAL_TYPES_BY_MFR[formData.supplier] || SEAL_TYPES).map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
            </FormStep>

            {/* Step 4: Corredor */}
            <FormStep label="Corredor *" visible={corridorUnlocked} filled={hasCorridor}>
              <Select value={formData.corridor || "_none"} onValueChange={v => !defaultCorridor && set("corridor", v === "_none" ? "" : v)}
                disabled={!!defaultCorridor}>
                <SelectTrigger className={defaultCorridor ? "opacity-70" : ""}><SelectValue placeholder="Seleccionar" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="_none">—</SelectItem>
                  {CORRIDORS.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                </SelectContent>
              </Select>
            </FormStep>

            {/* Step 5: Tipo de Entrada */}
            <FormStep label="Tipo de Entrada" visible={hasCorridor} filled={!!formData.entry_type}>
              <Select value={formData.entry_type || "por-reparar"} onValueChange={v => set("entry_type", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ENTRY_TYPES.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </FormStep>

            {/* Step 5b: Tempo previsto */}
            <FormStep label="Tempo Previsto para Reparação (dias)" visible={hasCorridor} filled={!!formData.estimated_repair_time}>
              <Input
                type="number" min={0}
                value={formData.estimated_repair_time}
                onChange={e => set("estimated_repair_time", Number(e.target.value) || "")}
                placeholder="Número de dias estimados"
              />
            </FormStep>

            {/* Step 6: Proveniência (site) */}
            <FormStep label="Proveniência / Site" visible={hasCorridor} filled={hasSource}>
              <Select value={formData.location || "_none"} onValueChange={v => set("location", v === "_none" ? "" : v)}>
                <SelectTrigger><SelectValue placeholder="Seleccionar site de origem" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="_none">—</SelectItem>
                  {SITES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
            </FormStep>

            {/* Step 7: Tipo de Dano */}
            <FormStep label="Tipo de Dano" visible={hasCorridor} filled={hasDamage}>
              <div className="grid grid-cols-2 gap-2">
                {DAMAGE_CATEGORIES.map(cat => (
                  <button key={cat} type="button"
                    onClick={() => { setDamageCategory(cat); setDamageOption(""); setDamageOtherText(""); }}
                    className={cn(
                      "rounded-xl border-2 px-4 py-3 text-sm font-semibold transition-all capitalize",
                      damageCategory === cat
                        ? "border-blue-500 bg-blue-50 text-blue-700"
                        : "border-slate-200 bg-white text-slate-500 hover:border-blue-300"
                    )}>
                    {cat === "funcional" ? "⚙️ Dano Funcional" : "🔧 Dano Físico"}
                  </button>
                ))}
              </div>
            </FormStep>

            {/* Step 8: Opção de dano */}
            {hasDamage && (
              <FormStep label={`Problema ${damageCategory === "funcional" ? "Funcional" : "Físico"}`} visible={true} filled={hasDamageOption}>
                <div className="grid grid-cols-1 gap-1.5">
                  {damageOptions.map(opt => (
                    <button key={opt.value} type="button"
                      onClick={() => setDamageOption(opt.value)}
                      className={cn(
                        "w-full text-left rounded-lg border-2 px-3 py-2.5 text-xs transition-all",
                        damageOption === opt.value
                          ? "border-blue-500 bg-blue-50 text-blue-700 font-semibold"
                          : "border-slate-200 bg-white text-slate-600 hover:border-blue-300"
                      )}>
                      {damageOption === opt.value ? "▶ " : "  "}{opt.label}
                    </button>
                  ))}
                </div>
                {isOtherOption && (
                  <div className="mt-2">
                    <Label className="text-xs text-slate-400">Descreva o problema exacto:</Label>
                    <Textarea
                      value={damageOtherText}
                      onChange={e => setDamageOtherText(e.target.value)}
                      placeholder="Descreva o problema em detalhe..."
                      rows={3}
                      className="mt-1 text-xs"
                    />
                  </div>
                )}
              </FormStep>
            )}

            {/* Step 9: Peças utilizadas */}
            <FormStep label="Peças / Consumíveis Utilizados na Reparação" visible={hasCorridor} filled={repairParts.filter(p => p.part_id).length > 0}>
              <div className="space-y-2 border-2 border-emerald-200 rounded-xl p-3 bg-emerald-50/60">
                <div className="flex items-center justify-between">
                  <p className="text-xs text-emerald-700 font-medium">Stock descontado automaticamente ao guardar.</p>
                  <Button type="button" size="sm" variant="outline" onClick={addRepairPart}
                    className="h-7 text-xs border-emerald-400/30 text-emerald-300 hover:bg-emerald-500/10">
                    <Plus className="w-3.5 h-3.5 mr-1" />Adicionar
                  </Button>
                </div>
                {repairParts.length === 0 && <p className="text-xs text-slate-500 italic">Nenhuma peça adicionada</p>}
                {repairParts.map((rp, i) => {
                  const part = parts.find(p => p.id === rp.part_id);
                  return (
                    <div key={i} className="flex gap-2 items-center">
                      <Select value={rp.part_id || "_none"} onValueChange={v => updateRepairPart(i, "part_id", v === "_none" ? "" : v)}>
                        <SelectTrigger className="flex-1 text-xs h-8"><SelectValue placeholder="Seleccionar peça" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="_none">—</SelectItem>
                          {corridorParts.map(p => (
                            <SelectItem key={p.id} value={p.id}>{p.name} ({p.code}) — Stock: {p.current_stock}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Input type="number" min={1} value={rp.quantity}
                        onChange={e => updateRepairPart(i, "quantity", parseInt(e.target.value) || 1)}
                        className="w-20 text-xs h-8" />
                      {part && <Badge className="text-xs">{part.corridor}</Badge>}
                      <Button type="button" size="icon" variant="ghost" onClick={() => removeRepairPart(i)}
                        className="h-7 w-7 text-red-400 hover:text-red-300">
                        <Minus className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  );
                })}
              </div>
            </FormStep>

            {/* Step 10: Observações */}
            <FormStep label="Observações" visible={hasCorridor} filled={!!formData.notes}>
              <Textarea
                value={formData.notes}
                onChange={e => set("notes", e.target.value)}
                placeholder="Informações adicionais sobre o selo..."
                rows={2}
                style={{ minHeight: "60px", height: "auto" }}
                onInput={e => { e.target.style.height = "auto"; e.target.style.height = e.target.scrollHeight + "px"; }}
              />
            </FormStep>

            <div className="flex justify-end gap-3 pt-3 border-t border-slate-200">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
              <Button type="submit" disabled={isLoading || !hasNumber || !hasSupplier || !hasSealType || !hasCorridor}
                className="bg-blue-600 hover:bg-blue-700 text-white font-semibold">
                {isLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                {isEditing ? "Guardar Alterações" : "Validar e Salvar"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <QRScannerDialog open={scannerOpen} onClose={() => setScannerOpen(false)} onScan={handleQRScan} />
    </>
  );
}