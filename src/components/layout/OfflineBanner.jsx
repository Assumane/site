import { useState, useEffect } from "react";
import { WifiOff, Wifi, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";
import { useSyncStatus } from "@/lib/realtimeSyncContext";

export default function OfflineBanner() {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [showBack, setShowBack] = useState(false);
  const { pendingCount } = useSyncStatus();

  useEffect(() => {
    const goOnline  = () => { setIsOnline(true);  setShowBack(true); setTimeout(() => setShowBack(false), 4000); };
    const goOffline = () => { setIsOnline(false); setShowBack(false); };
    window.addEventListener("online",  goOnline);
    window.addEventListener("offline", goOffline);
    return () => { window.removeEventListener("online", goOnline); window.removeEventListener("offline", goOffline); };
  }, []);

  if (isOnline && !showBack) return null;

  return (
    <div className={cn(
      "fixed top-14 left-0 right-0 z-50 flex items-center justify-center py-2 px-4 text-sm font-medium transition-all",
      isOnline ? "bg-emerald-600 text-white" : "bg-red-600 text-white"
    )}>
      {isOnline
        ? <><Wifi className="w-4 h-4 mr-2" />Ligação restabelecida — dados sincronizados automaticamente</>
        : <><WifiOff className="w-4 h-4 mr-2" />Modo Offline activo — {pendingCount} {pendingCount === 1 ? "operação pendente" : "operações pendentes"} <RefreshCw className="w-3.5 h-3.5 ml-2 animate-spin" /> sincroniza ao regressar online</>
      }
    </div>
  );
}