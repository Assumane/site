import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  FileText, FileSpreadsheet, FileCheck, Presentation,
  Package, CheckCircle, AlertTriangle, XCircle, Copy,
} from "lucide-react";
import { toast } from "sonner";
import {
  computeInventoryStats, calculateDaysSinceValidation, getInventoryStatus,
  INVENTORY_STATUS, INVENTORY_STATUS_META, formatValidationDate, formatDate,
} from "@/lib/sealInventory";
import { exportInventoryPdf, exportInventoryExcel, exportInventoryWord, exportInventoryPpt } from "@/lib/inventoryExport";

export default function InventoryReports() {
  const [exporting, setExporting] = useState(null);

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
    queryFn: () => base44.entities.SealInventorySession.list("-created_date", 100),
  });

  const stats = useMemo(() => computeInventoryStats(equipment, validations, sessions), [equipment, validations, sessions]);

  const enrichedSeals = useMemo(() => {
    return equipment.map(e => ({
      ...e,
      _invStatus: getInventoryStatus(e),
      _daysSince: calculateDaysSinceValidation(e),
      _lastValidation: e.last_inventory_validation || e.last_physical_confirmation_date,
    }));
  }, [equipment]);

  const pendingSeals = enrichedSeals.filter(s => s._invStatus === INVENTORY_STATUS.PENDENTE);
  const confirmedSeals = enrichedSeals.filter(s => s._invStatus === INVENTORY_STATUS.CONFIRMADO);

  const reportData = {
    title: "Relatório de Inventário e Controlo de Selos",
    subtitle: "SIGMA-MECTS, SA — Reconciliação e Controlo de Selos",
    generatedAt: new Date().toISOString(),
    stats,
    pendingSeals: pendingSeals.map(s => ({
      number: s.equipment_number, qr_code: s.qr_code, type: s.seal_type,
      supplier: s.supplier, corridor: s.corridor, location: s.current_location || s.location,
      lastValidation: formatValidationDate(s._lastValidation),
      daysSince: s._daysSince, lastUser: s.last_validation_user || s.confirmed_by,
      status: INVENTORY_STATUS_META[s._invStatus].label,
    })),
    ghostSeals: pendingSeals.map(s => ({
      number: s.equipment_number, qr_code: s.qr_code, type: s.seal_type,
      supplier: s.supplier, corridor: s.corridor, location: s.current_location || s.location,
      lastValidation: formatValidationDate(s._lastValidation),
      daysSince: s._daysSince, lastUser: s.last_validation_user || s.confirmed_by,
      status: INVENTORY_STATUS_META[s._invStatus].label,
    })),
    validations: validations.map(v => ({
      number: v.seal_number, qr: v.qr_code_read, date: formatValidationDate(v.validation_date),
      user: v.user_name, location: v.location, type: v.seal_type, supplier: v.supplier,
      result: v.result, inventoryType: v.inventory_type, days: v.days_since_last_validation,
      wasGhost: v.was_ghost,
    })),
  };

  const handleExport = async (format) => {
    setExporting(format);
    try {
      const filename = `Relatorio_Inventario_Selos_${new Date().toISOString().split("T")[0]}`;
      if (format === "pdf") exportInventoryPdf(reportData, filename);
      else if (format === "excel") exportInventoryExcel(reportData, filename);
      else if (format === "word") await exportInventoryWord(reportData, filename);
      else if (format === "ppt") exportInventoryPpt(reportData, filename);
      toast.success(`Relatório ${format.toUpperCase()} gerado com sucesso!`);
    } catch (err) {
      console.error(err);
      toast.error(`Erro ao gerar relatório ${format.toUpperCase()}`);
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Resumo de estatísticas */}
      <Card className="p-4 bg-white/95">
        <h3 className="font-semibold text-slate-700 mb-3">Resumo do Relatório</h3>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          <SummaryItem label="Total de Selos" value={stats.totalSelos} icon={Package} color="blue" />
          <SummaryItem label="Confirmados" value={stats.confirmados} icon={CheckCircle} color="emerald" />
          <SummaryItem label="Pendentes" value={stats.pendentes} icon={AlertTriangle} color="amber" />
          <SummaryItem label="Alerta 90+ dias" value={stats.alerta90} icon={AlertTriangle} color="red" />
          <SummaryItem label="QR Não Cadastrados" value={stats.qrNaoCadastrados} icon={XCircle} color="rose" />
          <SummaryItem label="Duplicados" value={stats.duplicados} icon={Copy} color="cyan" />
          <SummaryItem label="Validações Diárias" value={stats.validacoesDiarias} icon={CheckCircle} color="purple" />
          <SummaryItem label="Validações Gerais" value={stats.validacoesGerais} icon={CheckCircle} color="indigo" />
          <SummaryItem label="Alerta 60 dias" value={stats.alerta60} icon={AlertTriangle} color="yellow" />
          <SummaryItem label="Alerta 75 dias" value={stats.alerta75} icon={AlertTriangle} color="orange" />
        </div>
      </Card>

      {/* Botões de exportação */}
      <Card className="p-4 bg-white/95">
        <h3 className="font-semibold text-slate-700 mb-3">Exportar Relatório Completo</h3>
        <p className="text-sm text-slate-500 mb-4">
          Gere relatórios completos com estatísticas, tendências, divergências, selos pendentes, selos não encontrados, validações e histórico.
        </p>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <ExportButton format="pdf" label="PDF" icon={FileText} color="red" exporting={exporting} onClick={handleExport} />
          <ExportButton format="excel" label="Excel" icon={FileSpreadsheet} color="emerald" exporting={exporting} onClick={handleExport} />
          <ExportButton format="word" label="Word" icon={FileCheck} color="blue" exporting={exporting} onClick={handleExport} />
          <ExportButton format="ppt" label="PowerPoint" icon={Presentation} color="orange" exporting={exporting} onClick={handleExport} />
        </div>
      </Card>

      {/* Pré-visualização de dados */}
      <Card className="p-4 bg-white/95">
        <h3 className="font-semibold text-slate-700 mb-3">Pré-visualização — Selos Pendentes ({pendingSeals.length})</h3>
        {pendingSeals.length === 0 ? (
          <p className="text-center py-6 text-slate-400 text-sm">Nenhum selo pendente registado.</p>
        ) : (
          <div className="max-h-64 overflow-y-auto space-y-2">
            {pendingSeals.slice(0, 20).map(s => (
              <div key={s.id} className="flex items-center gap-3 p-2.5 rounded-lg bg-amber-50">
                <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0" />
                <span className="font-mono font-bold text-slate-800 text-sm">{s.equipment_number}</span>
                <span className="text-xs text-slate-500">{s.seal_type} · {s.corridor}</span>
                <Badge className="ml-auto bg-amber-100 text-amber-700 text-xs">{s._daysSince} dias</Badge>
              </div>
            ))}
            {pendingSeals.length > 20 && (
              <p className="text-center text-xs text-slate-400 py-2">+ {pendingSeals.length - 20} selos pendentes adicionais no relatório completo</p>
            )}
          </div>
        )}
      </Card>
    </div>
  );
}

