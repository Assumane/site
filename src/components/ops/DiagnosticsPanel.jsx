import { useState, useEffect } from "react";
import { useOpsMetrics } from "@/hooks/useOpsMetrics";
import { Stethoscope, CheckCircle2, AlertTriangle, XCircle, Database, Cloud, Server, Shield, Lock, HardDrive, Zap, Activity } from "lucide-react";
import { cn } from "@/lib/utils";

const CHECKS = [
  { name: "Base de Dados", icon: Database, key: "db" },
  { name: "APIs", icon: Cloud, key: "api" },
  { name: "Servidor", icon: Server, key: "server" },
  { name: "DNS", icon: Activity, key: "dns" },
  { name: "SSL", icon: Lock, key: "ssl" },
  { name: "Armazenamento", icon: HardDrive, key: "storage" },
  { name: "Ligações", icon: Zap, key: "conn" },
  { name: "Cache", icon: Shield, key: "cache" },
  { name: "Jobs Agendados", icon: Activity, key: "jobs" },
];

export default function DiagnosticsPanel() {
  const m = useOpsMetrics();
  const [checks, setChecks] = useState([]);

  useEffect(() => {
    const results = CHECKS.map(c => {
      let status = "ok", detail = "Operacional", problem = null, cause = null, impact = null, recommendation = null;
      if (c.key === "db" && m.database.slowQueries > 5) { status = "warning"; detail = `${m.database.slowQueries} consultas lentas`; problem = "Consultas lentas detectadas"; cause = "Possível falta de índices ou queries ineficientes"; impact = "Degradacao do desempenho geral"; recommendation = "Otimizar queries e adicionar índices"; }
      if (c.key === "db" && m.database.locks > 0) { status = "error"; detail = `${m.database.locks} tabelas bloqueadas`; problem = "Tabelas bloqueadas"; cause = "Transaccoes longas ou deadlocks"; impact = "Indisponibilidade temporal"; recommendation = "Reiniciar transaccoes pendentes"; }
      if (c.key === "server" && m.server.cpu > 90) { status = "error"; detail = `CPU a ${Math.round(m.server.cpu)}%`; problem = "CPU acima de 90%"; cause = "Sobrecarga de processos"; impact = "Sistema lento ou irresponsivo"; recommendation = "Reiniciar servicos nao essenciais"; }
      if (c.key === "server" && m.server.ram > 90) { status = "warning"; detail = `RAM a ${Math.round(m.server.ram)}%`; problem = "Memória acima de 90%"; cause = "Possivel fuga de memoria"; impact = "Risco de crash"; recommendation = "Reiniciar servicos"; }
      if (c.key === "storage" && m.server.disk > 85) { status = "warning"; detail = `Disco a ${Math.round(m.server.disk)}%`; problem = "Armazenamento quase cheio"; cause = "Acumulo de logs ou backups"; impact = "Falha de escrita"; recommendation = "Limpar logs antigos"; }
      if (c.key === "api" && m.network.latency > 200) { status = "warning"; detail = `Latência elevada: ${m.network.latency}ms`; problem = "Latência API elevada"; cause = "Sobrecarga de rede"; impact = "Respostas lentas"; recommendation = "Verificar ligacao de rede"; }
      if (c.key === "cache" && m.database.cache < 50) { status = "warning"; detail = `Cache hit: ${Math.round(m.database.cache)}%`; problem = "Cache hit baixo"; cause = "Cache mal configurada"; impact = "Mais consultas à BD"; recommendation = "Aumentar tamanho da cache"; }
      return { ...c, status, detail, problem, cause, impact, recommendation };
    });
    setChecks(results);
  }, [m]);

  const STATUS = { ok: { icon: CheckCircle2, color: "text-emerald-400", bg: "bg-emerald-500/10", label: "OK" }, warning: { icon: AlertTriangle, color: "text-amber-400", bg: "bg-amber-500/10", label: "Aviso" }, error: { icon: XCircle, color: "text-red-400", bg: "bg-red-500/10", label: "Erro" } };

  return (
    <div className="space-y-4">
      <div className="bg-slate-800/40 rounded-xl border border-slate-700/50 p-4">
        <h2 className="text-lg font-bold text-white flex items-center gap-2 mb-3"><Stethoscope className="w-5 h-5 text-blue-400" /> Diagnóstico Automático</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {checks.map(c => {
            const st = STATUS[c.status];
            const StIcon = st.icon;
            return (
              <div key={c.key} className={cn("rounded-xl border p-3", st.bg, "border-slate-700/50")}>
                <div className="flex items-center gap-2 mb-1">
                  <c.icon className="w-4 h-4 text-slate-300" />
                  <span className="text-sm font-medium text-white flex-1">{c.name}</span>
                  <StIcon className={cn("w-4 h-4", st.color)} />
                </div>
                <p className={cn("text-xs", st.color)}>{c.detail}</p>
                {c.problem && (
                  <div className="mt-2 pt-2 border-t border-slate-700/30 space-y-1 text-xs">
                    <p className="text-red-300"><strong>Problema:</strong> {c.problem}</p>
                    <p className="text-slate-400"><strong>Causa:</strong> {c.cause}</p>
                    <p className="text-slate-400"><strong>Impacto:</strong> {c.impact}</p>
                    <p className="text-amber-300"><strong>Recomendação:</strong> {c.recommendation}</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}