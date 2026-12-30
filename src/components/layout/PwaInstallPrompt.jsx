import { useState, useEffect } from "react";
import { Download, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePwaInstall } from "@/hooks/usePwaInstall";

export default function PwaInstallPrompt() {
  const { canInstall, promptInstall } = usePwaInstall();
  const [dismissed, setDismissed] = useState(false);

  // Mostrar apenas uma vez por sessão
  useEffect(() => {
    const seen = sessionStorage.getItem("sigma-pwa-prompt-dismissed");
    if (seen) setDismissed(true);
  }, []);

  if (!canInstall || dismissed) return null;

  const handleInstall = async () => {
    const accepted = await promptInstall();
    if (accepted) setDismissed(true);
  };

  const handleDismiss = () => {
    setDismissed(true);
    sessionStorage.setItem("sigma-pwa-prompt-dismissed", "1");
  };

  return (
    <div className="fixed bottom-4 left-4 right-4 z-40 mx-auto max-w-sm rounded-xl border border-blue-200 bg-card p-4 shadow-lg lg:left-20">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
          <Download className="h-5 w-5 text-primary" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-slate-900">Instalar SIGMA</p>
          <p className="mt-0.5 text-xs text-slate-500">
            Instale a aplicação no seu dispositivo para acesso rápido e funcionamento offline.
          </p>
          <div className="mt-3 flex gap-2">
            <Button size="sm" onClick={handleInstall} className="flex-1">
              <Download className="h-3.5 w-3.5 mr-1.5" />Instalar
            </Button>
            <Button size="sm" variant="ghost" onClick={handleDismiss}>
              <X className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}