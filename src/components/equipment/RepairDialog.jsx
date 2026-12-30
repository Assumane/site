import { useState, useMemo, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Search, Loader2, Wrench, Package, Plus, Minus, CheckCircle2, ScanLine } from "lucide-react";
import { cn } from "@/lib/utils";
import QRScannerDialog from "./QRScannerDialog";

const sealColors = {
  Granel: "bg-amber-100 text-amber-700",
  Contentor: "bg-blue-100 text-blue-700",
  Combustivel: "bg-red-100 text-red-700",
};

const FUNCTIONAL_OPTIONS = [
  { value: "problema-seerc", label: "Problemas com o SEERC" },
  { value: "nao-aceita-selar", label: "Não aceita Selar" },
  { value: "posicionamento-geografico", label: "Posicionamento Geográfico" },
  { value: "outro-funcional", label: "Outros" },
];

const PHYSICAL_OPTIONS = [
  { value: "cabo-rebentado", label: "Cabo Rebentado" },
  { value: "pino-solto-partido", label: "Pino Solto/Partido" },
  { value: "outro-fisico", label: "Outros" },
];

function FormStep({ label, children, visible, filled }) {
  if (!visible) return null;
  return (
    <div className={cn(
      "transition-all duration-300 space-y-1.5",
      "rounded-xl border-2 px-4 py-3",
      filled ? "border-emerald-300 bg-emerald-50/40" : "border-slate-200 bg-white"
    )}>
      <Label className={cn("text-xs font-semibold", filled ? "text-emerald-700" : "text-slate-600")}>
        {filled && "✓ "}{label}
      </Label>
      {children}
    </div>
  );
}

