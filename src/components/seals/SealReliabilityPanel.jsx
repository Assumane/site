import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Loader2, Activity, Wrench, AlertTriangle, TrendingDown, Gauge,
  CalendarClock, Coins, CheckCircle2, Clock, History, FileDown,
  ShieldCheck, AlertOctagon, CircleDot,
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  CartesianGrid, LineChart, Line,
} from "recharts";
import {
  computeReliability, assessSeal, RECOMMENDATION, totalRepairCost,
} from "@/lib/sealReliability";
import { getStateLabel, getStateColor } from "@/lib/sealReconciliation";
import { cn } from "@/lib/utils";

const TONE_STYLES = {
  green: "bg-emerald-50 border-emerald-200 text-emerald-700",
  amber: "bg-amber-50 border-amber-200 text-amber-700",
  orange: "bg-orange-50 border-orange-200 text-orange-700",
  red: "bg-red-50 border-red-200 text-red-700",
  darkred: "bg-red-900/10 border-red-400 text-red-800",
};

function StatCard({ icon: Icon, label, value, sub, tone }) {
  return (
    <Card className={cn("p-3 border", tone || "border-slate-200 bg-white")}>
      <div className="flex items-center gap-2 mb-1">
        <Icon className="w-4 h-4 text-slate-500" />
        <span className="text-[11px] uppercase tracking-wide text-slate-500 font-semibold">{label}</span>
      </div>
      <p className="text-xl font-bold text-slate-800">{value}</p>
      {sub && <p className="text-[11px] text-slate-400 mt-0.5">{sub}</p>}
    </Card>
  );
}

