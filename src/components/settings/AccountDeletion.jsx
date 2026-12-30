import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertTriangle, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";

export default function AccountDeletion({ user }) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(1);
  const [confirmText, setConfirmText] = useState("");
  const [loading, setLoading] = useState(false);

  const handleDelete = async () => {
    setLoading(true);
    try {
      await base44.auth.updateMe({ active: false });
      toast.success("Conta desactivada. A sessão será encerrada.");
      setTimeout(() => { base44.auth.logout(); }, 1500);
    } catch {
      toast.error("Erro ao desactivar a conta. Contacte o administrador.");
      setLoading(false);
    }
  };

  const reset = () => { setStep(1); setConfirmText(""); setOpen(false); };

  return (
    <>
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-red-600" />
          <p className="text-sm text-slate-700">A eliminação da conta é <strong>irreversível</strong>. O seu acesso será revogado e os dados desactivados.</p>
        </div>
        <Button variant="destructive" onClick={() => setOpen(true)} className="bg-red-600 hover:bg-red-700">
          <Trash2 className="w-4 h-4 mr-2" /> Eliminar a minha conta
        </Button>
      </div>

      <Dialog open={open} onOpenChange={(v) => !v && reset()}>
        <DialogContent className="max-w-md bg-white">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-600">
              <AlertTriangle className="w-5 h-5" /> Confirmar Eliminação de Conta
            </DialogTitle>
          </DialogHeader>

          {step === 1 && (
            <div className="space-y-4">
              <p className="text-sm text-slate-600">Tem a certeza que pretende eliminar a sua conta? Esta acção é <strong className="text-red-600">irreversível</strong>.</p>
              <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-xs text-red-700 space-y-1">
                <p>• O seu acesso ao sistema será revogado imediatamente</p>
                <p>• Os seus dados serão desactivados</p>
                <p>• Não poderá recuperar a conta após a eliminação</p>
              </div>
              <div className="flex gap-2 justify-end">
                <Button variant="outline" onClick={reset}>Cancelar</Button>
                <Button variant="destructive" onClick={() => setStep(2)} className="bg-red-600 hover:bg-red-700">Continuar</Button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <p className="text-sm text-slate-600">Para confirmar definitivamente, digite <strong className="text-red-600">ELIMINAR</strong> em maiúsculas:</p>
              <Input value={confirmText} onChange={e => setConfirmText(e.target.value)} placeholder="ELIMINAR" className="border-red-300" />
              <div className="flex gap-2 justify-end">
                <Button variant="outline" onClick={() => setStep(1)}>Voltar</Button>
                <Button variant="destructive" onClick={handleDelete} disabled={confirmText !== "ELIMINAR" || loading} className="bg-red-600 hover:bg-red-700">
                  {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Trash2 className="w-4 h-4 mr-2" />}
                  Eliminar Definitivamente
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}