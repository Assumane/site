import { FileText, FileSpreadsheet, FileType, Presentation, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EXPORT_FORMATS, exportReport } from "@/lib/reportsExport";
import { useState } from "react";
import { toast } from "sonner";

const ICONS = { FileText, FileSpreadsheet, FileType, Presentation };

export default function ExportButtons({ reportData, meta }) {
  const [exporting, setExporting] = useState(null);
  const isEmpty = reportData?.isEmpty === true;

  const handleExport = async (format) => {
    if (isEmpty) {
      toast.error("Não existem dados suficientes para gerar esta análise.");
      return;
    }
    setExporting(format);
    try {
      await exportReport(format, reportData, meta);
      const label = EXPORT_FORMATS.find((f) => f.value === format)?.label || format.toUpperCase();
      toast.success(`Relatório ${label} gerado com sucesso`);
    } catch (err) {
      toast.error(`Erro ao gerar ${format.toUpperCase()}: ${err.message}`);
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="flex items-center gap-2 flex-wrap">
      {EXPORT_FORMATS.map((fmt) => {
        const Icon = ICONS[fmt.icon] || FileText;
        return (
          <Button
            key={fmt.value}
            onClick={() => handleExport(fmt.value)}
            disabled={exporting !== null || isEmpty}
            className={`${fmt.color} text-white gap-1.5`}
            size="sm"
          >
            {exporting === fmt.value ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Icon className="w-3.5 h-3.5" />
            )}
            {fmt.label}
          </Button>
        );
      })}
    </div>
  );
}