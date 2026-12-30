import { useMemo } from "react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import {
  PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend,
  BarChart, Bar, XAxis, YAxis, CartesianGrid, LineChart, Line,
} from "recharts";
import { BarChart3, AlertTriangle, MapPin, Activity, ShieldCheck } from "lucide-react";

/**
 * Secção de análise visual da Reconciliação de Selos.
 * Todos os gráficos usam apenas categorias existentes nos registos reais.
 */
export default function ReconciliationCharts({ stats, onSegmentClick }) {
  const reconciliationPie = useMemo(() => [
    { name: "Confirmados", value: stats.confirmados, color: "#10b981", filterKey: "confirmados" },
    { name: "Pendentes", value: stats.pendentes, color: "#f59e0b", filterKey: "pendentes" },
  ].filter(d => d.value > 0), [stats]);

  const ageData = useMemo(() => stats.ageDistribution.map(b => ({
    name: b.label, value: b.count, color: b.color, filterKey: b.key === "lt60" ? null : b.key === "90plus" ? "alerta90" : b.key === "75_89" ? "alerta75" : "alerta60",
  })), [stats]);

  const corridorData = useMemo(() => stats.byCorridor.map(c => ({
    name: c.name, total: c.total, confirmados: c.confirmados, pendentes: c.pendentes,
    taxa: c.total ? Math.round((c.confirmados / c.total) * 100) : 0,
  })), [stats]);

  const terminalData = useMemo(() => stats.byTerminal.map(t => ({
    name: t.name, total: t.total, confirmados: t.confirmados, pendentes: t.pendentes,
    taxa: t.total ? Math.round((t.confirmados / t.total) * 100) : 0,
  })), [stats]);

  const typeData = useMemo(() => stats.byType, [stats]);

  const statusData = useMemo(() => stats.byStatus, [stats]);

  const evolutionData = useMemo(() => stats.validationsByDay, [stats]);

  const integrityData = useMemo(() => {
    const items = [];
    if (stats.qrNaoCadastrados > 0) items.push({ name: "QR não cadastrados", value: stats.qrNaoCadastrados, color: "#f43f5e" });
    if (stats.duplicadosOcorrencias > 0) items.push({ name: "Duplicados (ocorrências)", value: stats.duplicadosOcorrencias, color: "#06b6d4" });
    if (stats.semValidacao > 0) items.push({ name: "Registos sem validação", value: stats.semValidacao, color: "#f59e0b" });
    if (stats.divergencesTotal > 0) items.push({ name: "Divergências", value: stats.divergencesTotal, color: "#a855f7" });
    if (!stats.integridadeOk) items.push({ name: "Divergência de integridade", value: Math.abs(stats.divergenciaIntegridade), color: "#ef4444" });
    return items;
  }, [stats]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* A. Gráfico de reconciliação */}
      <Card className="p-4 bg-white/95">
        <ChartHeader icon={BarChart3} title="A. Reconciliação" subtitle="Confirmados vs Pendentes (% de reconciliação)" />
        <div className="flex items-center gap-4">
          <ResponsiveContainer width="55%" height={220}>
            <PieChart>
              <Pie data={reconciliationPie} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label>
                {reconciliationPie.map((e, i) => <Cell key={i} fill={e.color} />)}
              </Pie>
              <Tooltip />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
          <div className="flex-1 space-y-2">
            <LegendRow color="#10b981" label="Confirmados" value={stats.confirmados} pct={stats.pctConfirmados} />
            <LegendRow color="#f59e0b" label="Pendentes" value={stats.pendentes} pct={stats.pctPendentes} />
            <div className="pt-2 border-t border-slate-100">
              <p className="text-xs text-slate-500">Taxa de reconciliação</p>
              <p className="text-2xl font-bold text-blue-700">{stats.taxaReconciliacao}%</p>
            </div>
          </div>
        </div>
      </Card>

      {/* B. Gráfico de antiguidade das pendências */}
      <Card className="p-4 bg-white/95">
        <ChartHeader icon={AlertTriangle} title="B. Antiguidade das Pendências" subtitle="Categorias mutuamente exclusivas" />
        {stats.pendentes === 0 ? (
          <EmptyChart text="Sem pendências para classificar." />
        ) : (
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={ageData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="name" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 12 }} allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="value" name="Pendentes" radius={[4, 4, 0, 0]}>
                {ageData.map((e, i) => <Cell key={i} fill={e.color} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </Card>

      {/* C. Evolução das validações */}
      <Card className="p-4 bg-white/95">
        <ChartHeader icon={Activity} title="C. Evolução das Validações" subtitle="Validações por dia no período" />
        {evolutionData.length === 0 || evolutionData.every(d => d.validacoes === 0) ? (
          <EmptyChart text="Sem validações registadas no período." />
        ) : (
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={evolutionData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="name" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 12 }} allowDecimals={false} />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="validacoes" name="Validações" stroke="#3b82f6" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="unicos" name="Selos únicos" stroke="#10b981" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        )}
      </Card>

      {/* D. Distribuição por corredor (taxa de reconciliação) */}
      <Card className="p-4 bg-white/95">
        <ChartHeader icon={MapPin} title="D. Taxa de Reconciliação por Corredor" subtitle="Confirmados vs pendentes por corredor" />
        {corridorData.length === 0 ? (
          <EmptyChart text="Sem corredores com selos." />
        ) : (
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={corridorData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="name" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} allowDecimals={false} />
              <Tooltip />
              <Legend />
              <Bar dataKey="confirmados" name="Confirmados" fill="#10b981" radius={[4, 4, 0, 0]} />
              <Bar dataKey="pendentes" name="Pendentes" fill="#f59e0b" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </Card>

      {/* D2. Distribuição por tipo de selo */}
      <Card className="p-4 bg-white/95">
        <ChartHeader icon={BarChart3} title="D. Distribuição por Tipo de Selo" subtitle="Apenas tipos existentes nos registos" />
        {typeData.length === 0 ? (
          <EmptyChart text="Sem tipos com selos." />
        ) : (
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={typeData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="name" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} allowDecimals={false} />
              <Tooltip />
              <Legend />
              <Bar dataKey="total" name="Total" fill="#94a3b8" radius={[4, 4, 0, 0]} />
              <Bar dataKey="confirmados" name="Confirmados" fill="#10b981" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </Card>

      {/* D3. Estado operacional */}
      <Card className="p-4 bg-white/95">
        <ChartHeader icon={Activity} title="D. Estado Operacional dos Selos" subtitle="Distribuição por estado" />
        {statusData.length === 0 ? (
          <EmptyChart text="Sem estados com selos." />
        ) : (
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={statusData} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis type="number" tick={{ fontSize: 12 }} allowDecimals={false} />
              <YAxis type="category" dataKey="name" tick={{ fontSize: 10 }} width={120} />
              <Tooltip />
              <Bar dataKey="count" name="Selos" fill="#3b82f6" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </Card>

      {/* E. Análise de integridade */}
      <Card className="p-4 bg-white/95">
        <ChartHeader icon={ShieldCheck} title="E. Análise de Integridade" subtitle="QR não cadastrados, duplicados, divergências" />
        {integrityData.length === 0 ? (
          <EmptyChart text="Nenhuma ocorrência de integridade detectada." />
        ) : (
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={integrityData} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis type="number" tick={{ fontSize: 12 }} allowDecimals={false} />
              <YAxis type="category" dataKey="name" tick={{ fontSize: 10 }} width={130} />
              <Tooltip />
              <Bar dataKey="value" name="Ocorrências" radius={[0, 4, 4, 0]}>
                {integrityData.map((e, i) => <Cell key={i} fill={e.color} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </Card>

      {/* F. Desempenho por terminal (taxa de confirmação) */}
      <Card className="p-4 bg-white/95 lg:col-span-2">
        <ChartHeader icon={MapPin} title="F. Desempenho por Terminal / Localização" subtitle="Taxa de confirmação por terminal" />
        {terminalData.length === 0 ? (
          <EmptyChart text="Sem terminais com selos." />
        ) : (
          <ResponsiveContainer width="100%" height={Math.max(220, terminalData.length * 36)}>
            <BarChart data={terminalData} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis type="number" tick={{ fontSize: 12 }} allowDecimals={false} unit="%" />
              <YAxis type="category" dataKey="name" tick={{ fontSize: 10 }} width={140} />
              <Tooltip />
              <Bar dataKey="taxa" name="Taxa de confirmação (%)" radius={[0, 4, 4, 0]}>
                {terminalData.map((e, i) => (
                  <Cell key={i} fill={e.taxa >= 90 ? "#10b981" : e.taxa >= 70 ? "#f59e0b" : "#ef4444"} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </Card>
    </div>
  );
}

function ChartHeader({ icon: Icon, title, subtitle }) {
  return (
    <div className="mb-3">
      <h3 className="font-semibold text-slate-700 text-sm flex items-center gap-2">
        <Icon className="w-4 h-4 text-blue-500" />{title}
      </h3>
      {subtitle && <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>}
    </div>
  );
}

function EmptyChart({ text }) {
  return (
    <div className="flex items-center justify-center h-[200px] text-sm text-slate-400">
      {text}
    </div>
  );
}

function LegendRow({ color, label, value, pct }) {
  return (
    <div className="flex items-center gap-2 text-sm">
      <span className="w-3 h-3 rounded-full" style={{ backgroundColor: color }} />
      <span className="text-slate-600 flex-1">{label}</span>
      <span className="font-semibold text-slate-800">{value} ({pct}%)</span>
    </div>
  );
}