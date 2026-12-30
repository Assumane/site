import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  Package, CheckCircle, Clock, AlertTriangle, ShieldAlert, XCircle, Copy,
  ScanLine, Users, TrendingUp, TrendingDown, Minus, AlertCircle, Activity,
} from "lucide-react";
import {
  PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend,
  BarChart, Bar, XAxis, YAxis, CartesianGrid, LineChart, Line,
} from "recharts";
import ReconciliationFilters from "./ReconciliationFilters";
import ReconciliationCharts from "./ReconciliationCharts";
import SealListDialog from "./SealListDialog";
import ReconciliationExportBar from "./ReconciliationExportBar";
import { computeReconciliationStats } from "@/lib/sealReconciliationStats";
import { INVENTORY_STATUS } from "@/lib/sealInventory";

const DEFAULT_FILTERS = {
  dateFrom: "", dateTo: "", corridor: "all", terminal: "all", sealType: "all",
  status: "all", ageBucket: "all", sealId: "", qrCode: "", validator: "",
};

export default function ReconciliationExecutivePanel() {
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [dialogFilter, setDialogFilter] = useState(null);

  const { data: equipment = [], isLoading } = useQuery({
    queryKey: ["equipment"],
    queryFn: () => base44.entities.Equipment.list("-created_date", 5000),
  });
  const { data: validations = [] } = useQuery({
    queryKey: ["sealValidations"],
    queryFn: () => base44.entities.SealValidation.list("-validation_date", 5000),
  });
  const { data: divergences = [] } = useQuery({
    queryKey: ["sealDivergences"],
    queryFn: () => base44.entities.SealDivergence.list("-created_date", 2000),
  });

  const stats = useMemo(
    () => computeReconciliationStats(equipment, validations, divergences, filters),
    [equipment, validations, divergences, filters]
  );

  const terminals = useMemo(() => {
    const set = new Set(
      equipment.map(e => e.current_location || e.location || "").filter(Boolean)
    );
    return [...set].sort();
  }, [equipment]);

  const onChange = (partial) => setFilters(f => ({ ...f, ...partial }));
  const onReset = () => setFilters(DEFAULT_FILTERS);

  if (isLoading) {
    return <div className="flex justify-center py-20"><div className="w-8 h-8 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin" /></div>;
  }

  const kpis = [
    { label: "Total de Selos", value: stats.totalSelos, icon: Package, color: "blue", filterKey: "total", desc: "Universo activo de reconciliação" },
    { label: "Selos Confirmados", value: stats.confirmados, pct: stats.pctConfirmados, icon: CheckCircle, color: "emerald", filterKey: "confirmados", desc: "Validação registada" },
    { label: "Selos Pendentes", value: stats.pendentes, pct: stats.pctPendentes, icon: Clock, color: "amber", filterKey: "pendentes", desc: "Aguardam confirmação" },
    { label: "Não Confirm. há 60 dias", value: stats.alerta60, icon: AlertTriangle, color: "yellow", filterKey: "alerta60", desc: "Acumulado ≥ 60 dias (sobrepõe-se)" },
    { label: "Não Confirm. há 75 dias", value: stats.alerta75, icon: AlertTriangle, color: "orange", filterKey: "alerta75", desc: "Acumulado ≥ 75 dias (sobrepõe-se)" },
    { label: "Não Confirm. há 90+ dias", value: stats.alerta90, icon: ShieldAlert, color: "red", filterKey: "alerta90", desc: "Investigação prioritária" },
    { label: "QR Não Cadastrados", value: stats.qrNaoCadastrados, icon: XCircle, color: "rose", filterKey: "qrNaoCadastrados", desc: "Leituras sem correspondência" },
    { label: "Selos Duplicados", value: stats.duplicadosRegistos, sub: stats.duplicadosOcorrencias, icon: Copy, color: "cyan", filterKey: "duplicados", desc: "Registos afectados (ocorrências)" },
    { label: "Validações Diárias", value: stats.validacoesDiarias, icon: ScanLine, color: "purple", filterKey: "validacoesDiarias", desc: `No dia ${stats.selectedDay}` },
    { label: "Validações Gerais", value: stats.validacoesGerais, icon: Users, color: "indigo", filterKey: "validacoesGerais", desc: "Total no período seleccionado" },
  ];

  return (
    <div className="space-y-4">
      <ReconciliationFilters filters={filters} onChange={onChange} onReset={onReset} terminals={terminals} />

      <ReconciliationExportBar stats={stats} filters={filters} validations={validations} />

      {/* Aviso de integridade */}
      {!stats.integridadeOk && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 flex items-start gap-2">
          <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
          <div className="text-sm text-red-700">
            <strong>Indicação de divergência de integridade:</strong> a soma de confirmados e pendentes
            ({stats.confirmados + stats.pendentes}) não corresponde ao total de selos ({stats.totalSelos}).
            Diferença: {stats.divergenciaIntegridade}. Recomenda-se investigação dos registos responsáveis.
          </div>
        </div>
      )}

      {/* KPIs executivos */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        {kpis.map((kpi, i) => (
          <KpiTrendCard key={i} {...kpi} trend={i === 2 ? stats.trend : null} onClick={() => setDialogFilter(kpi.filterKey)} />
        ))}
      </div>

      {/* Taxas de reconciliação e validação */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <RateCard title="Taxa de Reconciliação" value={stats.taxaReconciliacao} subtitle={`${stats.confirmados} / ${stats.totalSelos} selos`} />
        <RateCard title="Taxa de Validação" value={stats.taxaValidacao} subtitle={`${stats.uniqueValidated} selos únicos`} />
        <RateCard title="Pendências Críticas (90+ dias)" value={stats.alerta90} subtitle={`${stats.pendentes} pendentes no total`} raw />
      </div>

      {stats.totalSelos === 0 ? (
        <Card className="p-8 bg-white/95 text-center">
          <AlertCircle className="w-10 h-10 text-slate-300 mx-auto mb-2" />
          <p className="text-slate-500 font-medium">Não existem selos no âmbito seleccionado.</p>
          <p className="text-slate-400 text-sm mt-1">Ajuste os filtros para produzir a análise.</p>
        </Card>
      ) : (
        <ReconciliationCharts stats={stats} onSegmentClick={setDialogFilter} />
      )}

      <SealListDialog
        open={!!dialogFilter}
        onOpenChange={(v) => !v && setDialogFilter(null)}
        filterKey={dialogFilter}
      />
    </div>
  );
}

function KpiTrendCard({ label, value, pct, sub, icon: Icon, color, desc, trend, onClick }) {
  const colors = {
    blue: "bg-blue-50 border-blue-100 text-blue-700 hover:bg-blue-100",
    emerald: "bg-emerald-50 border-emerald-100 text-emerald-700 hover:bg-emerald-100",
    amber: "bg-amber-50 border-amber-100 text-amber-700 hover:bg-amber-100",
    yellow: "bg-yellow-50 border-yellow-100 text-yellow-700 hover:bg-yellow-100",
    orange: "bg-orange-50 border-orange-100 text-orange-700 hover:bg-orange-100",
    red: "bg-red-50 border-red-100 text-red-700 hover:bg-red-100",
    rose: "bg-rose-50 border-rose-100 text-rose-700 hover:bg-rose-100",
    cyan: "bg-cyan-50 border-cyan-100 text-cyan-700 hover:bg-cyan-100",
    purple: "bg-purple-50 border-purple-100 text-purple-700 hover:bg-purple-100",
    indigo: "bg-indigo-50 border-indigo-100 text-indigo-700 hover:bg-indigo-100",
  };
  return (
    <button onClick={onClick} className={cn("rounded-xl p-3 border text-left transition-colors flex flex-col gap-1", colors[color])}>
      <div className="flex items-center gap-2">
        <Icon className="w-4 h-4 flex-shrink-0" />
        <p className="text-xs font-medium opacity-80 truncate">{label}</p>
      </div>
      <div className="flex items-baseline gap-1.5">
        <p className="text-2xl font-bold">{value}</p>
        {pct !== undefined && <p className="text-xs font-semibold opacity-70">({pct}%)</p>}
        {sub !== undefined && <p className="text-xs opacity-60">({sub} oc.)</p>}
      </div>
      {trend && trend.diff !== 0 && (
        <div className="flex items-center gap-1 text-[11px] opacity-80">
          {trend.direction === "up" ? <TrendingUp className="w-3 h-3" /> : trend.direction === "down" ? <TrendingDown className="w-3 h-3" /> : <Minus className="w-3 h-3" />}
          <span>{trend.diff > 0 ? "+" : ""}{trend.diff} vs período anterior</span>
        </div>
      )}
      <p className="text-[10px] opacity-60 leading-tight">{desc}</p>
    </button>
  );
}

function RateCard({ title, value, subtitle, raw }) {
  const pct = value;
  const color = raw
    ? (value > 0 ? "text-red-600" : "text-emerald-600")
    : (pct >= 90 ? "text-emerald-600" : pct >= 70 ? "text-amber-600" : "text-red-600");
  return (
    <Card className="p-5 bg-white/95">
      <p className="text-xs text-slate-500 mb-1">{title}</p>
      <p className={cn("text-4xl font-bold", color)}>{raw ? value : `${pct}%`}</p>
      <p className="text-xs text-slate-400 mt-1">{subtitle}</p>
      {!raw && (
        <div className="mt-2 h-2 bg-slate-100 rounded-full overflow-hidden">
          <div className={cn("h-full rounded-full", pct >= 90 ? "bg-emerald-500" : pct >= 70 ? "bg-amber-500" : "bg-red-500")} style={{ width: `${Math.min(100, pct)}%` }} />
        </div>
      )}
    </Card>
  );
}