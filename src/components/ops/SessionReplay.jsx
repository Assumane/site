import { useState, useEffect, useMemo, useRef } from "react";
import { base44 } from "@/api/base44Client";
import { ACTION_VERBS, ACTION_DOT_COLORS, ROLE_LABELS } from "@/lib/auditUtils";
import { Play, Pause, SkipForward, SkipBack, Clock, Activity, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";

export default function SessionReplay() {
  const [logs, setLogs] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [selectedSession, setSelectedSession] = useState(null);
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const timerRef = useRef(null);

  useEffect(() => {
    base44.entities.AuditLog.list("-created_date", 500).then(data => {
      setLogs(data);
      const sessMap = {};
      data.forEach(l => { if (l.session_id) { if (!sessMap[l.session_id]) sessMap[l.session_id] = { id: l.session_id, user: l.user_name, count: 0, first: l.timestamp, last: l.timestamp }; sessMap[l.session_id].count++; if (l.timestamp < sessMap[l.session_id].first) sessMap[l.session_id].first = l.timestamp; if (l.timestamp > sessMap[l.session_id].last) sessMap[l.session_id].last = l.timestamp; } });
      setSessions(Object.values(sessMap).sort((a, b) => b.last.localeCompare(a.last)).slice(0, 50));
    }).catch(() => {});
    const unsub = base44.entities.AuditLog.subscribe(e => { if (e.type === "create") setLogs(prev => [e.data, ...prev].slice(0, 500)); });
    return unsub;
  }, []);

  const sessionLogs = useMemo(() => {
    if (!selectedSession) return [];
    return logs.filter(l => l.session_id === selectedSession).sort((a, b) => (a.timestamp || "").localeCompare(b.timestamp || ""));
  }, [logs, selectedSession]);

  useEffect(() => {
    if (playing && sessionLogs.length > 0) {
      timerRef.current = setInterval(() => {
        setPosition(p => { if (p >= sessionLogs.length - 1) { setPlaying(false); return p; } return p + 1; });
      }, 1000);
      return () => clearInterval(timerRef.current);
    }
  }, [playing, sessionLogs.length]);

  useEffect(() => { setPosition(0); setPlaying(false); }, [selectedSession]);

  const currentEvent = sessionLogs[position];

  return (
    <div className="space-y-4">
      <div className="bg-slate-800/40 rounded-xl border border-slate-700/50 p-3">
        <h2 className="text-lg font-bold text-white flex items-center gap-2 mb-3"><Activity className="w-5 h-5 text-blue-400" /> Modo Replay de Sessão</h2>
        <select value={selectedSession || ""} onChange={e => setSelectedSession(e.target.value)} className="w-full bg-slate-700 text-white rounded-lg px-3 py-2 text-sm border border-slate-600">
          <option value="">Seleccionar sessão para reproduzir...</option>
          {sessions.map(s => <option key={s.id} value={s.id}>{s.user} — {s.count} eventos — {s.first ? format(new Date(s.first), "dd/MM HH:mm") : "—"}</option>)}
        </select>
      </div>

      {selectedSession && sessionLogs.length > 0 && (
        <>
          <div className="bg-slate-800/60 rounded-xl border border-slate-700/50 p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <span className="text-sm text-slate-400">Evento {position + 1} de {sessionLogs.length}</span>
                <span className="text-xs text-slate-500">·</span>
                <span className="text-xs text-slate-400">{Math.round((position / sessionLogs.length) * 100)}%</span>
              </div>
              <span className="text-xs text-slate-400 flex items-center gap-1"><Clock className="w-3 h-3" />{currentEvent?.timestamp ? format(new Date(currentEvent.timestamp), "HH:mm:ss") : "—"}</span>
            </div>
            <div className="h-2 bg-slate-700 rounded-full overflow-hidden mb-4">
              <div className="h-full bg-blue-600 rounded-full transition-all" style={{ width: `${((position + 1) / sessionLogs.length) * 100}%` }} />
            </div>
            <div className="flex items-center justify-center gap-3 mb-4">
              <button onClick={() => setPosition(p => Math.max(0, p - 1))} className="p-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-white"><SkipBack className="w-4 h-4" /></button>
              <button onClick={() => setPlaying(!playing)} className="p-3 rounded-full bg-blue-600 hover:bg-blue-500 text-white"><Play className="w-5 h-5" /></button>
              <button onClick={() => setPosition(p => Math.min(sessionLogs.length - 1, p + 1))} className="p-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-white"><SkipForward className="w-4 h-4" /></button>
            </div>
            {currentEvent && (
              <div className="bg-slate-900/50 rounded-lg p-4 border border-slate-700/50">
                <div className="flex items-center gap-2 mb-2">
                  <div className={cn("w-2.5 h-2.5 rounded-full", ACTION_DOT_COLORS[currentEvent.action] || "bg-slate-500")} />
                  <span className="text-sm font-medium text-white">{currentEvent.user_name}</span>
                  <span className="text-xs text-slate-500">({ROLE_LABELS[currentEvent.user_role] || currentEvent.user_role})</span>
                </div>
                <p className="text-sm text-slate-300">{ACTION_VERBS[currentEvent.action] || currentEvent.action} <span className="font-medium text-blue-300">{currentEvent.record_name || currentEvent.entity_type || currentEvent.page || ""}</span></p>
                {currentEvent.page && <p className="text-xs text-slate-400 mt-1">📍 {currentEvent.page}</p>}
                {currentEvent.ip_address && <p className="text-xs text-slate-500 mt-1">IP: {currentEvent.ip_address} · {currentEvent.city || "—"}</p>}
                {currentEvent.details && <p className="text-xs text-slate-400 mt-1">{currentEvent.details}</p>}
              </div>
            )}
          </div>

          <div className="bg-slate-800/40 rounded-xl border border-slate-700/50 p-3 max-h-[300px] overflow-y-auto">
            <h3 className="text-sm font-semibold text-white mb-2">Timeline Completa</h3>
            {sessionLogs.map((l, i) => (
              <button key={l.id || i} onClick={() => { setPosition(i); setPlaying(false); }} className={cn("w-full flex items-start gap-3 py-1.5 px-2 rounded-lg text-left", i === position ? "bg-blue-600/20" : "hover:bg-slate-700/30")}>
                <span className="text-xs text-slate-500 font-mono flex-shrink-0">{l.timestamp ? format(new Date(l.timestamp), "HH:mm:ss") : "—"}</span>
                <div className={cn("w-2 h-2 rounded-full mt-1.5 flex-shrink-0", ACTION_DOT_COLORS[l.action] || "bg-slate-500")} />
                <span className="text-xs text-slate-300 flex-1">{ACTION_VERBS[l.action] || l.action} {l.record_name || l.entity_type || l.page || ""}</span>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}