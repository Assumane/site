import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  Package, CheckCircle, Clock, AlertTriangle, ScanLine,
  Users, XCircle, Copy, BarChart3,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  computeInventoryStats, calculateDaysSinceValidation, getInventoryStatus,
  getAlertLevel, INVENTORY_STATUS, INVENTORY_STATUS_META, ALERT_LEVEL_META,
  formatValidationDate,
} from "@/lib/sealInventory";
import SealListDialog from "@/components/seals/SealListDialog";
import {
  PieChart, Pie, Cell, ResponsiveContainer, Tooltip,
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Legend,
  LineChart, Line,
} from "recharts";

const CHART_COLORS = ["#10b981", "#f59e0b", "#ef4444", "#3b82f6", "#8b5cf6", "#ec4899"];

export default function InventoryDashboard() {
  const [dialogFilter, setDialogFilter] = useState(null);

  const { data: equipment = [] } = useQuery({
    queryKey: ["equipment"],
    queryFn: () => base44.entities.Equipment.list(),
  });
  const { data: validations = [] } = useQuery({
    queryKey: ["sealValidations"],
    queryFn: () => base44.entities.SealValidation.list("-validation_date", 500),
  });
  const { data: sessions = [] } = useQuery({
    queryKey: ["sealInventorySessions"],
    queryFn: () => base44.entities.SealInventorySession.list("-created_date", 50),
  });

  const stats = useMemo(() => computeInventoryStats(equipment, validations, sessions), [equipment, validations, sessions]);

  // Selos pendentes e próximos de 90 dias (top 10)
  const pendingAndAlertSeals = useMemo(() => {
    return equipment
      .map(e => ({
        ...e,
        _invStatus: getInventoryStatus(e),
        _alertLevel: getAlertLevel(e),
        _daysSince: calculateDaysSinceValidation(e),
        _lastValidation: e.last_inventory_validation || e.last_physical_confirmation_date,
      }))
      .filter(s => s._invStatus === INVENTORY_STATUS.PENDENTE || s._alertLevel === "75" || s._alertLevel === "60" || s._alertLevel === "90")
      .sort((a, b) => b._daysSince - a._daysSince)
      .slice(0, 10);
  }, [equipment]);

  // Validações recentes
  const recentValidations = useMemo(() => {
    return (validations || [])
      .filter(v => v.result === "VALIDADO" || v.result === "FANTASMA_RECONFIRMADO")
      .slice(0, 8);
  }, [validations]);

  // Dados para gráficos
  const statusPieData = useMemo(() => [
    { name: "Confirmados", value: stats.confirmados, color: "#10b981" },
    { name: "Pendentes", value: stats.pendentes, color: "#f59e0b" },
  ], [stats]);

  const validationsByDay = useMemo(() => {
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split("T")[0];
      const dayValidations = (validations || []).filter(v =>
        v.validation_date && v.validation_date.split("T")[0] === dateStr &&
        (v.result === "VALIDADO" || v.result === "FANTASMA_RECONFIRMADO")
      );
      days.push({
        name: d.toLocaleDateString("pt-PT", { day: "2-digit", month: "2-digit" }),
        validacoes: dayValidations.length,
      });
    }
    return days;
  }, [validations]);

  const validationsByCorridor = useMemo(() => {
    const corridors = ["Norte", "Centro", "Sul"];
    return corridors.map(c => ({
      name: c,
      validacoes: (validations || []).filter(v => v.corridor === c && (v.result === "VALIDADO" || v.result === "FANTASMA_RECONFIRMADO")).length,
      total: equipment.filter(e => e.corridor === c && !["perdido", "furtado", "inutilizado", "destruido", "saida", "danificados-totalidade"].includes(e.status)).length,
    }));
  }, [validations, equipment]);

  const validationsByType = useMemo(() => {
    const types = ["Granel", "Contentor", "Combustivel", "Master", "Slave"];
    return types.map(t => ({
      name: t,
      validacoes: (validations || []).filter(v => v.seal_type === t && (v.result === "VALIDADO" || v.result === "FANTASMA_RECONFIRMADO")).length,
      total: equipment.filter(e => e.seal_type === t && !["perdido", "furtado", "inutilizado", "destruido", "saida", "danificados-totalidade"].includes(e.status)).length,
    })).filter(t => t.total > 0);
  }, [validations, equipment]);

  const alertDistribution = useMemo(() => [
    { name: "Sem alerta (<60d)", value: stats.totalSelos - stats.alerta60 - stats.alerta75 - stats.alerta90, color: "#10b981" },
    { name: "Alerta 60d", value: stats.alerta60, color: "#eab308" },
    { name: "Alerta 75d", value: stats.alerta75, color: "#f97316" },
    { name: "Alerta 90+d", value: stats.alerta90, color: "#ef4444" },
  ].filter(d => d.value > 0), [stats]);

  const openDialog = (filterKey) => setDialogFilter(filterKey);

  const kpiCards = [
    { label: "Total de Selos", value: stats.totalSelos, icon: Package, color: "blue", filterKey: "total" },
    { label: "Selos Confirmados", value: stats.confirmados, icon: CheckCircle, color: "emerald", filterKey: "confirmados" },
    { label: "Selos Pendentes", value: stats.pendentes, icon: Clock, color: "amber", filterKey: "pendentes" },
    { label: "Validações Diárias", value: stats.validacoesDiarias, icon: ScanLine, color: "purple", filterKey: "validacoesDiarias" },
    { label: "Validações Gerais", value: stats.validacoesGerais, icon: Users, color: "indigo", filterKey: "validacoesGerais" },
    { label: "QR Não Cadastrados", value: stats.qrNaoCadastrados, icon: XCircle, color: "rose", filterKey: "qrNaoCadastrados" },
    { label: "Duplicados", value: stats.duplicados, icon: Copy, color: "cyan", filterKey: "duplicados" },
  ];

  return (
    <div className="space-y-4">
      {/* KPI Cards — clicáveis */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        {kpiCards.map((kpi, i) => (
          <KpiCard key={i} {...kpi} onClick={() => openDialog(kpi.filterKey)} />
        ))}
      </div>

      {/* Gráficos */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Pie: Distribuição de estados */}
        <Card className="p-4 bg-white/95">
          <h3 className="font-semibold text-slate-700 text-sm mb-3 flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-blue-500" />Distribuição de Estados
          </h3>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie data={statusPieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label>
                {statusPieData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
              </Pie>
              <Tooltip />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </Card>

        {/* Bar: Validações por dia (últimos 7 dias) */}
        <Card className="p-4 bg-white/95">
          <h3 className="font-semibold text-slate-700 text-sm mb-3 flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-blue-500" />Validações nos Últimos 7 Dias
          </h3>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={validationsByDay}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="name" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="validacoes" fill="#3b82f6" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        {/* Bar: Selos por corredor */}
        <Card className="p-4 bg-white/95">
          <h3 className="font-semibold text-slate-700 text-sm mb-3 flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-blue-500" />Selos e Validações por Corredor
          </h3>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={validationsByCorridor}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="name" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} allowDecimals={false} />
              <Tooltip />
              <Legend />
              <Bar dataKey="total" name="Total Selos" fill="#94a3b8" radius={[4, 4, 0, 0]} />
              <Bar dataKey="validacoes" name="Validações" fill="#10b981" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        {/* Bar: Selos por tipo */}
        <Card className="p-4 bg-white/95">
          <h3 className="font-semibold text-slate-700 text-sm mb-3 flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-blue-500" />Selos e Validações por Tipo
          </h3>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={validationsByType}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="name" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} allowDecimals={false} />
              <Tooltip />
              <Legend />
              <Bar dataKey="total" name="Total Selos" fill="#94a3b8" radius={[4, 4, 0, 0]} />
              <Bar dataKey="validacoes" name="Validações" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </div>

      {/* Pie: Distribuição de alertas */}
      {alertDistribution.length > 0 && (
        <Card className="p-4 bg-white/95">
          <h3 className="font-semibold text-slate-700 text-sm mb-3 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-500" />Distribuição de Alertas de Validação
          </h3>
          <ResponsiveContainer width="100%" height={200}>
            <PieChart>
              <Pie data={alertDistribution} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={70} label>
                {alertDistribution.map((entry, i) => <Cell key={i} fill={entry.color} />)}
              </Pie>
              <Tooltip />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </Card>
      )}

      {/* Selos pendentes e próximos de 90 dias — itens clicáveis */}
      <Card className="p-4 bg-white/95">
        <div className="flex items-center gap-2 mb-3">
          <Clock className="w-5 h-5 text-amber-500" />
          <h3 className="font-semibold text-slate-700">Selos Pendentes que Aguardam Confirmação</h3>
          <Badge className="ml-auto bg-amber-100 text-amber-700">{pendingAndAlertSeals.length}</Badge>
        </div>
        {pendingAndAlertSeals.length === 0 ? (
          <p className="text-center py-6 text-slate-400 text-sm">Todos os selos estão confirmados. Tudo em ordem!</p>
        ) : (
          <div className="space-y-2 max-h-80 overflow-y-auto">
            {pendingAndAlertSeals.map(s => {
              const statusMeta = INVENTORY_STATUS_META[s._invStatus];
              const alertMeta = ALERT_LEVEL_META[s._alertLevel];
              return (
                <button
                  key={s.id}
                  onClick={() => openDialog(s._alertLevel === "90" ? "fantasma" : s._alertLevel === "75" ? "alerta75" : s._alertLevel === "60" ? "alerta60" : "pendentes")}
                  className="w-full flex items-center gap-3 p-2.5 rounded-lg bg-slate-50 hover:bg-slate-100 transition-colors text-left">
                  <div className={cn("w-2.5 h-2.5 rounded-full flex-shrink-0", statusMeta.dot)} />
                  <div className="flex-1 min-w-0">
                    <span className="font-mono font-bold text-slate-800 text-sm">{s.equipment_number}</span>
                    <span className="ml-2 text-xs text-slate-500">{s.seal_type} · {s.corridor}</span>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-slate-500">{s._daysSince} dias</p>
                    <p className="text-xs text-slate-400">{formatValidationDate(s._lastValidation)}</p>
                  </div>
                  {s._alertLevel !== "none" && (
                    <Badge className={cn("text-xs", alertMeta.bg, alertMeta.text)}>{alertMeta.label}</Badge>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </Card>

      {/* Validações recentes */}
      <Card className="p-4 bg-white/95">
        <div className="flex items-center gap-2 mb-3">
          <BarChart3 className="w-5 h-5 text-blue-500" />
          <h3 className="font-semibold text-slate-700">Validações Recentes</h3>
        </div>
        {recentValidations.length === 0 ? (
          <p className="text-center py-6 text-slate-400 text-sm">Nenhuma validação registada ainda.</p>
        ) : (
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {recentValidations.map((v, i) => (
              <div key={v.id || i} className="flex items-center gap-3 p-2.5 rounded-lg bg-slate-50">
                <CheckCircle className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <span className="font-mono font-bold text-slate-800 text-sm">{v.seal_number}</span>
                  <span className="ml-2 text-xs text-slate-500">{v.user_name}</span>
                </div>
                <div className="text-right text-xs text-slate-400">
                  <p>{formatValidationDate(v.validation_date)}</p>
                  <p>{v.inventory_type === "diario" ? "Diário" : "Geral"} · {v.location || "—"}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Dialog de selos */}
      <SealListDialog
        open={!!dialogFilter}
        onOpenChange={(v) => !v && setDialogFilter(null)}
        filterKey={dialogFilter}
      />
    </div>
  );
}

function KpiCard({ label, value, icon: Icon, color, onClick }) {
  const colors = {
    blue: "bg-blue-50 border-blue-100 text-blue-700 hover:bg-blue-100",
    emerald: "bg-emerald-50 border-emerald-100 text-emerald-700 hover:bg-emerald-100",
    amber: "bg-amber-50 border-amber-100 text-amber-700 hover:bg-amber-100",
    yellow: "bg-yellow-50 border-yellow-100 text-yellow-700 hover:bg-yellow-100",
    orange: "bg-orange-50 border-orange-100 text-orange-700 hover:bg-orange-100",
    red: "bg-red-50 border-red-100 text-red-700 hover:bg-red-100",
    purple: "bg-purple-50 border-purple-100 text-purple-700 hover:bg-purple-100",
    indigo: "bg-indigo-50 border-indigo-100 text-indigo-700 hover:bg-indigo-100",
    rose: "bg-rose-50 border-rose-100 text-rose-700 hover:bg-rose-100",
    cyan: "bg-cyan-50 border-cyan-100 text-cyan-700 hover:bg-cyan-100",
  };
  return (
    <button
      onClick={onClick}
      className={cn("rounded-xl p-3 border text-left transition-colors", colors[color])}>
      <div className="flex items-center gap-2">
        <Icon className="w-4 h-4" />
        <p className="text-xs font-medium opacity-80">{label}</p>
      </div>
      <p className="text-2xl font-bold mt-1">{value}</p>
    </button>
  );
}