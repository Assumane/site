import { useState } from "react";
import { ArrowLeftRight, Loader2, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { createTransfer } from "@/lib/cabinTransfer";
import { toast } from "sonner";

export default function TransferMaintenanceDialog({ om, technicians, currentUser, onClose, onDone }) {
  const [newTechId, setNewTechId] = useState("");
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);

  const newTech = technicians.find(t => t.id === newTechId);
  const canTransfer = newTechId && reason.trim() && newTech && newTech.id !== om.responsible_id;

  const handleSubmit = async () => {
    if (!canTransfer) return;
    setLoading(true);
    try {
      await createTransfer({
        om,
        newTechnician: newTech,
        reason: reason.trim(),
        notes: notes.trim(),
        currentUser,
      });
      toast.success(`Manutenção transferida para ${newTech.name}. Aguardando aceitação.`);
      onDone?.();
      onClose();
    } catch (err) {
      toast.error("Erro ao transferir: " + (err.message || "tente novamente"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ArrowLeftRight className="w-4 h-4 text-indigo-600" />
            Transferir Manutenção
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3 py-2">
          <div className="bg-slate-50 rounded-lg p-3 space-y-1">
            <p className="text-sm font-bold text-slate-800">{om.order_number}</p>
            <p className="text-xs text-slate-500">Cabine: {om.cabin_name || om.cabin_code}</p>
            {om.problem_description && <p className="text-xs text-slate-500 truncate">Problema: {om.problem_description}</p>}
          </div>

          <div>
            <Label>Técnico Actual</Label>
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 bg-slate-50">
              <User className="w-4 h-4 text-slate-400" />
              <span className="text-sm text-slate-700">{om.responsible_name || "Sem responsável"}</span>
            </div>
          </div>

          <div>
            <Label>Novo Técnico *</Label>
            <Select value={newTechId} onValueChange={setNewTechId}>
              <SelectTrigger><SelectValue placeholder="Seleccionar técnico" /></SelectTrigger>
              <SelectContent>
                {technicians
                  .filter(t => t.id !== om.responsible_id)
                  .map(t => (
                    <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label>Motivo da Transferência *</Label>
            <Input value={reason} onChange={e => setReason(e.target.value)} placeholder="Ex: Fim de turno, indisponibilidade..." />
          </div>

          <div>
            <Label>Observação</Label>
            <Textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2} placeholder="Opcional — informações adicionais..." />
          </div>

          <div className="bg-amber-50 border border-amber-100 rounded-lg p-2.5 text-xs text-amber-700">
            A manutenção <strong>não será encerrada</strong>. O estado mantém-se e o novo técnico continuará a partir do ponto actual.
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button onClick={handleSubmit} disabled={!canTransfer || loading} className="bg-indigo-600 hover:bg-indigo-700">
            {loading ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <ArrowLeftRight className="w-4 h-4 mr-1" />}
            Confirmar Transferência
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}