function SummaryItem({ label, value, icon: Icon, color }) {
  const colors = {
    blue: "text-blue-600 bg-blue-50",
    emerald: "text-emerald-600 bg-emerald-50",
    amber: "text-amber-600 bg-amber-50",
    red: "text-red-600 bg-red-50",
    rose: "text-rose-600 bg-rose-50",
    cyan: "text-cyan-600 bg-cyan-50",
    purple: "text-purple-600 bg-purple-50",
    indigo: "text-indigo-600 bg-indigo-50",
    yellow: "text-yellow-600 bg-yellow-50",
    orange: "text-orange-600 bg-orange-50",
  };
  return (
    <div className="flex items-center gap-2 p-2.5 rounded-lg bg-slate-50">
      <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${colors[color]}`}>
        <Icon className="w-4 h-4" />
      </div>
      <div>
        <p className="text-xs text-slate-500">{label}</p>
        <p className="text-lg font-bold text-slate-800">{value}</p>
      </div>
    </div>
  );
}

function ExportButton({ format, label, icon: Icon, color, exporting, onClick }) {
  const colors = {
    red: "bg-red-600 hover:bg-red-700",
    emerald: "bg-emerald-600 hover:bg-emerald-700",
    blue: "bg-blue-600 hover:bg-blue-700",
    orange: "bg-orange-600 hover:bg-orange-700",
  };
  return (
    <Button
      onClick={() => onClick(format)}
      disabled={exporting !== null}
      className={`${colors[color]} h-16 flex flex-col`}
    >
      {exporting === format ? (
        <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin mb-1" />
      ) : (
        <Icon className="w-6 h-6 mb-1" />
      )}
      <span className="text-sm">{label}</span>
    </Button>
  );
}