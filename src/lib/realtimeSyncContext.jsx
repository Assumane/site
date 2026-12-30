import { createContext, useContext, useState, useEffect, useCallback, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";

const SyncContext = createContext(null);

// Module-level updater so useRealtimeSync can notify without context access
let _syncUpdater = null;
export function notifySynced() { if (_syncUpdater) _syncUpdater(); }

// ---------------------------------------------------------------------------
// Registo global de formulários com alterações não submetidas (dirty forms).
// O Auto Refresh é SUSPENSO enquanto existir pelo menos um formulário sujo,
// garantindo que texto, selecções, filtros, paginação e navegação em curso
// nunca sejam substituídos por uma actualização de dados em segundo plano.
// ---------------------------------------------------------------------------
const _dirtyForms = new Set();
export function registerDirtyForm(token) {
  if (token) _dirtyForms.add(token);
}
export function unregisterDirtyForm(token) {
  _dirtyForms.delete(token);
}
export function hasDirtyForms() {
  return _dirtyForms.size > 0;
}

export function SyncProvider({ children }) {
  // Status flow:
  // "synced"      → ● Em tempo real (connected, real-time active)
  // "reconnecting" → ○ Reconectando... (connection lost, trying to reconnect)
  // "syncing"     → ● Sincronizado (just recovered, syncing pending changes → then "synced")
  const [status, setStatus] = useState(typeof navigator !== "undefined" && navigator.onLine ? "synced" : "reconnecting");
  const [lastSync, setLastSync] = useState(new Date());
  const [pendingCount, setPendingCount] = useState(0);
  const syncTimerRef = useRef(null);

  const refreshPending = useCallback(() => {
    try { setPendingCount(JSON.parse(localStorage.getItem("offlineQueue") || "[]").length); } catch { setPendingCount(0); }
  }, []);

  const markSynced = useCallback(() => {
    if (typeof navigator !== "undefined" && navigator.onLine) {
      setStatus((prev) => {
        if (prev === "synced") return prev; // already in real-time
        return "synced";
      });
      setLastSync(new Date());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Register the updater so useRealtimeSync can call notifySynced()
  useEffect(() => {
    _syncUpdater = markSynced;
    return () => { _syncUpdater = null; };
  }, [markSynced]);

  // ===========================================================================
  // AUTO REFRESH GLOBAL — silencioso, rápido, incremental e não interruptivo.
  //
  // Princípios:
  //  • Actualiza apenas queries activas E stale (refrescamento incremental —
  //    dados obtidos há menos de staleTime não são re-requisitados).
  //  • SUSPENSO enquanto há formulários sujos, foco em input, dialogs abertos,
  //    separador oculto ou sem rede — nunca limpa dados em uso.
  //  • Controlo de concorrência: uma única actualização de cada vez (in-flight).
  //  • Falha de rede silenciosa: preserva os dados apresentados e tenta no
  //    próximo ciclo, sem bloquear o utilizador.
  //  • Sem animações, ecrãs de carregamento, flashes ou notificações.
  //  • O refresco verdadeiramente incremental (por registo) é feito pelas
  //    subscrições em tempo real (useRealtimeSync); este poll é a rede de
  //    segurança para eventos que a subscrição possa perder.
  // ===========================================================================
  const queryClient = useQueryClient();
  const [lastRefresh, setLastRefresh] = useState(() => new Date());
  const refreshInFlight = useRef(false);

  const refresh = useCallback(async () => {
    // Controlo de concorrência — nunca duas actualizações simultâneas.
    if (refreshInFlight.current) return;
    // Sem rede: preserva os dados, nada a fazer.
    if (typeof navigator !== "undefined" && !navigator.onLine) return;
    // Separador oculto: evita trabalho desnecessário em segundo plano.
    if (typeof document !== "undefined" && document.hidden) return;
    // Formulário com alterações não submetidas: suspende a actualização.
    if (hasDirtyForms()) return;
    if (typeof document !== "undefined") {
      const el = document.activeElement;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable)) return;
      if (document.querySelector("[role='dialog'], [role='alertdialog']")) return;
    }
    refreshInFlight.current = true;
    try {
      // refetchQueries com type:active + stale:true → só refaz queries activas
      // cujos dados já estão stale. Dados frescos (dentro do staleTime) não são
      // re-requisitados. Não marca queries inactivas como stale (evita refetch
      // desnecessário ao voltar a um módulo). Não desmonta componentes nem
      // limpa estados locais — React Query actualiza o cache in-place.
      await queryClient.refetchQueries({ type: "active", stale: true });
      setLastRefresh(new Date());
      markSynced();
    } catch {
      // Falha silenciosa: preserva os dados apresentados, tenta no próximo ciclo.
    } finally {
      refreshInFlight.current = false;
    }
  }, [queryClient, markSynced]);

  // Poll de segurança — intervalo calmo (30s). As subscrições em tempo real
  // tratam as actualizações imediatas; este poll só apanha o que escapar.
  useEffect(() => {
    const id = setInterval(() => { refresh(); }, 30000);
    return () => clearInterval(id);
  }, [refresh]);

  // Refrescar quando o utilizador volta ao separador ou foca a janela
  // (os guards do refresh() continuam a proteger formulários/edições).
  useEffect(() => {
    const onVis = () => { if (!document.hidden) refresh(); };
    const onFocus = () => refresh();
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("focus", onFocus);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("focus", onFocus);
    };
  }, [refresh]);

  // ---------------------------------------------------------------------------
  // Actualização silenciosa e dirigida após uma operação do utilizador
  // (guardar/editar/concluir). Invalida apenas as queries da entidade afectada
  // — sem tocar nos restantes módulos, formulários ou estados locais.
  // Prefix matching: queryKey: [entity] corresponde a ["Equipment", ...] etc.
  // ---------------------------------------------------------------------------
  const refreshEntity = useCallback(async (entityName) => {
    if (!entityName) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) return;
    try {
      await queryClient.invalidateQueries({ queryKey: [entityName], refetchType: "active" });
      setLastRefresh(new Date());
      markSynced();
    } catch {
      // Silencioso: preserva dados, o Auto Refresh normal repõe entretanto.
    }
  }, [queryClient, markSynced]);

  // Actualização dirigida a uma query key específica (após save local).
  const refreshSpecific = useCallback(async (queryKey) => {
    if (!queryKey) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) return;
    try {
      await queryClient.invalidateQueries({ queryKey, refetchType: "active" });
      setLastRefresh(new Date());
      markSynced();
    } catch {
      // Silencioso.
    }
  }, [queryClient, markSynced]);

  // Transition from "syncing" → "synced" after recovery (shows "Sincronizado" briefly)
  const transitionToRealtime = useCallback(() => {
    if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    syncTimerRef.current = setTimeout(() => setStatus("synced"), 3000);
  }, []);

  // Online/offline detection + auto-reconnect with queue replay
  useEffect(() => {
    refreshPending();
    const handleOnline = async () => {
      setStatus("syncing");
      await replayQueue();
      setLastSync(new Date());
      transitionToRealtime();
    };
    const handleOffline = () => setStatus("reconnecting");
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    };
  }, [refreshPending, transitionToRealtime]);

  // Replay queued offline operations
  const replayQueue = async () => {
    let queue = [];
    try { queue = JSON.parse(localStorage.getItem("offlineQueue") || "[]"); } catch {}
    if (queue.length === 0) return;
    for (const op of queue) {
      try {
        if (op.type === "create") await base44.entities[op.entity].create(op.data);
        if (op.type === "update") await base44.entities[op.entity].update(op.id, op.data);
        if (op.type === "delete") await base44.entities[op.entity].delete(op.id);
      } catch (e) { console.error("[Sync] Replay failed:", e); }
    }
    localStorage.setItem("offlineQueue", "[]");
    refreshPending();
  };

  const queueOperation = useCallback((op) => {
    let queue = [];
    try { queue = JSON.parse(localStorage.getItem("offlineQueue") || "[]"); } catch {}
    queue.push({ ...op, timestamp: new Date().toISOString() });
    localStorage.setItem("offlineQueue", JSON.stringify(queue));
    refreshPending();
  }, [refreshPending]);

  // Safe wrappers — if offline or API fails, queue the operation.
  // Após sucesso, actualiza SILENCIOSAMENTE apenas a entidade afectada.
  const safeCreate = useCallback(async (entity, data) => {
    if (navigator.onLine) {
      try { const r = await base44.entities[entity].create(data); void refreshEntity(entity); return r; }
      catch { queueOperation({ type: "create", entity, data }); return { _offline: true }; }
    }
    queueOperation({ type: "create", entity, data });
    return { _offline: true };
  }, [queueOperation, refreshEntity]);

  const safeUpdate = useCallback(async (entity, id, data) => {
    if (navigator.onLine) {
      try { const r = await base44.entities[entity].update(id, data); void refreshEntity(entity); return r; }
      catch { queueOperation({ type: "update", entity, id, data }); return { _offline: true }; }
    }
    queueOperation({ type: "update", entity, id, data });
    return { _offline: true };
  }, [queueOperation, refreshEntity]);

  const safeDelete = useCallback(async (entity, id) => {
    if (navigator.onLine) {
      try { const r = await base44.entities[entity].delete(id); void refreshEntity(entity); return r; }
      catch { queueOperation({ type: "delete", entity, id }); return { _offline: true }; }
    }
    queueOperation({ type: "delete", entity, id });
    return { _offline: true };
  }, [queueOperation, refreshEntity]);

  // --- Offline data caching for reads ---
  const cacheEntityData = useCallback((entity, data) => {
    try { localStorage.setItem(`cache_${entity}`, JSON.stringify({ data, timestamp: new Date().toISOString() })); } catch {}
  }, []);

  const getCachedData = useCallback((entity) => {
    try { const c = JSON.parse(localStorage.getItem(`cache_${entity}`) || "null"); return c?.data || []; } catch { return []; }
  }, []);

  const safeList = useCallback(async (entity, sort, limit) => {
    if (navigator.onLine) {
      try { const data = await base44.entities[entity].list(sort, limit); cacheEntityData(entity, data); return data; }
      catch { return getCachedData(entity); }
    }
    return getCachedData(entity);
  }, [cacheEntityData, getCachedData]);

  const safeFilter = useCallback(async (entity, query, sort, limit) => {
    if (navigator.onLine) {
      try { const data = await base44.entities[entity].filter(query, sort, limit); cacheEntityData(entity, data); return data; }
      catch { return getCachedData(entity); }
    }
    return getCachedData(entity);
  }, [cacheEntityData, getCachedData]);

  // Replay pending operations on mount if already online
  useEffect(() => {
    if (navigator.onLine) {
      const queue = JSON.parse(localStorage.getItem("offlineQueue") || "[]");
      if (queue.length > 0) {
        setStatus("syncing");
        replayQueue().then(() => { setLastSync(new Date()); transitionToRealtime(); });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <SyncContext.Provider value={{
      status, lastSync, lastRefresh, pendingCount, markSynced, refresh,
      refreshEntity, refreshSpecific,
      registerDirtyForm, unregisterDirtyForm,
      safeCreate, safeUpdate, safeDelete, safeList, safeFilter, queueOperation
    }}>
      {children}
    </SyncContext.Provider>
  );
}

export function useSyncStatus() {
  const ctx = useContext(SyncContext);
  if (!ctx) return {
    status: "synced", lastSync: new Date(), lastRefresh: new Date(), pendingCount: 0,
    markSynced: () => {}, refresh: async () => {},
    refreshEntity: async () => {}, refreshSpecific: async () => {},
    registerDirtyForm: () => {}, unregisterDirtyForm: () => {},
    safeCreate: async () => ({}), safeUpdate: async () => ({}), safeDelete: async () => ({}),
    queueOperation: () => {}
  };
  return ctx;
}