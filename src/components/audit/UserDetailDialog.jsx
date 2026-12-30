import { useState, useEffect, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { idleSeconds, sessionSeconds, formatDuration, getUserStatus, ACTION_LABELS, ACTION_COLORS, ROLE_LABELS } from "@/lib/auditUtils";
import { format } from "date-fns";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Play, Pause, RotateCcw, Clock, Monitor, MapPin, LayoutGrid, History } from "lucide-react";
import { cn } from "@/lib/utils";

export default function UserDetailDialog({ activity, open, onClose }) {
  const [currentActivity, setCurrentActivity] = useState(null);
  const [sessionLogs, setSessionLogs] = useState([]);
  const [replayStep, setReplayStep] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [, setTick] = useState(0);

  useEffect(() => {
    if (!open || !activity?.id) return;
    setCurrentActivity(activity);
    base44.entities.UserActivity.get(activity.id).then(setCurrentActivity).catch(() => {});
    if (activity?.session_id) {
      base44.entities.AuditLog.filter({ session_id: activity.session_id }, "timestamp", 100).then(setSessionLogs).catch(() => setSessionLogs([]));
    }
    return () => { setPlaying(false); setReplayStep(-1); };
  }, [open, activity?.id, activity?.session_id]);

  useEffect(() => {
    const i = setInterval(() => setTick(t => t + 1), 2000);
    return () => clearInterval(i);
  }, []);

  useEffect(() => {
    if (!playing) return;
    if (replayStep >= sessionLogs.length - 1) { setPlaying(false); return; }
    const t = setTimeout(() => setReplayStep(s => s + 1), 1500);
    return () => clearTimeout(t);
  }, [playing, replayStep, sessionLogs.length]);

  const modulesVisited = useMemo(() => Array.from(new Set(sessionLogs.map(l => l.page).filter(Boolean))), [sessionLogs]);
  const st = getUserStatus(currentActivity);

  const handlePlay = () => {
    if (sessionLogs.length === 0) return;
    setReplayStep(replayStep >= sessionLogs.length - 1 ? 0 : replayStep + 1);
    setPlaying(true);
  };

  if (!currentActivity) return null;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto bg-slate-900 border-slate-700">
        <DialogHeader>
          <DialogTitle className="text-white flex items-center gap-2">
            <div className="relative">
              <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center text-white text-sm font-bold">{(currentActivity.user_name || "?")[0].toUpperCase()}</div>
              <div className={cn("absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-slate-900", st.dot)} />
            </div>
            {currentActivity.user_name}
            <span className={cn("text-xs font-medium", st.color)}>{st.label}</span>
          </DialogTitle>
        </DialogHeader>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
          <div className="bg-slate-800/60 rounded-lg p-2.5"><p className="text-slate-500">Perfil</p><p className="text-white font-medium">{ROLE_LABELS[currentActivity.user_role] || currentActivity.user_role}</p></div>
          <div className="bg-slate-800/60 rounded-lg p-2.5"><p className="text-slate-500">Página Atual</p><p className="text-white font-medium truncate">{currentActivity.current_page || "—"}</p></div>
          <div className="bg-slate-800/60 rounded-lg p-2.5"><p className="text-slate-500">Tempo Inativo</p><p className="text-white font-medium">{formatDuration(idleSeconds(currentActivity.last_action_time))}</p></div>
          <div className="bg-slate-800/60 rounded-lg p-2.5"><p className="text-slate-500">Sessão</p><p className="text-white font-medium">{formatDuration(sessionSeconds(currentActivity.login_time))}</p></div>
          <div className="bg-slate-800/60 rounded-lg p-2.5"><p className="text-slate-500"><Monitor className="w-3 h-3 inline mr-1" />Dispositivo</p><p className="text-white font-medium">{currentActivity.device || "—"} · {currentActivity.os || "—"}</p></div>
          <div className="bg-slate-800/60 rounded-lg p-2.5"><p className="text-slate-500">Browser</p><p className="text-white font-medium">{currentActivity.browser || "—"}</p></div>
          <div className="bg-slate-800/60 rounded-lg p-2.5"><p className="text-slate-500"><MapPin className="w-3 h-3 inline mr-1" />Localização</p><p className="text-white font-medium">{currentActivity.city || "—"}, {currentActivity.country || "—"}</p></div>
          <div className="bg-slate-800/60 rounded-lg p-2.5"><p className="text-slate-500"><Clock className="w-3 h-3 inline mr-1" />Login</p><p className="text-white font-medium">{currentActivity.login_time ? format(new Date(currentActivity.login_time), "dd/MM HH:mm") : "—"}</p></div>
        </div>

        <div className="bg-slate-800/60 rounded-lg p-2.5">
          <p className="text-xs text-slate-500 mb-0.5">Última Ação</p>
          <p className="text-sm text-white">{currentActivity.last_action || "—"}</p>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-white mb-2 flex items-center gap-1.5"><LayoutGrid className="w-4 h-4 text-purple-400" /> Módulos Visitados ({modulesVisited.length})</h3>
          <div className="flex flex-wrap gap-1.5">
            {modulesVisited.map(m => <span key={m} className="text-xs bg-slate-800 text-slate-300 rounded-full px-2.5 py-1 border border-slate-700">{m}</span>)}
            {modulesVisited.length === 0 && <span className="text-xs text-slate-500">Nenhum módulo visitado</span>}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-semibold text-white flex items-center gap-1.5"><History className="w-4 h-4 text-blue-400" /> Reprodução da Sessão ({sessionLogs.length} ações)</h3>
            <div className="flex gap-1.5">
              <Button size="sm" variant="outline" onClick={handlePlay} disabled={sessionLogs.length === 0} className="border-slate-600 text-slate-300 h-7 text-xs">
                {playing ? (<><Pause className="w-3 h-3 mr-1" />Pausar</>) : (<><Play className="w-3 h-3 mr-1" />Reproduzir</>)}
              </Button>
              <Button size="sm" variant="outline" onClick={() => { setPlaying(false); setReplayStep(-1); }} className="border-slate-600 text-slate-300 h-7 text-xs">
                <RotateCcw className="w-3 h-3 mr-1" />Reiniciar
              </Button>
            </div>
          </div>
          <div className="bg-slate-800/40 rounded-lg p-2 max-h-[300px] overflow-y-auto space-y-1">
            {sessionLogs.length === 0 ? <p className="text-sm text-slate-500 text-center py-4">Sem registos de sessão</p> : sessionLogs.map((log, i) => (
              <div key={log.id || i} className={cn("flex items-start gap-2 p-2 rounded-lg transition-all", replayStep === i ? "bg-blue-600/30 ring-1 ring-blue-500" : "hover:bg-slate-700/30")}>
                <span className="text-xs text-slate-500 font-mono flex-shrink-0 w-16">{log.timestamp ? format(new Date(log.timestamp), "HH:mm:ss") : "—"}</span>
                <span className={cn("text-xs font-medium px-1.5 py-0.5 rounded-full flex-shrink-0", ACTION_COLORS[log.action] || "text-slate-400 bg-slate-500/10")}>{ACTION_LABELS[log.action] || log.action}</span>
                <span className="text-sm text-slate-300 flex-1">{log.record_name || log.entity_type || log.page || ""}</span>
                <span className="text-xs text-slate-500 flex-shrink-0">{log.duration_ms ? `${log.duration_ms}ms` : ""}</span>
              </div>
            ))}
          </div>
          {replayStep >= 0 && replayStep < sessionLogs.length && (
            <p className="text-xs text-slate-400 mt-1.5 text-center">Passo {replayStep + 1} de {sessionLogs.length}</p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}