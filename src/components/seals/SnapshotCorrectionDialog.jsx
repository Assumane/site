import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertTriangle, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { correctSnapshotField } from "@/lib/inventorySnapshot";

const CORRECTABLE_FIELDS = [
  { key: "total_seals", label: "Total de Selos", type: "number" },
  { key: "confirmed", label: "Confirmados", type: "number" },
  { key: "not_found", label: "Não Encontrados", type: "number" },
  { key: "damaged", label: "Danificados", type: "number" },
  { key: "lost", label: "Perdidos", type: "number" },
  { key: "in_transit", label: "Em Trânsito", type: "number" },
  { key: "in_maintenance", label: "Em Manutenção", type: "number" },
  { key: "available", label: "Disponíveis", type: "number" },
  { key: "new_seals", label: "Novos", type: "number" },
  { key: "repaired", label: "Reparados", type: "number" },
  { key: "pending", label: "Pendentes", type: "number" },
  { key: "observations", label: "Observações", type: "text" },
];

export default function SnapshotCorrectionDialog({ snapshot, user, open, onOpenChange, onCorrected }) {
  const [field, setField] = useState("");
  const [newValue, setNewValue] = useState("");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  if (!snapshot) return null;

  const selectedField = CORRECTABLE_FIELDS.find(f => f.key === field);
  const oldValue = field ? snapshot[field] : "";

  const handleSave = async () => {
    if (!field) { toast.error("Seleccione o campo a corrigir."); return; }
    if (!reason.trim()) { toast.error("O motivo da correção é obrigatório."); return; }

    const valueToSave = selectedField?.type === "number" ? Number(newValue) : newValue;
    if (selectedField?.type === "number" && (isNaN(valueToSave) || valueToSave < 0)) {
      toast.error("Introduza um número válido."); return;
    }

    setSaving(true);
    try {
      await correctSnapshotField(snapshot, field, valueToSave, reason.trim(), user);
      toast.success("Correcção registada com sucesso. O histórico foi preservado.");
      onCorrected?.();
      onOpenChange(false);
      setField(""); setNewValue(""); setReason("");
    } catch {
      toast.error("Erro ao registar correcção.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-amber-700">
            <AlertTriangle className="w-5 h-5" />Corrigir Snapshot Protegido
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-3">
          <div className="bg-amber-50 rounded-lg p-3 text-xs text-amber-700 border border-amber-200">
            <p><strong>Snapshot:</strong> {new Date(snapshot.snapshot_date).toLocaleDateString("pt-PT")} · {snapshot.inventory_type === "diario" ? "Diário" : "Geral"}</p>
            <p className="mt-1">Esta correcção será registada no histórico com o valor anterior, novo valor, motivo, utilizador e data/hora.</p>
          </div>

          <div>
            <Label>Campo a corrigir</Label>
            <Select value={field} onValueChange={(v) => { setField(v); setNewValue(String(snapshot[v] ?? "")); }}>
              <SelectTrigger><SelectValue placeholder="Seleccionar campo..." /></SelectTrigger>
              <SelectContent>
                {CORRECTABLE_FIELDS.map(f => (
                  <SelectItem key={f.key} value={f.key}>{f.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {field && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Valor actual</Label>
                <Input value={String(oldValue ?? "")} disabled className="bg-slate-50" />
              </div>
              <div>
                <Label>Novo valor</Label>
                <Input
                  type={selectedField?.type === "number" ? "number" : "text"}
                  value={newValue}
                  onChange={e => setNewValue(e.target.value)}
                />
              </div>
            </div>
          )}

          <div>
            <Label>Motivo da correcção <span className="text-red-500">*</span></Label>
            <Textarea
              value={reason}
              onChange={e => setReason(e.target.value)}
              placeholder="Descreva o motivo da correcção..."
              rows={3}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Cancelar</Button>
          <Button onClick={handleSave} disabled={saving} className="bg-amber-600 hover:bg-amber-700">
            {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            Registar Correcção
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}