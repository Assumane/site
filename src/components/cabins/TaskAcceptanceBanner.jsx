import { useState } from "react";
import { UserCheck, UserX, Loader2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { acceptTransfer, refuseTransfer } from "@/lib/cabinTransfer";
import { toast } from "sonner";

export default function TaskAcceptanceBanner({ om, transfer, currentUser, onClose, onDone }) {
  const [showRefuse, setShowRefuse] = useState(false);
  const [refusalReason, setRefusalReason] = useState("");
  const [loading, setLoading] = useState(false);

  if (!transfer) return null;

  const handleAccept = async () => {
    setLoading(true);
    try {
      await acceptTransfer({ om, transfer, currentUser });
      toast.success("Tarefa aceite! Agora é o responsável pela manutenção.");
      onDone?.();
      onClose();
    } catch (err) {
      toast.error("Erro ao aceitar: " + (err.message || "tente novamente"));
    } finally {
      setLoading(false);
    }
  };

  const handleRefuse = async () => {
    if (!refusalReason.trim()) {
      toast.error("Indique o motivo da recusa.");
      return;
    }
    setLoading(true);
    try {
      await refuseTransfer({ om, transfer, refusalReason: refusalReason.trim(), currentUser });
      toast.success("Tarefa recusada. O supervisor foi notificado.");
      onDone?.();
      onClose();
    } catch (err) {
      toast.error("Erro ao recusar: " + (err.message || "tente novamente"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <div className="rounded-xl border-2 border-indigo-200 bg-indigo-50 p-3 mb-3">
        <div className="flex items-start gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-indigo-100 flex items-center justify-center flex-shrink-0">
            <AlertCircle className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold text-indigo-900">Manutenção transferida para si</p>
            <p className="text-xs text-indigo-700 mt-0.5">
              <strong>{transfer.from_technician_name || "—"}</strong> transferiu esta manutenção.
              Motivo: {transfer.transfer_reason}
            </p>
            {transfer.transfer_notes && (
              <p className="text-xs text-indigo-600 mt-1 bg-white/60 rounded p-1.5">{transfer.transfer_notes}</p>
            )}
            <div className="flex gap-2 mt-2.5">
              <Button onClick={handleAccept} disabled={loading} size="sm" className="h-8 bg-emerald-600 hover:bg-emerald-700">
                {loading ? <Loader2 className="w-3 h-3 mr-1 animate-spin" /> : <UserCheck className="w-3 h-3 mr-1" />}
                Aceitar tarefa
              </Button>
              <Button onClick={() => setShowRefuse(true)} disabled={loading} size="sm" variant="outline" className="h-8 text-red-600 border-red-200 hover:bg-red-50">
                <UserX className="w-3 h-3 mr-1" />Recusar tarefa
              </Button>
            </div>
          </div>
        </div>
      </div>

      {showRefuse && (
        <Dialog open={true} onOpenChange={() => setShowRefuse(false)}>
          <DialogContent className="max-w-sm">
            <DialogHeader>
              <DialogTitle>Recusar Tarefa</DialogTitle>
            </DialogHeader>
            <div className="py-2">
              <Label>Motivo da recusa *</Label>
              <Textarea
                value={refusalReason}
                onChange={e => setRefusalReason(e.target.value)}
                rows={3}
                placeholder="Explique o motivo pelo qual não pode aceitar..."
              />
              <p className="text-xs text-amber-600 mt-2">A tarefa retornará ao supervisor/gestor responsável.</p>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowRefuse(false)}>Cancelar</Button>
              <Button onClick={handleRefuse} disabled={loading || !refusalReason.trim()} className="bg-red-600 hover:bg-red-700">
                {loading ? <Loader2 className="w-3 h-3 mr-1 animate-spin" /> : null}
                Confirmar Recusa
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}