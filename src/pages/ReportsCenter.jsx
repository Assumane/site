import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { fetchAllReportData } from "@/lib/reportsFetch";
import { REPORT_TYPES, REPORT_COMPUTERS } from "@/lib/reportsKpis";
import { getPeriodRange, formatPeriodRange } from "@/lib/reportsPeriods";
import { useUserPermissions } from "@/lib/permissions";
import AdvancedReportFilters from "@/components/reports/AdvancedReportFilters";
import ReportSection from "@/components/reports/ReportSection";
import MethodologySection from "@/components/reports/MethodologySection";
import ExportButtons from "@/components/reports/ExportButtons";
import ExecutiveSummaryCard from "@/components/reports/ExecutiveSummaryCard";
import { enhanceReport } from "@/lib/reportEngine/enhance";
import { initialFilters, applyAdvancedFilters } from "@/lib/reportEngine/filters";
import {
  Crown, Database, Building2, Wrench, Package, HardDrive, ShieldCheck,
  Loader2, BarChart3, Calendar, AlertCircle, RefreshCw,
} from "lucide-react";
import { cn } from "@/lib/utils";

const REPORT_ICONS = { Crown, Database, Building2, Wrench, Package, HardDrive, ShieldCheck };

export default function ReportsCenter() {
  const { user } = useUserPermissions();
  const [activeReport, setActiveReport] = useState("executive");
  const [filters, setFilters] = useState(() => initialFilters("executive"));

  // Fetch report data (only entities needed for the active report type)
  const { data: rawData, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ["reportsData", activeReport],
    queryFn: () => fetchAllReportData(activeReport),
    staleTime: 30000,
  });

  // Pré-filtra o rawData com base nos filtros avançados (centralizado)
  const filteredRawData = useMemo(() => {
    if (!rawData) return null;
    return applyAdvancedFilters(rawData, filters);
  }, [rawData, filters]);

  // Compute period ranges
  const periodRange = useMemo(() => {
    const customStart = filters.customStart ? new Date(filters.customStart) : null;
    const customEnd = filters.customEnd ? new Date(filters.customEnd) : null;
    return getPeriodRange(filters.period, customStart, customEnd);
  }, [filters.period, filters.customStart, filters.customEnd]);

  // Compute report data (base) + enriquecimento automático
  const reportData = useMemo(() => {
    if (!filteredRawData) return null;
    const computer = REPORT_COMPUTERS[activeReport];
    if (!computer) return null;
    const base = computer(filteredRawData, {
      corridor: filters.corridor || "all",
      currentStart: periodRange.current.start,
      currentEnd: periodRange.current.end,
      prevStart: periodRange.previous.start,
      prevEnd: periodRange.previous.end,
    });
    return enhanceReport(base, filteredRawData, {
      ...filters,
      currentLabel: periodRange.current.label,
    });
  }, [filteredRawData, activeReport, filters, periodRange]);

  const meta = useMemo(() => ({
    reportTitle: REPORT_TYPES.find((r) => r.value === activeReport)?.label || "Relatório",
    reportType: activeReport,
    periodLabel: periodRange.current.label,
    periodRange: formatPeriodRange(periodRange.current.start, periodRange.current.end),
    generatedAt: new Date().toLocaleString("pt-PT"),
    generatedBy: user?.full_name || "Utilizador",
    filters,
  }), [activeReport, periodRange, user, filters]);

  const activeReportConfig = REPORT_TYPES.find((r) => r.value === activeReport);

  const handleReportChange = (value) => {
    setActiveReport(value);
    setFilters((prev) => ({ ...initialFilters(value), period: prev.period, corridor: prev.corridor }));
  };

  return (
    <div className="p-4 lg:p-6 space-y-4 max-w-[1400px] mx-auto">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-[#213773]" />
            Centro de Relatórios e BI
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Motor central de relatórios, filtros avançados e estatísticas para todos os módulos do SIGMA
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => refetch()}
            disabled={isFetching}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 text-sm font-medium transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${isFetching ? "animate-spin" : ""}`} />
            Actualizar
          </button>
          {reportData && <ExportButtons reportData={reportData} meta={meta} />}
        </div>
      </div>

      {/* Report type selector */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-2">
        {REPORT_TYPES.map((rt) => {
          const Icon = REPORT_ICONS[rt.icon] || BarChart3;
          const isActive = activeReport === rt.value;
          const isAudit = rt.value === "audit";
          const isAdmin = user?.role === "admin";
          if (isAudit && !isAdmin) return null;
          return (
            <button
              key={rt.value}
              onClick={() => handleReportChange(rt.value)}
              className={cn(
                "flex flex-col items-center gap-1.5 p-3 rounded-xl border transition-all text-center",
                isActive
                  ? "bg-[#213773] text-white border-[#213773] shadow-md"
                  : "bg-white text-slate-600 border-slate-200 hover:border-[#213773] hover:shadow-sm"
              )}
            >
              <Icon className="w-5 h-5" />
              <span className="text-xs font-medium leading-tight">{rt.label}</span>
            </button>
          );
        })}
      </div>

      {/* Advanced Filters */}
      <AdvancedReportFilters
        filters={filters}
        onChange={setFilters}
        reportType={activeReport}
        rawData={rawData}
      />

      {/* Period info bar */}
      <div className="flex items-center gap-2 text-sm text-slate-600 bg-blue-50 border border-blue-100 rounded-lg px-4 py-2">
        <Calendar className="w-4 h-4 text-blue-600" />
        <span>
          <strong>{activeReportConfig?.label}</strong> — Período: {meta.periodRange}
        </span>
        <span className="text-slate-400">|</span>
        <span className="text-slate-500">
          Comparação: {formatPeriodRange(periodRange.previous.start, periodRange.previous.end)}
        </span>
      </div>

      {/* Report content — Dashboard estatístico antes da exportação */}
      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-20">
          <Loader2 className="w-8 h-8 text-[#213773] animate-spin mb-3" />
          <p className="text-sm text-slate-500">A carregar dados dos módulos...</p>
        </div>
      ) : error ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <AlertCircle className="w-8 h-8 text-red-500 mb-3" />
          <p className="text-sm text-slate-600">Erro ao carregar dados. Tente novamente.</p>
        </div>
      ) : reportData ? (
        <div className="space-y-6">
          {/* Pré-visualização executiva label */}
          <div className="flex items-center gap-2 text-sm font-semibold text-[#213773]">
            <BarChart3 className="w-4 h-4" />
            Pré-visualização Executiva — o que será exportado
          </div>

          {/* Executive Summary Header */}
          {reportData.executiveSummary && !reportData.isEmpty && (
            <ExecutiveSummaryCard exec={reportData.executiveSummary} meta={meta} />
          )}

          {/* Empty state */}
          {reportData.isEmpty ? (
            <div className="flex flex-col items-center justify-center py-20 text-center bg-white rounded-xl border border-slate-200">
              <AlertCircle className="w-10 h-10 text-slate-300 mb-3" />
              <p className="text-slate-500 font-medium">Não existem dados suficientes para gerar esta análise.</p>
              <p className="text-sm text-slate-400 mt-1">Ajuste os filtros ou tente um período diferente.</p>
            </div>
          ) : (
            <>
              {reportData.sections.map((section, i) => (
                <ReportSection key={i} section={section} />
              ))}
              <MethodologySection />
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}