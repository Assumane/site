import { useState } from "react";
import { CheckCircle2, Loader2, Camera, Wrench, AlertTriangle, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { finalizeMaintenance } from "@/lib/cabinTransfer";
import { toast } from "sonner";

const CABIN_STATUS = [
  { value: "operacional", label: "Operacional" },
  { value: "parcialmente_operacional", label: "Parcialmente Operacional" },
  { value: "em_manutencao", label: "Em Manutenção" },
  { value: "inoperacional", label: "Inoperacional" },
];

export default function FinalizeMaintenanceDialog({ om, currentUser, onClose, onDone }) {
  const [form, setForm] = useState({
    services: "",
    components_replaced: "",
    problems_found: "",
    final_cabin_status: "operacional",
    observations: "",
    next_maintenance: "",
  });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    setLoading(true);
    try {
      await finalizeMaintenance({
        om,
        summary: {
          services: form.services,
          components_replaced: form.components_replaced,
          problems_found: form.problems_found,
          final_cabin_status: form.final_cabin_status,
          observations: form.observations,
          next_maintenance: form.next_maintenance || undefined,
        },
        currentUser,
      });
      toast.success("Manutenção concluída com sucesso!");
      onDone?.();
      onClose();
    } catch (err) {
      toast.error("Erro ao finalizar: " + (err.message || "tente novamente"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            Finalizar Manutenção
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3 py-2">
          <div className="bg-slate-50 rounded-lg p-2.5 text-xs text-slate-600">
            <strong>{om.order_number}</strong> · {om.cabin_name}
            <br />Responsável actual: {om.responsible_name || "—"}
          </div>

          <div>
            <Label className="flex items-center gap-1"><Wrench className="w-3 h-3" />Serviços Realizados *</Label>
            <Textarea value={form.services} onChange={e => setForm({ ...form, services: e.target.value })} rows={2} placeholder="Descreva os serviços executados..." />
          </div>

          <div>
            <Label className="flex items-center gap-1"><FileText className="w-3 h-3" />Componentes Substituídos</Label>
            <Textarea value={form.components_replaced} onChange={e => setForm({ ...form, components_replaced: e.target.value })} rows={2} placeholder="Lista de componentes substituídos..." />
          </div>

          <div>
            <Label className="flex items-center gap-1"><AlertTriangle className="w-3 h-3" />Problemas Encontrados</Label>
            <Textarea value={form.problems_found} onChange={e => setForm({ ...form, problems_found: e.target.value })} rows={2} placeholder="Problemas identificados durante a intervenção..." />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Estado Final da Cabine *</Label>
              <Select value={form.final_cabin_status} onValueChange={v => setForm({ ...form, final_cabin_status: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {CABIN_STATUS.map(s => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Próxima Manutenção</Label>
              <Input type="date" value={form.next_maintenance} onChange={e => setForm({ ...form, next_maintenance: e.target.value })} />
            </div>
          </div>

          <div>
            <Label>Observações</Label>
            <Textarea value={form.observations} onChange={e => setForm({ ...form, observations: e.target.value })} rows={2} placeholder="Observações finais..." />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button onClick={handleSubmit} disabled={loading || !form.services.trim()} className="bg-emerald-600 hover:bg-emerald-700">
            {loading ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <CheckCircle2 className="w-4 h-4 mr-1" />}
            Concluir Manutenção
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}