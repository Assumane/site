/**
 * Exportações dedicadas para o Relatório de Inventário e Controlo de Selos.
 * Suporta PDF, Excel, Word e PowerPoint com estatísticas, selos fantasma,
 * validações e histórico.
 */
import { jsPDF } from "jspdf";
import * as XLSX from "xlsx";
import {
  Document, Packer, Paragraph, TextRun, HeadingLevel,
  Table, TableRow, TableCell, WidthType, BorderStyle, AlignmentType,
} from "docx";
import {
  SIGMA_PPT_THEME,
  createSigmaPptState,
  addSigmaCover,
  addSigmaContentSlide,
  addSigmaClosing,
  saveSigmaPpt,
} from "./pptTemplate";

const BLUE = [33, 55, 115];
const RED = [185, 28, 28];
const EMERALD = [5, 150, 105];
const SLATE = [100, 116, 139];

function saveBlob(blob, filename, ext) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${filename}.${ext}`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function formatDateBR(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("pt-PT", {
    day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit",
  });
}

// === PDF ===
export function exportInventoryPdf(data, filename) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageW = 210, pageH = 297, margin = 20;
  let y = 0;

  // Capa
  doc.setFillColor(...BLUE);
  doc.rect(0, 0, pageW, pageH, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(28); doc.setFont("helvetica", "bold");
  doc.text("SIGMA-MECTS, SA", pageW / 2, 80, { align: "center" });
  doc.setFontSize(18); doc.setFont("helvetica", "normal");
  doc.text(data.title, pageW / 2, 100, { align: "center" });
  doc.setFontSize(12);
  doc.text(`Gerado em: ${formatDateBR(data.generatedAt)}`, pageW / 2, 120, { align: "center" });

  // Página 2: Estatísticas
  doc.addPage();
  doc.setTextColor(0, 0, 0);
  y = margin;
  doc.setFontSize(16); doc.setFont("helvetica", "bold");
  doc.text("1. Estatísticas Gerais", margin, y); y += 10;
  doc.setFontSize(10); doc.setFont("helvetica", "normal");
  const s = data.stats;
  const statsList = [
    ["Total de Selos", s.totalSelos],
    ["Selos Confirmados", s.confirmados],
    ["Selos Pendentes", s.pendentes],
    ["Selos sem Validação", s.semValidacao],
    ["Alerta 60 dias", s.alerta60],
    ["Alerta 75 dias", s.alerta75],
    ["Selos Fantasma", s.fantasma],
    ["Validações Diárias", s.validacoesDiarias],
    ["Validações Gerais", s.validacoesGerais],
    ["QR Não Cadastrados", s.qrNaoCadastrados],
    ["Duplicados", s.duplicados],
  ];
  for (const [label, value] of statsList) {
    doc.text(`${label}:`, margin, y);
    doc.text(String(value), margin + 80, y);
    y += 6;
  }

  // Página 3: Selos Fantasma
  if (data.ghostSeals && data.ghostSeals.length > 0) {
    doc.addPage();
    y = margin;
    doc.setFontSize(16); doc.setFont("helvetica", "bold");
    doc.text("2. Selos Fantasma / Não Confirmados", margin, y); y += 10;
    doc.setFontSize(8); doc.setFont("helvetica", "normal");
    doc.text("QR Code", margin, y); doc.text("Tipo", margin + 45, y);
    doc.text("Fabricante", margin + 70, y); doc.text("Corredor", margin + 100, y);
    doc.text("Dias", margin + 125, y); doc.text("Última Validação", margin + 140, y);
    y += 4;
    doc.setDrawColor(...SLATE); doc.line(margin, y, pageW - margin, y); y += 4;
    for (const g of data.ghostSeals) {
      if (y > pageH - margin) { doc.addPage(); y = margin; }
      doc.text(String(g.number || "—").slice(0, 20), margin, y);
      doc.text(String(g.type || "—").slice(0, 15), margin + 45, y);
      doc.text(String(g.supplier || "—").slice(0, 15), margin + 70, y);
      doc.text(String(g.corridor || "—"), margin + 100, y);
      doc.text(String(g.daysSince), margin + 125, y);
      doc.text(String(g.lastValidation || "—").slice(0, 25), margin + 140, y);
      y += 5;
    }
  }

  // Página 4: Validações
  if (data.validations && data.validations.length > 0) {
    doc.addPage();
    y = margin;
    doc.setFontSize(16); doc.setFont("helvetica", "bold");
    doc.text("3. Histórico de Validações", margin, y); y += 10;
    doc.setFontSize(8); doc.setFont("helvetica", "normal");
    doc.text("Número", margin, y); doc.text("Utilizador", margin + 40, y);
    doc.text("Localização", margin + 80, y); doc.text("Resultado", margin + 115, y);
    doc.text("Data", margin + 145, y);
    y += 4;
    doc.line(margin, y, pageW - margin, y); y += 4;
    for (const v of data.validations.slice(0, 100)) {
      if (y > pageH - margin) { doc.addPage(); y = margin; }
      doc.text(String(v.number || "—").slice(0, 20), margin, y);
      doc.text(String(v.user || "—").slice(0, 20), margin + 40, y);
      doc.text(String(v.location || "—").slice(0, 20), margin + 80, y);
      doc.text(String(v.result || "—").slice(0, 15), margin + 115, y);
      doc.text(String(v.date || "—").slice(0, 25), margin + 145, y);
      y += 5;
    }
  }

  doc.save(`${filename}.pdf`);
}

// === Excel ===
export function exportInventoryExcel(data, filename) {
  const wb = XLSX.utils.book_new();

  // Sheet 1: Resumo
  const s = data.stats;
  const summary = [
    ["SIGMA-MECTS, SA"],
    [data.title],
    [`Gerado em: ${formatDateBR(data.generatedAt)}`],
    [],
    ["Indicador", "Valor"],
    ["Total de Selos", s.totalSelos],
    ["Selos Confirmados", s.confirmados],
    ["Selos Pendentes", s.pendentes],
    ["Selos sem Validação", s.semValidacao],
    ["Alerta 60 dias", s.alerta60],
    ["Alerta 75 dias", s.alerta75],
    ["Selos Fantasma", s.fantasma],
    ["Validações Diárias", s.validacoesDiarias],
    ["Validações Gerais", s.validacoesGerais],
    ["QR Não Cadastrados", s.qrNaoCadastrados],
    ["Duplicados", s.duplicados],
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(summary), "Resumo");

  // Sheet 2: Selos Fantasma
  if (data.ghostSeals && data.ghostSeals.length > 0) {
    const ghostRows = [["QR Code", "Tipo", "Fabricante", "Corredor", "Localização", "Última Validação", "Dias sem Validação", "Último Utilizador", "Estado"]];
    for (const g of data.ghostSeals) {
      ghostRows.push([g.number, g.type, g.supplier, g.corridor, g.location, g.lastValidation, g.daysSince, g.lastUser, g.status]);
    }
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(ghostRows), "Selos Fantasma");
  }

  // Sheet 3: Validações
  if (data.validations && data.validations.length > 0) {
    const valRows = [["Número", "QR Lido", "Data", "Utilizador", "Localização", "Tipo", "Fabricante", "Resultado", "Tipo Inventário", "Dias desde última", "Era Fantasma"]];
    for (const v of data.validations) {
      valRows.push([v.number, v.qr, v.date, v.user, v.location, v.type, v.supplier, v.result, v.inventoryType, v.days, v.wasGhost ? "Sim" : "Não"]);
    }
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(valRows), "Validações");
  }

  XLSX.writeFile(wb, `${filename}.xlsx`);
}

// === Word ===
export async function exportInventoryWord(data, filename) {
  const s = data.stats;
  const children = [];

  children.push(new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun({ text: data.title, bold: true, color: "213773" })] }));
  children.push(new Paragraph({ children: [new TextRun({ text: `SIGMA-MECTS, SA — Gerado em ${formatDateBR(data.generatedAt)}`, color: "64748B" })] }));

  // Estatísticas
  children.push(new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun({ text: "1. Estatísticas Gerais", bold: true, color: "213773" })] }));
  const statsRows = [
    ["Total de Selos", String(s.totalSelos)],
    ["Selos Confirmados", String(s.confirmados)],
    ["Selos Pendentes", String(s.pendentes)],
    ["Selos sem Validação", String(s.semValidacao)],
    ["Alerta 60 dias", String(s.alerta60)],
    ["Alerta 75 dias", String(s.alerta75)],
    ["Selos Fantasma", String(s.fantasma)],
    ["Validações Diárias", String(s.validacoesDiarias)],
    ["Validações Gerais", String(s.validacoesGerais)],
    ["QR Não Cadastrados", String(s.qrNaoCadastrados)],
    ["Duplicados", String(s.duplicados)],
  ];
  const statsTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({ children: [
        new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "Indicador", bold: true })] })], shading: { fill: "F5F7FA" } }),
        new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "Valor", bold: true })] })], shading: { fill: "F5F7FA" } }),
      ]}),
      ...statsRows.map(([label, value]) => new TableRow({ children: [
        new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: label })] })] }),
        new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: value, bold: true })] })] }),
      ]})),
    ],
  });
  children.push(statsTable);

  // Selos Fantasma
  if (data.ghostSeals && data.ghostSeals.length > 0) {
    children.push(new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun({ text: "2. Selos Fantasma / Não Confirmados", bold: true, color: "B91C1C" })] }));
    const ghostRows = [
      new TableRow({ children: ["QR Code", "Tipo", "Fabricante", "Corredor", "Dias", "Última Validação"].map(h =>
        new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: h, bold: true })] })], shading: { fill: "FEE2E2" } })
      )}),
      ...data.ghostSeals.map(g => new TableRow({ children: [
        new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: g.number || "—" })] })] }),
        new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: g.type || "—" })] })] }),
        new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: g.supplier || "—" })] })] }),
        new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: g.corridor || "—" })] })] }),
        new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: String(g.daysSince) })] })] }),
        new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: g.lastValidation || "—" })] })] }),
      ]})),
    ];
    children.push(new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: ghostRows }));
  }

  // Validações
  if (data.validations && data.validations.length > 0) {
    children.push(new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun({ text: "3. Histórico de Validações", bold: true, color: "213773" })] }));
    const valRows = [
      new TableRow({ children: ["Número", "Utilizador", "Localização", "Resultado", "Data"].map(h =>
        new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: h, bold: true })] })], shading: { fill: "F5F7FA" } })
      )}),
      ...data.validations.slice(0, 80).map(v => new TableRow({ children: [
        new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: v.number || "—" })] })] }),
        new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: v.user || "—" })] })] }),
        new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: v.location || "—" })] })] }),
        new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: v.result || "—" })] })] }),
        new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: v.date || "—" })] })] }),
      ]})),
    ];
    children.push(new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: valRows }));
  }

  const doc = new Document({ sections: [{ children }] });
  const blob = await Packer.toBlob(doc);
  saveBlob(blob, filename, "docx");
}

// === PowerPoint (modelo institucional SIGMA-MECTS) ===
export async function exportInventoryPpt(data, filename) {
  const { PRIMARY, WHITE, DARK, BORDER, FONT, CHART_COLORS } = SIGMA_PPT_THEME;
  const meta = {
    reportTitle: data.title,
    periodLabel: "Relatório de Inventário e Controlo de Selos",
    periodRange: "",
    generatedAt: formatDateBR(data.generatedAt),
    generatedBy: "SIGMA",
  };
  const state = createSigmaPptState(meta);
  const s = data.stats;

  addSigmaCover(state, meta);

  // Estatísticas gerais (tabela)
  const statsSlide = addSigmaContentSlide(state, "Estatísticas Gerais");
  const statsData = [
    ["Indicador", "Valor"],
    ["Total de Selos", String(s.totalSelos)],
    ["Confirmados", String(s.confirmados)],
    ["Pendentes", String(s.pendentes)],
    ["Sem Validação", String(s.semValidacao)],
    ["Alerta 60 dias", String(s.alerta60)],
    ["Alerta 75 dias", String(s.alerta75)],
    ["Selos Fantasma", String(s.fantasma)],
    ["Validações Diárias", String(s.validacoesDiarias)],
    ["Validações Gerais", String(s.validacoesGerais)],
    ["QR Não Cadastrados", String(s.qrNaoCadastrados)],
    ["Duplicados", String(s.duplicados)],
  ];
  statsSlide.addTable(statsData, {
    x: 0.5, y: 1.4, w: 12.33, fontSize: 12,
    headerFill: PRIMARY, headerColor: WHITE, color: DARK, fontFace: FONT,
    border: { type: "solid", color: BORDER, pt: 1 }, colW: [8.33, 4],
  });

  // Distribuição por estado (circular) — apenas dados reais > 0
  const distPairs = [
    ["Confirmados", Number(s.confirmados) || 0],
    ["Pendentes", Number(s.pendentes) || 0],
    ["Sem Validação", Number(s.semValidacao) || 0],
    ["Fantasma", Number(s.fantasma) || 0],
  ].filter((p) => p[1] > 0);
  if (distPairs.length > 1) {
    const distSlide = addSigmaContentSlide(state, "Distribuição de Selos por Estado");
    distSlide.addChart(state.pptx.ChartType.pie, [{
      name: "Selos",
      labels: distPairs.map((p) => p[0]),
      data: distPairs.map((p) => p[1]),
    }], {
      x: 0.5, y: 1.5, w: 12.33, h: 5.3,
      showLegend: true, legendPos: "r", chartColors: CHART_COLORS, showPercent: true,
    });
  }

  // Selos Fantasma
  if (data.ghostSeals && data.ghostSeals.length > 0) {
    const ghostSlide = addSigmaContentSlide(state, "Selos Fantasma / Não Confirmados");
    const ghostData = [
      ["QR Code", "Tipo", "Corredor", "Dias", "Última Validação"],
      ...data.ghostSeals.slice(0, 15).map(g => [g.number, g.type, g.corridor, String(g.daysSince), g.lastValidation]),
    ];
    ghostSlide.addTable(ghostData, {
      x: 0.5, y: 1.4, w: 12.33, fontSize: 11,
      headerFill: PRIMARY, headerColor: WHITE, color: DARK, fontFace: FONT,
      border: { type: "solid", color: BORDER, pt: 1 },
    });
  }

  // Histórico de Validações
  if (data.validations && data.validations.length > 0) {
    const valSlide = addSigmaContentSlide(state, "Histórico de Validações");
    const valData = [
      ["Número", "Utilizador", "Localização", "Resultado", "Data"],
      ...data.validations.slice(0, 15).map(v => [v.number, v.user, v.location, v.result, v.date]),
    ];
    valSlide.addTable(valData, {
      x: 0.5, y: 1.4, w: 12.33, fontSize: 11,
      headerFill: PRIMARY, headerColor: WHITE, color: DARK, fontFace: FONT,
      border: { type: "solid", color: BORDER, pt: 1 },
    });
  }

  addSigmaClosing(state);
  return saveSigmaPpt(state, `${filename}.pptx`);
}