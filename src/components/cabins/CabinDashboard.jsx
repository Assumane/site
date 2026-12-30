import { useMemo } from "react";
import { Home, AlertTriangle, Wrench, Clock, CheckCircle2, DollarSign, TrendingUp, ArrowLeftRight, ClipboardList } from "lucide-react";
import { cn } from "@/lib/utils";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";

const PIE_COLORS = ["#10b981", "#f59e0b", "#ef4444", "#3b82f6", "#8b5cf6", "#ec4899"];

export default function CabinDashboard({ cabins, components, workOrders, tasks, setActiveTab }) {
  const kpis = useMemo(() => {
    const operacional = cabins.filter(c => c.status === "operacional").length;
    const emManutencao = cabins.filter(c => c.status === "em_manutencao").length;
    const inoperacional = cabins.filter(c => c.status === "inoperacional").length;
    const parcial = cabins.filter(c => c.status === "parcialmente_operacional").length;
    const omAbertas = workOrders.filter(o => ["aberta", "atribuida", "em_diagnostico"].includes(o.status)).length;
    const emExec = workOrders.filter(o => ["em_reparacao", "pausada"].includes(o.status)).length;
    const aguardandoPeca = workOrders.filter(o => o.status === "aguardando_peca").length;
    const concluidas = workOrders.filter(o => o.status === "concluida").length;
    const transferidas = tasks.filter(t => t.transfer_count > 0).length;
    const totalCost = workOrders.reduce((a, o) => a + (o.total_cost || 0), 0);
    const completed = workOrders.filter(o => o.status === "concluida" && o.intervention_time_minutes > 0);
    const mttr = completed.length > 0 ? completed.reduce((a, o) => a + o.intervention_time_minutes, 0) / completed.length : 0;
    const availability = cabins.length > 0 ? (operacional / cabins.length) * 100 : 0;
    return { operacional, emManutencao, inoperacional, parcial, omAbertas, emExec, aguardandoPeca, concluidas, transferidas, totalCost, mttr, availability };
  }, [cabins, workOrders, tasks]);

  const componentFailures = useMemo(() => {
    const map = {};
    components.forEach(c => {
      const key = c.name || c.type || "—";
      if (!map[key]) map[key] = { label: key, failures: 0, total: 0 };
      map[key].failures += c.failure_count || 0;
      map[key].total += 1;
    });
    return Object.values(map).sort((a, b) => b.failures - a.failures).slice(0, 6);
  }, [components]);

  const statusDist = useMemo(() => [
    { label: "Operacional", value: kpis.operacional },
    { label: "Em Manutenção", value: kpis.emManutencao },
    { label: "Parcial", value: kpis.parcial },
    { label: "Inoperacional", value: kpis.inoperacional },
  ], [kpis]);

  const cards = [
    { label: "Total Cabines", value: cabins.length, icon: Home, color: "text-blue-600", bg: "bg-blue-50", tab: "cabines" },
    { label: "Operacionais", value: kpis.operacional, icon: CheckCircle2, color: "text-emerald-600", bg: "bg-emerald-50", tab: "cabines" },
    { label: "Em Manutenção", value: kpis.emManutencao, icon: Wrench, color: "text-orange-600", bg: "bg-orange-50", tab: "cabines" },
    { label: "Inoperacionais", value: kpis.inoperacional, icon: AlertTriangle, color: "text-red-600", bg: "bg-red-50", tab: "cabines" },
    { label: "OM Abertas", value: kpis.omAbertas, icon: ClipboardList, color: "text-purple-600", bg: "bg-purple-50", tab: "ordens" },
    { label: "Em Execução", value: kpis.emExec, icon: Wrench, color: "text-cyan-600", bg: "bg-cyan-50", tab: "ordens" },
    { label: "Aguardando Peça", value: kpis.aguardandoPeca, icon: Clock, color: "text-amber-600", bg: "bg-amber-50", tab: "ordens" },
    { label: "Concluídas", value: kpis.concluidas, icon: CheckCircle2, color: "text-green-600", bg: "bg-green-50", tab: "ordens" },
    { label: "Tarefas Transferidas", value: kpis.transferidas, icon: ArrowLeftRight, color: "text-indigo-600", bg: "bg-indigo-50", tab: "ordens" },
    { label: "Custo Total", value: `${kpis.totalCost.toLocaleString("pt-MZ")} MZN`, icon: DollarSign, color: "text-emerald-600", bg: "bg-emerald-50" },
    { label: "MTTR (min)", value: kpis.mttr.toFixed(0), icon: Clock, color: "text-slate-600", bg: "bg-slate-100" },
    { label: "Disponibilidade", value: `${kpis.availability.toFixed(0)}%`, icon: TrendingUp, color: "text-blue-600", bg: "bg-blue-50" },
  ];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
        {cards.map(({ label, value, icon: Icon, color, bg, tab }) => (
          <button key={label} onClick={() => tab && setActiveTab?.(tab)}
            className={cn("rounded-xl border border-slate-100 p-3 flex items-center gap-2.5 text-left hover:shadow-md transition-shadow", bg)}>
            <Icon className={cn("w-5 h-5 flex-shrink-0", color)} />
            <div className="min-w-0">
              <p className="text-slate-800 font-bold text-sm leading-tight truncate">{value}</p>
              <p className="text-slate-500 text-[11px] mt-0.5">{label}</p>
            </div>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-xl border border-slate-100 p-4">
          <h3 className="text-sm font-bold text-slate-700 mb-3">Estado das Cabines</h3>
          <ResponsiveContainer width="100%" height={200}>
            <PieChart>
              <Pie data={statusDist} dataKey="value" nameKey="label" cx="50%" cy="50%" outerRadius={70} label={({ value }) => value} labelLine={false} fontSize={11}>
                {statusDist.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
              </Pie>
              <Tooltip contentStyle={{ fontSize: 12 }} />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className="rounded-xl border border-slate-100 p-4">
          <h3 className="text-sm font-bold text-slate-700 mb-3">Componentes com Mais Falhas</h3>
          {componentFailures.every(c => c.failures === 0) ? (
            <p className="text-slate-400 text-sm text-center py-8">Sem falhas registadas 🎉</p>
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={componentFailures} layout="vertical">
                <XAxis type="number" tick={{ fontSize: 10 }} />
                <YAxis type="category" dataKey="label" tick={{ fontSize: 10 }} width={100} />
                <Tooltip contentStyle={{ fontSize: 12 }} />
                <Bar dataKey="failures" fill="#ef4444" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </div>
  );
}