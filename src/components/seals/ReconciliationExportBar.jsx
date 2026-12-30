/**
 * Barra de exportação profissional do Relatório Executivo de Reconciliação.
 * Formatos: PDF, Word (.docx), PPT (resumo), PPTX (completo) e Excel (.xlsx).
 * Todos seguem o modelo institucional SIGMA-MECTS, SA.
 */
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { base44 } from "@/api/base44Client";
import {
  exportReconciliationPdf,
  exportReconciliationExcel,
  exportReconciliationPpt,
  exportReconciliationWord,
} from "@/lib/reconciliationReport";
import { FileText, FileType2, Presentation, Sheet, Loader2, Download } from "lucide-react";
import { toast } from "@/components/ui/use-toast";

const FORMATS = [
  { key: "pdf", label: "PDF", icon: FileText, className: "bg-red-600 hover:bg-red-700 text-white" },
  { key: "word", label: "Word", icon: FileType2, className: "bg-blue-700 hover:bg-blue-800 text-white" },
  { key: "ppt", label: "PPT (Resumo)", icon: Presentation, className: "bg-orange-500 hover:bg-orange-600 text-white" },
  { key: "pptx", label: "PPTX (Completo)", icon: Presentation, className: "bg-orange-700 hover:bg-orange-800 text-white" },
  { key: "xlsx", label: "Excel", icon: Sheet, className: "bg-emerald-600 hover:bg-emerald-700 text-white" },
];

export default function ReconciliationExportBar({ stats, filters, validations }) {
  const [busy, setBusy] = useState(null);

  const handleExport = async (format) => {
    if (busy) return;
    setBusy(format);
    try {
      let userName = "SIGMA";
      try {
        const me = await base44.auth.me();
        if (me?.full_name) userName = me.full_name;
      } catch { /* ignore — usa fallback */ }
      const ctx = { stats, filters, userName, validations };

      if (format === "pdf") exportReconciliationPdf(ctx);
      else if (format === "xlsx") exportReconciliationExcel(ctx);
      else if (format === "ppt") await exportReconciliationPpt(ctx, { compact: true });
      else if (format === "pptx") await exportReconciliationPpt(ctx, { compact: false });
      else if (format === "word") await exportReconciliationWord(ctx);
    } catch (e) {
      toast({ title: "Falha na exportação", description: e?.message || "Erro ao gerar o relatório.", variant: "destructive" });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-2 p-3 rounded-xl border bg-white/95 shadow-sm">
      <div className="flex items-center gap-2 text-sm font-semibold text-slate-700">
        <Download className="w-4 h-4 text-blue-600" />
        <span>Exportar Relatório Executivo</span>
      </div>
      <div className="flex flex-wrap gap-2 sm:ml-auto">
        {FORMATS.map((f) => {
          const Icon = f.icon;
          const isBusy = busy === f.key;
          return (
            <Button
              key={f.key}
              type="button"
              size="sm"
              disabled={!!busy || stats.totalSelos === 0}
              onClick={() => handleExport(f.key)}
              className={cn(f.className, "gap-1.5 font-medium")}
            >
              {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Icon className="w-3.5 h-3.5" />}
              {f.label}
            </Button>
          );
        })}
      </div>
    </div>
  );
}