import { Button } from "@/components/ui/button";
import { FileDown, FileSpreadsheet, FileText } from "lucide-react";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

export default function ExportButtons({ report }) {
  const exportToPDF = async () => {
    const element = document.getElementById("report-content");
    const canvas = await html2canvas(element, { scale: 2 });
    const imgData = canvas.toDataURL("image/png");
    
    const pdf = new jsPDF("p", "mm", "a4");
    const imgWidth = 210;
    const imgHeight = (canvas.height * imgWidth) / canvas.width;
    
    pdf.addImage(imgData, "PNG", 0, 0, imgWidth, imgHeight);
    pdf.save(`relatorio_${format(new Date(report.date), "dd-MM-yyyy")}_${report.location}.pdf`);
  };

  const exportToExcel = () => {
    const data = [
      ["Relatório Diário da Manutenção"],
      [`Data: ${format(new Date(report.date), "dd/MM/yyyy", { locale: ptBR })}`],
      [`Região: ${report.location}`],
      [""],
      ["ENTRADA DE MATERIAL"],
      ["Granel", report.entrada_granel],
      ["Contentor", report.entrada_contentor],
      ["Combustível", report.entrada_combustivel],
      ["Handhelds", report.entrada_handhelds],
      ["Redes da Nuctech", report.entrada_redes_nuctech],
      ["Pontas móveis", report.entrada_pontas_moveis],
      ["Pontas de carregamento", report.entrada_pontas_carregamento],
      [""],
      ["MATERIAL REPARADO"],
      ["Granel", report.reparado_granel],
      ["Contentor", report.reparado_contentor],
      ["Combustível", report.reparado_combustivel],
      ["Handhelds", report.reparado_handhelds],
      ["Redes da NT", report.reparado_redes_nt],
      ["Pontas móveis", report.reparado_pontas_moveis],
      ["Pontas fixas", report.reparado_pontas_fixas],
      ["Pontas de carregamento", report.reparado_pontas_carregamento],
      [""],
      ["TESTAGEM E SAÍDA"],
      ["Granel", report.saida_granel],
      ["Contentor", report.saida_contentor],
      ["Combustível", report.saida_combustivel],
      ["Handhelds", report.saida_handhelds],
      ["Redes da NT", report.saida_redes_nt],
      ["Redes da JT", report.saida_redes_jt],
      ["Pontas móveis", report.saida_pontas_moveis],
      ["Pontas de carregamento", report.saida_pontas_carregamento],
      [""],
      ["STOCK"],
      ["Por Concertar - Granel", report.stock_concertar_granel],
      ["Por Concertar - Combustível", report.stock_concertar_combustivel],
      ["Por Concertar - Contentor", report.stock_concertar_contentor],
      ["Backlog - Combustível", report.backlog_combustivel],
      ["Backlog - Contentor", report.backlog_contentor],
      ["Backlog - Granel", report.backlog_granel],
    ];

    let csvContent = data.map(row => row.join(",")).join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `relatorio_${format(new Date(report.date), "dd-MM-yyyy")}_${report.location}.csv`;
    link.click();
  };

  const exportToWord = () => {
    const totalSelos = 
      report.stock_concertar_granel + 
      report.stock_concertar_combustivel + 
      report.stock_concertar_contentor +
      report.backlog_combustivel +
      report.backlog_contentor +
      report.backlog_granel;

    const content = `
      <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: Arial, sans-serif; padding: 20px; }
            h1, h2 { text-align: center; }
            h3 { background: #f0f0f0; padding: 10px; margin-top: 20px; }
            table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
            td { padding: 8px; border-bottom: 1px solid #ddd; }
            .value { font-weight: bold; }
            .section { margin-top: 15px; }
          </style>
        </head>
        <body>
          <h1>Relatório Diário da Manutenção</h1>
          <h2>Data: ${format(new Date(report.date), "dd/MM/yyyy", { locale: ptBR })}</h2>
          <h2>Região: ${report.location}</h2>
          
          <h3>Entrada de Material</h3>
          <table>
            <tr><td>Granel:</td><td class="value">${String(report.entrada_granel).padStart(2, '0')}</td></tr>
            <tr><td>Contentor:</td><td class="value">${String(report.entrada_contentor).padStart(2, '0')}</td></tr>
            <tr><td>Combustível:</td><td class="value">${String(report.entrada_combustivel).padStart(2, '0')}</td></tr>
            <tr><td>Handhelds:</td><td class="value">${String(report.entrada_handhelds).padStart(2, '0')}</td></tr>
            <tr><td>Redes da Nuctech:</td><td class="value">${String(report.entrada_redes_nuctech).padStart(2, '0')}</td></tr>
            <tr><td>Pontas móveis:</td><td class="value">${String(report.entrada_pontas_moveis).padStart(2, '0')}</td></tr>
            <tr><td>Pontas de carregamento:</td><td class="value">${String(report.entrada_pontas_carregamento).padStart(2, '0')}</td></tr>
          </table>

          <h3>Material Reparado</h3>
          <table>
            <tr><td>Granel:</td><td class="value">${String(report.reparado_granel).padStart(2, '0')}</td></tr>
            <tr><td>Contentor:</td><td class="value">${String(report.reparado_contentor).padStart(2, '0')}</td></tr>
            <tr><td>Combustível:</td><td class="value">${String(report.reparado_combustivel).padStart(2, '0')}</td></tr>
            <tr><td>Handhelds:</td><td class="value">${String(report.reparado_handhelds).padStart(2, '0')}</td></tr>
            <tr><td>Redes da NT:</td><td class="value">${String(report.reparado_redes_nt).padStart(2, '0')}</td></tr>
            <tr><td>Pontas móveis:</td><td class="value">${String(report.reparado_pontas_moveis).padStart(2, '0')}</td></tr>
            <tr><td>Pontas fixas:</td><td class="value">${String(report.reparado_pontas_fixas).padStart(2, '0')}</td></tr>
            <tr><td>Pontas de carregamento:</td><td class="value">${String(report.reparado_pontas_carregamento).padStart(2, '0')}</td></tr>
          </table>

          <h3>Stock de Selos na Manutenção</h3>
          <p><strong>Total de selos: ${totalSelos}</strong></p>

          <h3>Aspectos Positivos</h3>
          <p>${report.aspectos_positivos?.split('\n').map(line => line.trim() && `- ${line}`).join('<br>')}</p>

          <h3>Aspectos Negativos</h3>
          <p>${report.aspectos_negativos?.split('\n').map(line => line.trim() && `- ${line}`).join('<br>')}</p>
        </body>
      </html>
    `;

    const blob = new Blob([content], { type: "application/msword" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `relatorio_${format(new Date(report.date), "dd-MM-yyyy")}_${report.location}.doc`;
    link.click();
  };

  return (
    <div className="flex gap-2 print:hidden">
      <Button onClick={exportToPDF} variant="outline" size="sm">
        <FileDown className="w-4 h-4 mr-2" />
        PDF
      </Button>
      <Button onClick={exportToExcel} variant="outline" size="sm">
        <FileSpreadsheet className="w-4 h-4 mr-2" />
        Excel
      </Button>
      <Button onClick={exportToWord} variant="outline" size="sm">
        <FileText className="w-4 h-4 mr-2" />
        Word
      </Button>
    </div>
  );
}