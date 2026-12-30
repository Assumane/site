import { useState, useEffect } from "react";
import { useUserPermissions } from "@/lib/permissions";
import { useSystemHealth } from "@/hooks/useSystemHealth";
import { useTaskQueue } from "@/hooks/useTaskQueue";
import { Gauge, Activity, ListChecks, TrendingUp, Server, Cpu } from "lucide-react";
import { cn } from "@/lib/utils";
import HealthStatus from "@/components/performance/HealthStatus";
import TaskQueuePanel from "@/components/performance/TaskQueuePanel";
import PerformanceMetrics from "@/components/performance/PerformanceMetrics";

const TABS = [
  { key: "health", label: "Saúde do Sistema", icon: Activity },
  { key: "tasks", label: "Fila de Tarefas", icon: ListChecks },
  { key: "metrics", label: "Métricas de Performance", icon: Gauge },
  { key: "scalability", label: "Escalabilidade", icon: TrendingUp },
];

export default function PerformanceCenter() {
  const { user, authLoading } = useUserPermissions();
  const [tab, setTab] = useState("health");
  const health = useSystemHealth();
  const taskQueue = useTaskQueue(true);

  if (authLoading) return <div className="flex items-center justify-center min-h-[400px]"><div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" /></div>;
  if (!user) return null;

  return (
    <div className="p-4 lg:p-6 space-y-4">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center"><Gauge className="w-5 h-5 text-white" /></div>
        <div>
          <h1 className="text-xl font-bold text-white">Centro de Performance e Disponibilidade</h1>
          <p className="text-sm text-slate-400">Alta Performance · Escalabilidade · Alta Disponibilidade · Continuidade Operacional</p>
        </div>
      </div>

      <div className="flex gap-1 p-1 bg-slate-800/50 rounded-xl overflow-x-auto">
        {TABS.map(t => (
          <button key={t.key} onClick={() => setTab(t.key)} className={cn("flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors", tab === t.key ? "bg-blue-600 text-white" : "text-slate-400 hover:text-white hover:bg-slate-700")}>
            <t.icon className="w-4 h-4" />{t.label}
          </button>
        ))}
      </div>

      {tab === "health" && <HealthStatus health={health} />}
      {tab === "tasks" && <TaskQueuePanel taskQueue={taskQueue} />}
      {tab === "metrics" && <PerformanceMetrics />}
      {tab === "scalability" && <ScalabilityPanel />}
    </div>
  );
}

function ScalabilityPanel() {
  const [concurrentUsers, setConcurrentUsers] = useState(0);
  const [maxCapacity] = useState(500);

  useEffect(() => {
    // Estimate concurrent users from UserActivity
    import("@/api/base44Client").then(({ base44 }) => {
      base44.entities.UserActivity.filter({ is_online: true }, "-last_seen", 100)
        .then(data => setConcurrentUsers(data.length))
        .catch(() => {});
    });
    const timer = setInterval(() => {
      import("@/api/base44Client").then(({ base44 }) => {
        base44.entities.UserActivity.filter({ is_online: true }, "-last_seen", 100)
          .then(data => setConcurrentUsers(data.length))
          .catch(() => {});
      });
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  const loadPercent = Math.min(100, (concurrentUsers / maxCapacity) * 100);

  return (
    <div className="space-y-3">
      <div className="bg-slate-800/40 rounded-xl border border-slate-700/50 p-4">
        <div className="flex items-center gap-2 mb-3"><Server className="w-5 h-5 text-blue-400" /><h3 className="font-semibold text-white">Capacidade Actual</h3></div>
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm text-slate-300">Utilizadores em simultâneo</span>
          <span className="text-2xl font-bold text-white">{concurrentUsers}<span className="text-sm text-slate-500"> / {maxCapacity}</span></span>
        </div>
        <div className="h-3 bg-slate-700 rounded-full overflow-hidden">
          <div className={cn("h-full rounded-full transition-all", loadPercent < 60 ? "bg-emerald-500" : loadPercent < 85 ? "bg-amber-500" : "bg-red-500")} style={{ width: `${loadPercent}%` }} />
        </div>
        <p className="text-xs text-slate-400 mt-2">
          {loadPercent < 60 ? "Sistema a operar com folga de capacidade." : loadPercent < 85 ? "Sistema a aproximar-se do limite de capacidade." : "Sistema próximo do limite — considere escalar recursos."}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="bg-slate-800/40 rounded-xl border border-slate-700/50 p-4">
          <Cpu className="w-5 h-5 text-purple-400 mb-2" />
          <p className="text-sm font-semibold text-white">Arquitectura</p>
          <p className="text-xs text-slate-400 mt-1">Backend-as-a-Service gerido pela plataforma SIGMA Cloud. Auto-escalabilidade da infraestrutura garantida pelo provedor de cloud.</p>
        </div>
        <div className="bg-slate-800/40 rounded-xl border border-slate-700/50 p-4">
          <Activity className="w-5 h-5 text-emerald-400 mb-2" />
          <p className="text-sm font-semibold text-white">Continuidade</p>
          <p className="text-xs text-slate-400 mt-1">Circuit breaker, cache offline-first, fila assíncrona e recuperação automática garantem operação contínua mesmo durante falhas temporárias.</p>
        </div>
      </div>

      <div className="bg-slate-800/40 rounded-xl border border-slate-700/50 p-4">
        <h3 className="font-semibold text-white mb-3">Recomendações de Escalabilidade</h3>
        <div className="space-y-2 text-xs text-slate-300">
          <p>✓ <strong>Paginação:</strong> Listas carregam lotes de 200 registos com paginação client-side, evitando carregamento desnecessário.</p>
          <p>✓ <strong>Cache:</strong> React Query mantém dados em cache por 30s (stale) e 5min (gc), reduzindo chamadas à API.</p>
          <p>✓ <strong>Tempo real:</strong> Subscrições WebSocket evitam polling e reduzem carga no servidor.</p>
          <p>✓ <strong>Offline-first:</strong> Operações são colocadas em fila quando offline e sincronizadas automaticamente.</p>
          <p>✓ <strong>Tarefas assíncronas:</strong> Operações pesadas (emails, relatórios, backups) são processadas em segundo plano.</p>
          <p>⚠ <strong>Créditos de integração:</strong> SendEmail e InvokeLLM estão bloqueados até reset de créditos ou upgrade de tier.</p>
        </div>
      </div>
    </div>
  );
}