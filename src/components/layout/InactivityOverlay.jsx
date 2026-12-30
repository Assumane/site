import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Lock, AlertTriangle, Clock } from "lucide-react";

export default function InactivityOverlay({ state, countdown, onUnlock, user }) {
  if (state === "warning") {
    return (
      <Dialog open={true}>
        <DialogContent className="max-w-sm bg-slate-900 border-amber-500/50 [&>button]:hidden" onOpenChange={() => {}}>
          <DialogHeader>
            <div className="mx-auto w-12 h-12 rounded-full bg-amber-500/20 flex items-center justify-center mb-2">
              <AlertTriangle className="w-6 h-6 text-amber-400" />
            </div>
            <DialogTitle className="text-center text-white">Inactividade Detectada</DialogTitle>
            <DialogDescription className="text-center text-slate-400">
              Está inactivo há mais de 10 minutos. A sessão será bloqueada em <span className="font-bold text-amber-400">{countdown} minuto(s)</span>.
            </DialogDescription>
          </DialogHeader>
          <Button onClick={onUnlock} className="bg-amber-600 hover:bg-amber-700 w-full">
            <Clock className="w-4 h-4 mr-1.5" /> Continuar Sessão
          </Button>
        </DialogContent>
      </Dialog>
    );
  }

  if (state === "locked") {
    return (
      <div className="fixed inset-0 z-[100] bg-slate-900/95 backdrop-blur-md flex items-center justify-center">
        <div className="text-center max-w-sm px-6">
          <div className="mx-auto w-16 h-16 rounded-full bg-blue-600/20 flex items-center justify-center mb-4 ring-4 ring-blue-600/30">
            <Lock className="w-8 h-8 text-blue-400" />
          </div>
          <h2 className="text-xl font-bold text-white mb-2">Sessão Bloqueada</h2>
          <p className="text-sm text-slate-400 mb-1">A sua sessão foi bloqueada por inactividade.</p>
          <p className="text-sm text-slate-500 mb-6">
            A sessão será terminada em <span className="font-bold text-red-400">{countdown} minuto(s)</span>.
          </p>
          <div className="text-xs text-slate-500 mb-6">
            {user?.full_name} · {user?.email}
          </div>
          <Button onClick={onUnlock} size="lg" className="bg-blue-600 hover:bg-blue-700 w-full">
            <Lock className="w-4 h-4 mr-2" /> Clique para Continuar
          </Button>
        </div>
      </div>
    );
  }

  return null;
}