function formatDate(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleString("pt-PT", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export default function SealReliabilityPanel({ equipment, onClose }) {
  const [tab, setTab] = useState("overview");

  const { data: entries = [], isLoading } = useQuery({
    queryKey: ["seal-maintenance-entries", equipment?.id],
    queryFn: async () => {
      const res = await base44.entities.SealMaintenanceEntry.filter(
        { equipment_id: equipment.id },
        { sort: "-entry_date", limit: 500 }
      );
      return res.items || [];
    },
    enabled: !!equipment?.id,
  });

  const stats = useMemo(() => computeReliability(entries, equipment), [entries, equipment]);
  const assessment = useMemo(() => assessSeal(stats, equipment), [stats, equipment]);

  const monthlyData = stats.monthly.map((m) => ({ month: m.month, Entradas: m.entries, Avarias: m.faults }));
  const damageData = Object.entries(stats.byDamage).map(([type, count]) => ({ type, count }));

  const handleExportExcel = () => {
    const headers = ["Nº", "Entrada", "Saída", "Motivo", "Categoria", "Avaria", "Técnico", "Teste", "Custo (MZN)", "Indisp. (dias)", "Estado", "Reincidente"];
    const rows = stats.entries.map((e) => [
      e.entry_number,
      formatDate(e.entry_date),
      formatDate(e.exit_date),
      e.reason || "",
      e.damage_category || "",
      e.damage_type || "",
      e.technician_name || "",
      e.test_result || "",
      (totalRepairCost(e)).toFixed(2),
      e.downtime_days || 0,
      e.status,
      e.is_recurrent ? "Sim" : "Não",
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((c) => `"${(c || "").toString().replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `historico_${equipment?.equipment_number || "selo"}_${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!equipment) return null;

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="max-w-5xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between pr-8 flex-wrap gap-2">
            <span className="flex items-center gap-2">
              <Activity className="w-5 h-5 text-blue-600" />
              Desempenho & Fiabilidade — {equipment.equipment_number}
            </span>
            <div className="flex gap-2 flex-wrap">
              <Badge className="bg-blue-100 text-blue-700">{equipment.seal_type}</Badge>
              <Badge className="bg-slate-100 text-slate-700">{equipment.supplier}</Badge>
              <Badge className={cn("text-xs", getStateColor(equipment.status))}>{getStateLabel(equipment.status)}</Badge>
            </div>
          </DialogTitle>
        </DialogHeader>

        <Tabs value={tab} onValueChange={setTab} className="flex-1 overflow-hidden flex flex-col">
          <TabsList className="mb-3">
            <TabsTrigger value="overview"><Gauge className="w-4 h-4 mr-1" />Visão Geral</TabsTrigger>
            <TabsTrigger value="timeline"><History className="w-4 h-4 mr-1" />Histórico</TabsTrigger>
            <TabsTrigger value="charts"><TrendingDown className="w-4 h-4 mr-1" />Gráficos</TabsTrigger>
            <TabsTrigger value="assessment"><ShieldCheck className="w-4 h-4 mr-1" />Avaliação</TabsTrigger>
          </TabsList>

          <div className="flex-1 overflow-y-auto pr-1">
            {isLoading ? (
              <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 animate-spin text-blue-400" /></div>
            ) : (
              <>
                {/* OVERVIEW */}
                <TabsContent value="overview" className="space-y-4 mt-0">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <StatCard icon={Wrench} label="Entradas Manutenção" value={stats.totalEntries} sub={`${stats.openCount} em curso`} />
                    <StatCard icon={AlertTriangle} label="Total Avarias" value={stats.totalFaults} sub={`${stats.recurrentFaults} reincidentes`} tone="border-amber-200 bg-amber-50/40" />
                    <StatCard icon={Clock} label="MTBF (dias)" value={stats.mtbf ?? "—"} sub="tempo médio entre falhas" />
                    <StatCard icon={Clock} label="MTTR (dias)" value={stats.mttr ?? "—"} sub="tempo médio reparação" />
                    <StatCard icon={CalendarClock} label="Indisponibilidade" value={`${stats.totalDowntimeDays}d`} sub="dias acumulados" />
                    <StatCard icon={Coins} label="Custo Acumulado" value={`${stats.accumulatedCost.toFixed(0)} MZN`} sub="manutenção" tone="border-emerald-200 bg-emerald-50/40" />
                    <StatCard icon={CheckCircle2} label="Reparações OK" value={stats.successRate !== null ? `${stats.successRate}%` : "—"} sub={`${stats.concludedCount} concluídas`} />
                    <StatCard icon={Activity} label="Última Intervenção" value={stats.lastIntervention ? formatDate(stats.lastIntervention.exit_date).split(",")[0] : "—"} sub={stats.lastIntervention?.exit_state || ""} />
                  </div>

                  {/* Recomendação rápida */}
                  <div className={cn("rounded-xl border p-4 flex items-start gap-3", TONE_STYLES[assessment.recommendation.tone])}>
                    {assessment.recommendation.key === "APTO" ? <CheckCircle2 className="w-5 h-5 mt-0.5" />
                      : assessment.recommendation.key === "RETIRADA" ? <AlertOctagon className="w-5 h-5 mt-0.5" />
                      : <ShieldCheck className="w-5 h-5 mt-0.5" />}
                    <div>
                      <p className="font-bold text-sm">{assessment.recommendation.label}</p>
                      <p className="text-xs mt-0.5 opacity-90">{assessment.recommendation.description}</p>
                      <p className="text-[11px] mt-1 opacity-75">Confiança dos dados: {assessment.confidence} · Score: {assessment.score}/100</p>
                    </div>
                  </div>
                </TabsContent>

                {/* TIMELINE */}
                <TabsContent value="timeline" className="mt-0 space-y-2">
                  {stats.entries.length === 0 ? (
                    <p className="text-center py-12 text-slate-400">Sem histórico de intervenções para este selo.</p>
                  ) : (
                    stats.entries.map((e) => (
                      <div key={e.id} className="relative pl-6 border-l-2 border-slate-200 pb-3">
                        <div className="absolute -left-[7px] top-1 w-3 h-3 rounded-full bg-blue-500 border-2 border-white" />
                        <div className="bg-white rounded-lg border border-slate-200 p-3">
                          <div className="flex items-center justify-between flex-wrap gap-1">
                            <span className="font-semibold text-sm text-slate-800">#{e.entry_number} · {formatDate(e.entry_date)}</span>
                            <div className="flex gap-1.5 flex-wrap">
                              <Badge className={cn("text-xs", e.status === "concluida" ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700")}>{e.status}</Badge>
                              {e.is_recurrent && <Badge className="text-xs bg-red-100 text-red-700">Reincidente</Badge>}
                              {e.damage_type && <Badge className="text-xs bg-slate-100 text-slate-700">{e.damage_type}</Badge>}
                            </div>
                          </div>
                          {e.reason && <p className="text-xs text-slate-600 mt-1">Motivo: {e.reason}</p>}
                          {e.damage_description && <p className="text-xs text-slate-500 mt-0.5">{e.damage_description}</p>}
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-2 text-[11px] text-slate-500">
                            <div><span className="font-semibold">Diagnóstico:</span> {e.technician_name || "—"} {e.diagnosis_date ? `· ${formatDate(e.diagnosis_date).split(",")[0]}` : ""}</div>
                            <div><span className="font-semibold">Reparação:</span> {e.repair_technician_name || "—"} {e.repair_date ? `· ${formatDate(e.repair_date).split(",")[0]}` : ""}</div>
                            <div><span className="font-semibold">Teste:</span> {e.test_result || "—"} {e.test_technician_name ? `· ${e.test_technician_name}` : ""}</div>
                            <div><span className="font-semibold">Custo:</span> {totalRepairCost(e).toFixed(0)} MZN</div>
                            <div><span className="font-semibold">Saída:</span> {e.exit_state || "—"} {e.exit_date ? `· ${formatDate(e.exit_date).split(",")[0]}` : ""}</div>
                            <div><span className="font-semibold">Indisponibilidade:</span> {e.downtime_days || 0} dias</div>
                            {e.repair_notes && <div className="col-span-2"><span className="font-semibold">Notas:</span> {e.repair_notes}</div>}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </TabsContent>

                {/* CHARTS */}
                <TabsContent value="charts" className="mt-0 space-y-4">
                  <div className="bg-white rounded-xl border border-slate-200 p-4">
                    <h4 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2"><CircleDot className="w-4 h-4 text-blue-500" />Entradas na Manutenção por Mês</h4>
                    {monthlyData.length === 0 ? <p className="text-xs text-slate-400 text-center py-6">Sem dados.</p> : (
                      <ResponsiveContainer width="100%" height={220}>
                        <BarChart data={monthlyData}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                          <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                          <Tooltip />
                          <Bar dataKey="Entradas" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                          <Bar dataKey="Avarias" fill="#ef4444" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    )}
                  </div>
                  <div className="bg-white rounded-xl border border-slate-200 p-4">
                    <h4 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2"><AlertTriangle className="w-4 h-4 text-amber-500" />Avarias por Categoria</h4>
                    {damageData.length === 0 ? <p className="text-xs text-slate-400 text-center py-6">Sem avarias registadas.</p> : (
                      <ResponsiveContainer width="100%" height={200}>
                        <BarChart data={damageData} layout="vertical">
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                          <YAxis dataKey="type" type="category" tick={{ fontSize: 11 }} width={140} />
                          <Tooltip />
                          <Bar dataKey="count" fill="#f59e0b" radius={[0, 4, 4, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    )}
                  </div>
                </TabsContent>

                {/* ASSESSMENT */}
                <TabsContent value="assessment" className="mt-0 space-y-4">
                  <div className={cn("rounded-xl border p-5", TONE_STYLES[assessment.recommendation.tone])}>
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <h3 className="font-bold text-base flex items-center gap-2">
                        {assessment.recommendation.key === "APTO" ? <CheckCircle2 className="w-5 h-5" />
                          : assessment.recommendation.key === "RETIRADA" ? <AlertOctagon className="w-5 h-5" />
                          : <ShieldCheck className="w-5 h-5" />}
                        {assessment.recommendation.label}
                      </h3>
                      <Badge className="bg-white/60 text-slate-700">Score: {assessment.score}/100</Badge>
                    </div>
                    <p className="text-sm mt-1 opacity-90">{assessment.recommendation.description}</p>
                    <p className="text-xs mt-2 opacity-75">Nível de confiança dos dados: <strong>{assessment.confidence}</strong></p>
                  </div>

                  <div className="bg-white rounded-xl border border-slate-200 p-4">
                    <h4 className="text-sm font-semibold text-slate-700 mb-2">Justificação técnica</h4>
                    <ul className="space-y-1.5">
                      {assessment.reasons.map((r, i) => (
                        <li key={i} className="text-xs text-slate-600 flex items-start gap-2">
                          <span className="w-1.5 h-1.5 rounded-full bg-slate-400 mt-1.5 flex-shrink-0" />
                          {r}
                        </li>
                      ))}
                    </ul>
                  </div>

                  {assessment.needsApproval && (
                    <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-xs text-amber-800">
                      <p className="font-semibold flex items-center gap-2"><AlertOctagon className="w-4 h-4" />Aprovação obrigatória</p>
                      <p className="mt-1">A decisão definitiva de retirada depende de aprovação do Gestor ou Administrador. O selo não é retirado automaticamente.</p>
                    </div>
                  )}
                </TabsContent>
              </>
            )}
          </div>
        </Tabs>

        <div className="flex justify-between items-center pt-3 border-t border-slate-200">
          <Button variant="outline" size="sm" onClick={handleExportExcel} disabled={stats.entries.length === 0}>
            <FileDown className="w-4 h-4 mr-1.5" />Exportar Histórico (CSV)
          </Button>
          <Button variant="ghost" size="sm" onClick={onClose}>Fechar</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}