export default function RepairDialog({ open, onClose, onSubmit, isLoading, equipment, parts }) {
  const [search, setSearch] = useState("");
  const [selectedEquipment, setSelectedEquipment] = useState(null);
  const [damageCategory, setDamageCategory] = useState("");
  const [damageOption, setDamageOption] = useState("");
  const [damageOtherText, setDamageOtherText] = useState("");
  const [repairParts, setRepairParts] = useState([{ part_id: "", quantity: 1 }]);
  const [notes, setNotes] = useState("");
  const [repairDate, setRepairDate] = useState(new Date().toISOString().split("T")[0]);
  const [scannerOpen, setScannerOpen] = useState(false);

  const searchResults = useMemo(() => {
    if (!search.trim() || selectedEquipment) return [];
    const s = search.toLowerCase();
    return equipment.filter(eq =>
      eq.equipment_number?.toLowerCase().includes(s) ||
      eq.name?.toLowerCase().includes(s)
    ).slice(0, 10);
  }, [equipment, search, selectedEquipment]);

  const consumibleParts = useMemo(() =>
    parts.filter(p =>
      p.material_type === "consumivel" &&
      (!selectedEquipment || p.corridor === selectedEquipment.corridor)
    ),
    [selectedEquipment, parts]
  );

  const addPart = () => setRepairParts(p => [...p, { part_id: "", quantity: 1 }]);
  const removePart = (i) => setRepairParts(p => p.filter((_, idx) => idx !== i));
  const updatePart = (i, k, v) => setRepairParts(p => p.map((item, idx) => idx === i ? { ...item, [k]: v } : item));

  const handleSelect = (eq) => {
    setSelectedEquipment(eq);
    setSearch(eq.equipment_number + " — " + eq.name);
  };

  const handleQRScan = (raw) => {
    setScannerOpen(false);
    try {
      const parsed = JSON.parse(raw);
      const num = parsed.num || parsed.equipment_number;
      const id = parsed.id;
      const found = equipment.find(e => e.id === id || e.equipment_number === num);
      if (found) { handleSelect(found); return; }
    } catch {}
    const urlMatch = raw.match(/[?&]q=([^&]+)/);
    const num = urlMatch ? decodeURIComponent(urlMatch[1]) : raw.trim();
    const found = equipment.find(e => e.equipment_number === num);
    if (found) handleSelect(found);
  };

  const getDamageTypeValue = () => {
    if (damageOption === "outro-funcional" || damageOption === "outro-fisico") return damageOtherText || "outro";
    return damageOption;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!selectedEquipment) return;
    onSubmit({
      equipment: selectedEquipment,
      damageCategory,
      damageType: getDamageTypeValue(),
      repairParts: repairParts.filter(p => p.part_id),
      notes,
      repairDate,
    });
  };

  const handleClose = () => {
    setSearch(""); setSelectedEquipment(null); setDamageCategory(""); setDamageOption("");
    setDamageOtherText(""); setRepairParts([{ part_id: "", quantity: 1 }]);
    setNotes(""); setRepairDate(new Date().toISOString().split("T")[0]);
    onClose();
  };

  const isOtherOption = damageOption === "outro-funcional" || damageOption === "outro-fisico";
  const damageOptions = damageCategory === "funcional" ? FUNCTIONAL_OPTIONS : damageCategory === "fisico" ? PHYSICAL_OPTIONS : [];
  const hasEquipment = !!selectedEquipment;
  const hasDamageCategory = !!damageCategory;
  const hasDamageOption = !!damageOption;

  return (
    <>
      <Dialog open={open} onOpenChange={handleClose}>
        <DialogContent className="max-w-lg max-h-[92vh] overflow-y-auto bg-slate-50">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-slate-800">
              <Wrench className="w-5 h-5 text-blue-600" />Registar Reparação de Selo
            </DialogTitle>
          </DialogHeader>

          {/* Progress bar */}
          {(() => {
            const steps = [hasEquipment, !!repairDate, hasDamageCategory, hasDamageOption];
            const done = steps.filter(Boolean).length;
            const pct = Math.round((done / steps.length) * 100);
            return (
              <div className="space-y-1">
                <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden">
                  <div className="h-full bg-blue-600 rounded-full transition-all duration-500" style={{ width: `${pct}%` }} />
                </div>
                <p className="text-xs text-slate-400 text-right">{done}/{steps.length} passos preenchidos</p>
              </div>
            );
          })()}

          <form onSubmit={handleSubmit} className="space-y-3 mt-1">

            {/* Info */}
            <div className="bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 text-xs text-amber-700 flex items-start gap-2">
              <span className="mt-0.5">⚠️</span>
              <span>Apenas selos com estado <strong>Entrada</strong> ou <strong>Sob Manutenção</strong> são elegíveis para reparação.</span>
            </div>

            {/* QR + Search */}
            <FormStep label="Identificar Selo *" visible={true} filled={hasEquipment}>
              <div className="space-y-2">
                <div className="flex gap-2">
                  <Button type="button" size="sm" variant="outline"
                    className="border-blue-400/30 text-blue-300 hover:bg-blue-500/10 text-xs flex-shrink-0"
                    onClick={() => setScannerOpen(true)}>
                    <ScanLine className="w-4 h-4 mr-1" />QR
                  </Button>
                  <div className="flex-1 relative">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                    <Input className="pl-8 text-xs h-9" placeholder="Número, nome ou últimos 5 dígitos..."
                      value={search}
                      onChange={e => { setSearch(e.target.value); setSelectedEquipment(null); }}
                    />
                  </div>
                </div>
                {search.trim() && !selectedEquipment && searchResults.length === 0 && (
                  <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                    Nenhum selo elegível encontrado. Verifique se o selo tem estado "Entrada" ou "Sob Manutenção".
                  </p>
                )}
                {searchResults.length > 0 && (
                  <div className="border-2 border-slate-200 rounded-xl overflow-hidden">
                    {searchResults.map(eq => (
                      <button key={eq.id} type="button"
                        className="w-full text-left px-4 py-2.5 hover:bg-blue-50 border-b border-slate-100 last:border-0 transition-colors"
                        onClick={() => handleSelect(eq)}>
                        <p className="text-sm font-semibold font-mono text-slate-800">{eq.equipment_number}</p>
                        <div className="flex gap-1.5 mt-0.5">
                          <Badge className={cn("text-xs", sealColors[eq.seal_type] || "bg-slate-100")}>{eq.seal_type}</Badge>
                          <Badge className="text-xs bg-slate-100 text-slate-600">{eq.corridor}</Badge>
                          <Badge className="text-xs bg-blue-100 text-blue-600">{eq.supplier}</Badge>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
                {selectedEquipment && (
                  <div className="rounded-xl border-2 border-emerald-300 bg-emerald-50 p-3">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                        <div>
                          <p className="text-sm font-bold font-mono text-slate-800">
                            {selectedEquipment.equipment_number}
                          </p>
                          <div className="flex flex-wrap gap-1.5 mt-1">
                            <Badge className={cn("text-xs", sealColors[selectedEquipment.seal_type] || "")}>{selectedEquipment.seal_type}</Badge>
                            <Badge className="text-xs bg-slate-100 text-slate-600">{selectedEquipment.corridor}</Badge>
                            {selectedEquipment.supplier && <Badge className="text-xs bg-blue-100 text-blue-700">{selectedEquipment.supplier}</Badge>}
                            {selectedEquipment.estimated_repair_time && (
                              <Badge className="text-xs bg-amber-100 text-amber-700">⏱ {selectedEquipment.estimated_repair_time}d</Badge>
                            )}
                          </div>
                        </div>
                      </div>
                      <Button type="button" variant="ghost" size="sm" className="text-xs text-slate-500 h-7"
                        onClick={() => { setSelectedEquipment(null); setSearch(""); }}>
                        Alterar
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </FormStep>

            {/* Date */}
            <FormStep label="Data de Reparação" visible={hasEquipment} filled={!!repairDate}>
              <Input type="date" value={repairDate} onChange={e => setRepairDate(e.target.value)} />
            </FormStep>

            {/* Damage Category */}
            <FormStep label="Tipo de Dano *" visible={hasEquipment} filled={hasDamageCategory}>
              <div className="grid grid-cols-2 gap-2">
                {["funcional", "fisico"].map(cat => (
                  <button key={cat} type="button"
                    onClick={() => { setDamageCategory(cat); setDamageOption(""); setDamageOtherText(""); }}
                    className={cn(
                      "rounded-xl border-2 px-4 py-3 text-sm font-semibold transition-all",
                      damageCategory === cat
                        ? "border-blue-500 bg-blue-50 text-blue-700"
                        : "border-slate-200 bg-white text-slate-500 hover:border-blue-300"
                    )}>
                    {cat === "funcional" ? "⚙️ Dano Funcional" : "🔧 Dano Físico"}
                  </button>
                ))}
              </div>
            </FormStep>

            {/* Damage Option */}
            <FormStep label={`Problema ${damageCategory === "funcional" ? "Funcional" : "Físico"}`} visible={hasEquipment && hasDamageCategory} filled={hasDamageOption}>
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

            {/* Consumíveis */}
            <FormStep label="Consumíveis Utilizados" visible={hasEquipment} filled={repairParts.filter(p => p.part_id).length > 0}>
              <div className="space-y-2 border-2 border-emerald-200 rounded-xl p-3 bg-emerald-50/60">
                <div className="flex items-center justify-between">
                  <p className="text-xs text-emerald-700 font-medium">Stock subtraído automaticamente.</p>
                  <Button type="button" size="sm" variant="outline" onClick={addPart}
                    className="h-7 text-xs border-emerald-400/30 text-emerald-300 hover:bg-emerald-500/10">
                    <Plus className="w-3 h-3 mr-1" />Adicionar
                  </Button>
                </div>
                {consumibleParts.length === 0 && selectedEquipment && (
                  <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg p-2">
                    Nenhum consumível disponível para o corredor {selectedEquipment.corridor}.
                  </p>
                )}
                {repairParts.map((rp, i) => (
                  <div key={i} className="flex gap-2 items-center">
                    <Select value={rp.part_id || "_none"} onValueChange={v => updatePart(i, "part_id", v === "_none" ? "" : v)}>
                      <SelectTrigger className="flex-1 text-xs h-8"><SelectValue placeholder="Seleccionar consumível" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="_none">—</SelectItem>
                        {consumibleParts.map(p => (
                          <SelectItem key={p.id} value={p.id}>{p.name} ({p.code}) — Stock: {p.current_stock}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Input type="number" min={1} value={rp.quantity}
                      onChange={e => updatePart(i, "quantity", parseInt(e.target.value) || 1)}
                      className="w-20 text-xs h-8" />
                    <Button type="button" size="icon" variant="ghost" onClick={() => removePart(i)}
                      className="h-7 w-7 text-red-400 hover:text-red-300">
                      <Minus className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            </FormStep>

            {/* Notes */}
            <FormStep label="Observações" visible={hasEquipment} filled={!!notes}>
              <Textarea
                value={notes}
                onChange={e => setNotes(e.target.value)}
                placeholder="Notas sobre esta reparação..."
                rows={2}
                style={{ minHeight: "60px", height: "auto" }}
                onInput={e => { e.target.style.height = "auto"; e.target.style.height = e.target.scrollHeight + "px"; }}
              />
            </FormStep>

            <div className="flex justify-end gap-3 pt-3 border-t border-slate-200">
              <Button type="button" variant="outline" onClick={handleClose}>Cancelar</Button>
              <Button type="submit"
                disabled={isLoading || !selectedEquipment}
                className="bg-blue-600 hover:bg-blue-700">
                {isLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Validar e Salvar
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <QRScannerDialog open={scannerOpen} onClose={() => setScannerOpen(false)} onScan={handleQRScan} />
    </>
  );
}