import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, AlertTriangle, MapPin } from "lucide-react";

const CORRIDORS = ["Norte", "Centro", "Sul"];
const CORRIDOR_COLORS = { Norte: "text-blue-600", Centro: "text-purple-600", Sul: "text-orange-600" };

const DEFAULT = {
  part_id: "", movement_type: "entrada", quantity: 1,
  date: new Date().toISOString().split('T')[0],
  equipment_id: "", reason: "", cost: 0,
  technician_corridor: "",
};

export default function MovementDialog({ open, onClose, onSubmit, isLoading, parts, equipment, preset }) {
  const [formData, setFormData] = useState({ ...DEFAULT });

  // Apply preset when dialog opens
  useState(() => {
    if (preset) {
      setFormData({ ...DEFAULT, part_id: preset.part?.id || "", movement_type: preset.type || "entrada" });
    } else {
      setFormData({ ...DEFAULT });
    }
  }, [preset, open]);

  const set = (k, v) => setFormData(f => ({ ...f, [k]: v }));

  const handleTypeChange = (v) => {
    setFormData(f => ({ ...f, movement_type: v, part_id: "", technician_corridor: "" }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit(formData);
    setFormData({ ...DEFAULT });
  };

  const selectedPart = parts.find(p => p.id === formData.part_id);

  // For saída, restrict parts to technician's corridor if set
  const availableParts = formData.movement_type === "saida" && formData.technician_corridor
    ? parts.filter(p => p.corridor === formData.technician_corridor)
    : parts;

  const corridorMismatch = formData.movement_type === "saida" &&
    formData.technician_corridor && selectedPart?.corridor &&
    selectedPart.corridor !== formData.technician_corridor;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Registar Movimentação de Peça</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">

          {/* Tipo + Data */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label>Tipo *</Label>
              <Select value={formData.movement_type} onValueChange={handleTypeChange}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="entrada">Entrada</SelectItem>
                  <SelectItem value="saida">Saída (Consumo)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Data *</Label>
              <Input type="date" value={formData.date} onChange={e => set("date", e.target.value)} required />
            </div>
          </div>

          {/* Corredor do técnico (apenas para saída) */}
          {formData.movement_type === "saida" && (
            <div className="space-y-1">
              <Label className="flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-blue-500" />
                Corredor do Técnico *
              </Label>
              <Select
                value={formData.technician_corridor || "_none"}
                onValueChange={v => { set("technician_corridor", v === "_none" ? "" : v); set("part_id", ""); }}
              >
                <SelectTrigger><SelectValue placeholder="Seleccionar corredor" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="_none">—</SelectItem>
                  {CORRIDORS.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                </SelectContent>
              </Select>
              {formData.technician_corridor && (
                <p className="text-xs text-slate-500">
                  Apenas peças do corredor <strong className={CORRIDOR_COLORS[formData.technician_corridor]}>{formData.technician_corridor}</strong> disponíveis.
                </p>
              )}
            </div>
          )}

          {/* Peça */}
          <div className="space-y-1">
            <Label>Peça *</Label>
            <Select value={formData.part_id} onValueChange={v => set("part_id", v)}>
              <SelectTrigger><SelectValue placeholder="Seleccionar peça" /></SelectTrigger>
              <SelectContent>
                {availableParts.map(part => (
                  <SelectItem key={part.id} value={part.id}>
                    {part.name} ({part.code}) — Stock: {part.current_stock}{part.corridor ? ` | ${part.corridor}` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {selectedPart?.corridor && (
              <p className="text-xs text-slate-500 flex items-center gap-1">
                <MapPin className="w-3 h-3" /> Corredor da peça:&nbsp;
                <strong className={CORRIDOR_COLORS[selectedPart.corridor]}>{selectedPart.corridor}</strong>
              </p>
            )}
          </div>

          {/* Aviso de restrição de corredor */}
          {corridorMismatch && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-3 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-red-500 flex-shrink-0 mt-0.5" />
              <p className="text-xs text-red-700">
                <strong>Restrição de corredor:</strong> Esta peça pertence ao corredor <strong>{selectedPart.corridor}</strong> e não pode ser consumida pelo corredor <strong>{formData.technician_corridor}</strong>.
              </p>
            </div>
          )}

          {/* Quantidade */}
          <div className="space-y-1">
            <Label>Quantidade *</Label>
            <Input type="number" min={1} value={formData.quantity} onChange={e => set("quantity", parseInt(e.target.value) || 1)} required />
          </div>

          {/* Equipamento (saída) */}
          {formData.movement_type === "saida" && equipment.length > 0 && (
            <div className="space-y-1">
              <Label>Equipamento (opcional)</Label>
              <Select value={formData.equipment_id || "_none"} onValueChange={v => set("equipment_id", v === "_none" ? "" : v)}>
                <SelectTrigger><SelectValue placeholder="Seleccionar equipamento" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="_none">— Nenhum —</SelectItem>
                  {equipment.map(eq => (
                    <SelectItem key={eq.id} value={eq.id}>{eq.name} ({eq.equipment_number || eq.code})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Motivo */}
          <div className="space-y-1">
            <Label>Motivo</Label>
            <Textarea value={formData.reason} onChange={e => set("reason", e.target.value)} rows={2} placeholder="Descrever o motivo da movimentação..." />
          </div>

          {/* Custo (entrada) */}
          {formData.movement_type === "entrada" && (
            <div className="space-y-1">
              <Label>Custo Total (MZN)</Label>
              <Input type="number" step="0.01" min={0} value={formData.cost} onChange={e => set("cost", parseFloat(e.target.value) || 0)} />
            </div>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
            <Button
              type="submit"
              disabled={isLoading || !formData.part_id || corridorMismatch}
              className="bg-blue-600 hover:bg-blue-700"
            >
              {isLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Registar
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}