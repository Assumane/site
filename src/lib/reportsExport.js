/**
 * Export orchestrator — dispatches to the correct format.
 */
import { exportReportPdf } from "./exportPdf";
import { exportReportExcel } from "./exportExcel";
import { exportReportWord } from "./exportWord";
import { exportReportPpt } from "./exportPpt";

/**
 * @param {"pdf"|"excel"|"word"|"ppt"|"pptx"|"xlsx"} format
 * @param {object} reportData - structured report from reportsKpis.js
 * @param {object} meta - { reportTitle, reportType, periodLabel, periodRange, generatedAt, generatedBy }
 */
export async function exportReport(format, reportData, meta) {
  switch (format) {
    case "pdf":
      exportReportPdf(reportData, meta);
      break;
    case "xlsx":
    case "excel":
      exportReportExcel(reportData, meta);
      break;
    case "word":
      await exportReportWord(reportData, meta);
      break;
    case "ppt":
      return exportReportPpt(reportData, meta, { compact: true });
    case "pptx":
      return exportReportPpt(reportData, meta, { compact: false });
    default:
      throw new Error(`Formato de exportação não suportado: ${format}`);
  }
}

export const EXPORT_FORMATS = [
  { value: "pdf", label: "PDF", icon: "FileText", color: "bg-red-600 hover:bg-red-700" },
  { value: "word", label: "Word", icon: "FileType", color: "bg-blue-700 hover:bg-blue-800" },
  { value: "ppt", label: "PPT (Resumo)", icon: "Presentation", color: "bg-orange-500 hover:bg-orange-600" },
  { value: "pptx", label: "PPTX (Completo)", icon: "Presentation", color: "bg-orange-700 hover:bg-orange-800" },
  { value: "xlsx", label: "Excel", icon: "FileSpreadsheet", color: "bg-emerald-600 hover:bg-emerald-700" },
];