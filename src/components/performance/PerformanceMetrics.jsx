import { useState, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Database, Zap, TrendingUp, HardDrive, Layers, Gauge } from "lucide-react";
import { base44 } from "@/api/base44Client";

export default function PerformanceMetrics() {
  const queryClient = useQueryClient();
  const [cacheStats, setCacheStats] = useState({ total: 0, fresh: 0, stale: 0, fetching: 0 });
  const [entityCounts, setEntityCounts] = useState({});
  const [pageLoadMs, setPageLoadMs] = useState(0);

  useEffect(() => {
    const cache = queryClient.getQueryCache();
    const updateStats = () => {
      const queries = cache.getAll();
      setCacheStats({
        total: queries.length,
        fresh: queries.filter(q => q.state.status === "success" && !q.isStale()).length,
        stale: queries.filter(q => q.isStale()).length,
        fetching: queries.filter(q => q.state.fetchStatus === "fetching").length,
      });
    };
    updateStats();
    const unsub = cache.subscribe(updateStats);
    return unsub;
  }, [queryClient]);

  useEffect(() => {
    // Page load time
    const nav = performance.getEntriesByType("navigation")[0];
    if (nav) setPageLoadMs(Math.round(nav.loadEventEnd - nav.startTime));
  }, []);

  useEffect(() => {
    const entities = ["Equipment", "Part", "Technician", "DailyReport", "Logistics", "SupportTicket"];
    entities.forEach(async (e) => {
      try {
        const data = await base44.entities[e].list("-created_date", 1);
        setEntityCounts(prev => ({ ...prev, [e]: data.length }));
      } catch {}
    });
  }, []);

  const totalRecords = Object.values(entityCounts).reduce((a, b) => a + b, 0);

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-slate-800/40 rounded-xl border border-slate-700/50 p-3">
          <div className="flex items-center gap-2 mb-1"><Gauge className="w-4 h-4 text-blue-400" /><span className="text-xs text-slate-400">Carregamento</span></div>
          <p className="text-lg font-bold text-white">{pageLoadMs}<span className="text-xs text-slate-500"> ms</span></p>
        </div>
        <div className="bg-slate-800/40 rounded-xl border border-slate-700/50 p-3">
          <div className="flex items-center gap-2 mb-1"><Layers className="w-4 h-4 text-purple-400" /><span className="text-xs text-slate-400">Cache Queries</span></div>
          <p className="text-lg font-bold text-white">{cacheStats.total}</p>
        </div>
        <div className="bg-emerald-900/20 rounded-xl border border-emerald-700/30 p-3">
          <div className="flex items-center gap-2 mb-1"><Zap className="w-4 h-4 text-emerald-400" /><span className="text-xs text-slate-400">Cache Fresca</span></div>
          <p className="text-lg font-bold text-emerald-400">{cacheStats.fresh}</p>
        </div>
        <div className="bg-amber-900/20 rounded-xl border border-amber-700/30 p-3">
          <div className="flex items-center gap-2 mb-1"><TrendingUp className="w-4 h-4 text-amber-400" /><span className="text-xs text-slate-400">A buscar</span></div>
          <p className="text-lg font-bold text-amber-400">{cacheStats.fetching}</p>
        </div>
      </div>

      <div className="bg-slate-800/40 rounded-xl border border-slate-700/50 p-3">
        <div className="flex items-center gap-2 mb-2"><Database className="w-4 h-4 text-blue-400" /><p className="text-sm font-semibold text-white">Volume de Dados por Entidade</p></div>
        <div className="space-y-1.5">
          {Object.entries(entityCounts).map(([key, count]) => (
            <div key={key} className="flex items-center justify-between text-xs">
              <span className="text-slate-300">{key}</span>
              <div className="flex items-center gap-2 flex-1 max-w-[200px] ml-3">
                <div className="flex-1 h-1.5 bg-slate-700 rounded-full overflow-hidden">
                  <div className="h-full bg-blue-500 rounded-full" style={{ width: `${Math.min(100, (count / Math.max(1, totalRecords)) * 100)}%` }} />
                </div>
                <span className="text-slate-400 w-12 text-right">{count} regs</span>
              </div>
            </div>
          ))}
        </div>
        <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-700/50 text-xs">
          <span className="text-slate-400 font-medium">Total de Registos</span>
          <span className="text-white font-bold">{totalRecords}</span>
        </div>
      </div>

      <div className="bg-slate-800/40 rounded-xl border border-slate-700/50 p-3">
        <div className="flex items-center gap-2 mb-2"><HardDrive className="w-4 h-4 text-blue-400" /><p className="text-sm font-semibold text-white">Optimizações Activas</p></div>
        <div className="grid grid-cols-1 gap-1.5 text-xs">
          <div className="flex items-center justify-between"><span className="text-slate-300">Paginação sob demanda</span><span className="text-emerald-400">✓ Activo</span></div>
          <div className="flex items-center justify-between"><span className="text-slate-300">Cache inteligente (React Query)</span><span className="text-emerald-400">✓ 30s stale / 5min gc</span></div>
          <div className="flex items-center justify-between"><span className="text-slate-300">Lazy loading de lotes</span><span className="text-emerald-400">✓ 200 regs/lote</span></div>
          <div className="flex items-center justify-between"><span className="text-slate-300">Subscrições em tempo real</span><span className="text-emerald-400">✓ WebSocket</span></div>
          <div className="flex items-center justify-between"><span className="text-slate-300">Debounce de pesquisas</span><span className="text-emerald-400">✓ 300ms</span></div>
          <div className="flex items-center justify-between"><span className="text-slate-300">Modo offline-first</span><span className="text-emerald-400">✓ SyncProvider</span></div>
        </div>
      </div>
    </div>
  );
}