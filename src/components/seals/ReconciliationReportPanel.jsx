import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  FileText, FileSpreadsheet, Presentation, Loader2, AlertCircle,
  CheckCircle, ClipboardList, AlertTriangle,
} from "lucide-react";
import { toast } from "sonner";
import ReconciliationFilters from "./ReconciliationFilters";
import {
  computeReconciliationStats, buildExecutiveSummary, buildActionPlan, buildExecutiveConclusion,
} from "@/lib/sealReconciliationStats";
import {
  exportReconciliationPpt, exportReconciliationPdf, exportReconciliationExcel,
} from "@/lib/reconciliationReport";

const DEFAULT_FILTERS = {
  dateFrom: "", dateTo: "", corridor: "all", terminal: "all", sealType: "all",
  status: "all", ageBucket: "all", sealId: "", qrCode: "", validator: "",
};

export default function ReconciliationReportPanel() {
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [exporting, setExporting] = useState(null);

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
    const set = new Set(equipment.map(e => e.current_location || e.location || "").filter(Boolean));
    return [...set].sort();
  }, [equipment]);

  const summary = useMemo(() => buildExecutiveSummary(stats, filters), [stats, filters]);
  const plan = useMemo(() => buildActionPlan(stats), [stats]);
  const conclusion = useMemo(() => buildExecutiveConclusion(stats), [stats]);

  const onChange = (partial) => setFilters(f => ({ ...f, ...partial }));
  const onReset = () => setFilters(DEFAULT_FILTERS);

  const logAudit = async (format) => {
    try {
      const me = await base44.auth.me().catch(() => null);
      await base44.entities.AuditLog.create({
        user_id: me?.id || "",
        user_name: me?.full_name || "Sistema",
        user_email: me?.email || "",
        user_role: me?.role || "",
        action: "export",
        entity_type: "SealReconciliation",
        record_id: "",
        record_name: `Relatório de Reconciliação (${format.toUpperCase()})`,
        timestamp: new Date().toISOString(),
        details: `Geração de relatório executivo de reconciliação — formato ${format.toUpperCase()}. ` +
          `Âmbito: ${filters.corridor && filters.corridor !== "all" ? filters.corridor : "Geral"}. ` +
          `Período: ${filters.dateFrom || "—"} a ${filters.dateTo || "—"}. ` +
          `Total selos: ${stats.totalSelos}.`,
      });
    } catch { /* silencioso */ }
  };

  const handleExport = async (format) => {
    if (stats.totalSelos === 0) {
      toast.error("Não existem selos no âmbito seleccionado para gerar o relatório.");
      return;
    }
    setExporting(format);
    try {
      const ctx = { stats, filters, validations, userName: (await base44.auth.me().catch(() => null))?.full_name || "SIGMA" };
      if (format === "pdf") exportReconciliationPdf(ctx);
      else if (format === "excel") exportReconciliationExcel(ctx);
      else if (format === "ppt") await exportReconciliationPpt(ctx);
      await logAudit(format);
      toast.success(`Relatório ${format.toUpperCase()} gerado com sucesso!`);
    } catch (err) {
      console.error(err);
      toast.error(`Erro ao gerar relatório ${format.toUpperCase()}.`);
    } finally {
      setExporting(null);
    }
  };

  if (isLoading) {
    return <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-blue-400" /></div>;
  }

  return (
    <div className="space-y-4">
      <ReconciliationFilters filters={filters} onChange={onChange} onReset={onReset} terminals={terminals} />

      {/* Pré-visualização do relatório */}
      <Card className="p-5 bg-white/95 space-y-5">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <ClipboardList className="w-5 h-5 text-blue-600" />
            <h2 className="text-lg font-bold text-slate-800">Relatório de Reconciliação Avançada de Selos e Gestão de Activos</h2>
          </div>
          <p className="text-xs text-slate-500">
            SIGMA-MECTS, SA · {filters.corridor && filters.corridor !== "all" ? `Corredor ${filters.corridor}` : "Todos os corredores"} ·
            {" "}{filters.dateFrom && filters.dateTo ? `${filters.dateFrom} a ${filters.dateTo}` : `Dados acumulados até ${stats.selectedDay}`} ·
            {" "}Gerado em {new Date().toLocaleString("pt-PT")}
          </p>
        </div>

        {/* 1. Sumário Executivo */}
        <Section title="1. Sumário Executivo">
          <p className="text-sm text-slate-600 leading-relaxed">{summary}</p>
        </Section>

        {/* 2. Indicadores Gerais */}
        <Section title="2. Indicadores Gerais">
          <div className="overflow-x-auto">
            <table className="text-sm">
              <thead><tr><th>Indicador</th><th className="text-right">Quantidade</th><th className="text-right">Percentagem</th><th>Interpretação</th></tr></thead>
              <tbody>
                <IndicatorRow label="Total de Selos" value={stats.totalSelos} pct="100%" desc="Universo activo" />
                <IndicatorRow label="Selos Confirmados" value={stats.confirmados} pct={`${stats.pctConfirmados}%`} desc="Validação registada" />
                <IndicatorRow label="Selos Pendentes" value={stats.pendentes} pct={`${stats.pctPendentes}%`} desc="Aguardam confirmação" />
                <IndicatorRow label="Não Confirm. há 60+ dias" value={stats.alerta60} pct="—" desc="Acumulado ≥ 60 dias" />
                <IndicatorRow label="Não Confirm. há 75+ dias" value={stats.alerta75} pct="—" desc="Acumulado ≥ 75 dias" />
                <IndicatorRow label="Não Confirm. há 90+ dias" value={stats.alerta90} pct="—" desc="Investigação prioritária" />
                <IndicatorRow label="QR Não Cadastrados" value={stats.qrNaoCadastrados} pct="—" desc="Leituras sem correspondência" />
                <IndicatorRow label="Selos Duplicados" value={stats.duplicadosRegistos} pct="—" desc={`${stats.duplicadosOcorrencias} ocorrências`} />
                <IndicatorRow label="Validações Diárias" value={stats.validacoesDiarias} pct="—" desc={`Dia ${stats.selectedDay}`} />
                <IndicatorRow label="Validações Gerais" value={stats.validacoesGerais} pct="—" desc="Total no período" />
                <IndicatorRow label="Selos Únicos Validados" value={stats.uniqueValidated} pct={`${stats.taxaValidacao}%`} desc="Distinto de operações" />
                <IndicatorRow label="Taxa de Reconciliação" value="—" pct={`${stats.taxaReconciliacao}%`} desc="Confirmados / Total" />
              </tbody>
            </table>
          </div>
        </Section>

        {/* 3. Análise da Reconciliação */}
        <Section title="3. Análise da Reconciliação">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            <Mini label="Total" value={stats.totalSelos} color="text-slate-700" />
            <Mini label="Confirmados" value={stats.confirmados} color="text-emerald-600" />
            <Mini label="Pendentes" value={stats.pendentes} color="text-amber-600" />
            <Mini label="Taxa" value={`${stats.taxaReconciliacao}%`} color="text-blue-700" />
          </div>
          {stats.byCorridor.length > 0 && (
            <div className="overflow-x-auto mt-3">
              <table className="text-sm">
                <thead><tr><th>Corredor</th><th className="text-right">Total</th><th className="text-right">Confirmados</th><th className="text-right">Pendentes</th><th className="text-right">Taxa</th></tr></thead>
                <tbody>
                  {stats.byCorridor.map(c => (
                    <tr key={c.name}>
                      <td className="font-medium">{c.name}</td>
                      <td className="text-right">{c.total}</td>
                      <td className="text-right text-emerald-700">{c.confirmados}</td>
                      <td className="text-right text-amber-700">{c.pendentes}</td>
                      <td className="text-right font-bold">{c.total ? Math.round((c.confirmados / c.total) * 100) : 0}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Section>

        {/* 4. Análise das Pendências */}
        <Section title="4. Análise das Pendências">
          {stats.pendentes === 0 ? (
            <p className="text-sm text-slate-400">Sem pendências registadas.</p>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              {stats.ageDistribution.map(b => (
                <div key={b.key} className={cn("rounded-lg p-3 border", b.color === "#10b981" ? "bg-emerald-50 border-emerald-100" : b.color === "#eab308" ? "bg-yellow-50 border-yellow-100" : b.color === "#f97316" ? "bg-orange-50 border-orange-100" : "bg-red-50 border-red-100")}>
                  <p className="text-xs text-slate-500">{b.label}</p>
                  <p className="text-xl font-bold text-slate-800">{b.count}</p>
                </div>
              ))}
            </div>
          )}
        </Section>

        {/* 5. Integridade */}
        <Section title="5. Integridade e Qualidade dos Dados">
          <div className="flex items-center gap-2 mb-2">
            {stats.integridadeOk ? (
              <Badge className="bg-emerald-100 text-emerald-700"><CheckCircle className="w-3 h-3 mr-1" />Integridade confirmada</Badge>
            ) : (
              <Badge className="bg-red-100 text-red-700"><AlertCircle className="w-3 h-3 mr-1" />Divergência de integridade ({Math.abs(stats.divergenciaIntegridade)})</Badge>
            )}
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
            <Mini label="QR não cadastrados" value={stats.qrNaoCadastrados} color="text-rose-600" />
            <Mini label="Duplicados (ocorrências)" value={stats.duplicadosOcorrencias} color="text-cyan-600" />
            <Mini label="Registos afectados" value={stats.duplicadosRegistos} color="text-cyan-600" />
            <Mini label="Registos sem validação" value={stats.semValidacao} color="text-amber-600" />
            <Mini label="Divergências" value={stats.divergencesTotal} color="text-purple-600" />
          </div>
        </Section>

        {/* 8. Riscos */}
        <Section title="8. Riscos Operacionais">
          {stats.alerta90 === 0 && stats.alerta75 === 0 && stats.qrNaoCadastrados === 0 && stats.duplicadosOcorrencias === 0 && stats.divergencesTotal === 0 && stats.integridadeOk ? (
            <p className="text-sm text-slate-400">Não foram identificados riscos operacionais relevantes.</p>
          ) : (
            <ul className="text-sm text-slate-600 space-y-1">
              {stats.alerta90 > 0 && <li className="flex items-start gap-2"><AlertTriangle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />{stats.alerta90} selo(s) sem validação há 90+ dias — investigação prioritária.</li>}
              {stats.alerta75 > 0 && <li className="flex items-start gap-2"><AlertTriangle className="w-4 h-4 text-orange-600 flex-shrink-0 mt-0.5" />{stats.alerta75} selo(s) pendentes há 75+ dias.</li>}
              {stats.qrNaoCadastrados > 0 && <li className="flex items-start gap-2"><AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />{stats.qrNaoCadastrados} QR Code(s) sem correspondência.</li>}
              {stats.duplicadosOcorrencias > 0 && <li className="flex items-start gap-2"><AlertCircle className="w-4 h-4 text-cyan-600 flex-shrink-0 mt-0.5" />{stats.duplicadosOcorrencias} ocorrência(s) de duplicação ({stats.duplicadosRegistos} registos).</li>}
              {stats.divergencesTotal > 0 && <li className="flex items-start gap-2"><AlertCircle className="w-4 h-4 text-purple-600 flex-shrink-0 mt-0.5" />{stats.divergencesTotal} divergência(s) registada(s).</li>}
              {!stats.integridadeOk && <li className="flex items-start gap-2"><AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />Divergência de integridade de {Math.abs(stats.divergenciaIntegridade)}.</li>}
            </ul>
          )}
        </Section>

        {/* 9. Plano de Acção */}
        <Section title="9. Plano de Acção Recomendado">
          {plan.length === 0 ? (
            <p className="text-sm text-slate-400">Não há acções prioritárias recomendadas com base nas ocorrências actuais.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="text-xs">
                <thead><tr><th>Problema</th><th>Evidência</th><th>Acção</th><th>Prioridade</th><th>Área</th><th>Prazo</th></tr></thead>
                <tbody>
                  {plan.map((p, i) => (
                    <tr key={i}>
                      <td className="font-medium">{p.problema}</td>
                      <td>{p.evidencia}</td>
                      <td>{p.acao}</td>
                      <td><Badge className={cn("text-xs", p.prioridade === "Crítica" ? "bg-red-100 text-red-700" : p.prioridade === "Alta" ? "bg-orange-100 text-orange-700" : "bg-yellow-100 text-yellow-700")}>{p.prioridade}</Badge></td>
                      <td>{p.area}</td>
                      <td>{p.prazo}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Section>

        {/* 10. Conclusão */}
        <Section title="10. Conclusão Executiva">
          <p className="text-sm text-slate-600 leading-relaxed">{conclusion}</p>
        </Section>
      </Card>

      {/* Botões de exportação */}
      <Card className="p-4 bg-white/95">
        <h3 className="font-semibold text-slate-700 mb-1">Exportar Relatório Executivo</h3>
        <p className="text-xs text-slate-500 mb-4">
          Gera o relatório completo (11 secções) com capa institucional, indicadores, gráficos, plano de acção e anexo operacional.
          A geração é registada no Centro de Auditoria.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <ExportButton format="pdf" label="PDF" icon={FileText} color="bg-red-600 hover:bg-red-700" exporting={exporting} onClick={handleExport} />
          <ExportButton format="excel" label="Excel (.xlsx)" icon={FileSpreadsheet} color="bg-emerald-600 hover:bg-emerald-700" exporting={exporting} onClick={handleExport} />
          <ExportButton format="ppt" label="PowerPoint (.pptx)" icon={Presentation} color="bg-orange-600 hover:bg-orange-700" exporting={exporting} onClick={handleExport} />
        </div>
      </Card>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <div className="border-t border-slate-100 pt-4 first:border-t-0 first:pt-0">
      <h3 className="font-bold text-slate-800 text-sm mb-2">{title}</h3>
      {children}
    </div>
  );
}

function IndicatorRow({ label, value, pct, desc }) {
  return (
    <tr>
      <td className="font-medium">{label}</td>
      <td className="text-right font-bold">{value}</td>
      <td className="text-right text-slate-500">{pct}</td>
      <td className="text-slate-400 text-xs">{desc}</td>
    </tr>
  );
}

function Mini({ label, value, color }) {
  return (
    <div className="rounded-lg bg-slate-50 p-3 border border-slate-100">
      <p className="text-xs text-slate-500">{label}</p>
      <p className={cn("text-xl font-bold", color)}>{value}</p>
    </div>
  );
}

function ExportButton({ format, label, icon: Icon, color, exporting, onClick }) {
  return (
    <Button onClick={() => onClick(format)} disabled={exporting !== null} className={cn(color, "h-16 flex flex-col")}>
      {exporting === format ? (
        <Loader2 className="w-6 h-6 mb-1 animate-spin" />
      ) : (
        <Icon className="w-6 h-6 mb-1" />
      )}
      <span className="text-sm">{label}</span>
    </Button>
  );
}