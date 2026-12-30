/**
 * Exportação financeira de manutenção de selos SIGMA-MECTS.
 * Gera workbooks Excel multi-sheet e documentos PDF profissionais com:
 * - Resumo financeiro (KPIs)
 * - Custo por tipo de selo, fabricante, corredor, terminal, técnico, tipo de peça
 * - Evolução mensal
 * - Detalhe individual por selo (peças, quantidades, preços unitários, custos)
 */
import * as XLSX from "xlsx";
import { jsPDF } from "jspdf";

const SIGMA_SIGNATURE = "Relatório gerado pelo SIGMA — Sistema Integrado de Gestão e Manutenção";
const BLUE = [33, 55, 115];
const BLUE_LIGHT = [245, 247, 250];

function fmtMZN(v) {
  return (Number(v) || 0).toFixed(2);
}

function fmtMZNDisplay(v) {
  return `${(Number(v) || 0).toLocaleString("pt-PT", { minimumFractionDigits: 0, maximumFractionDigits: 2 })} MZN`;
}

function getFiltersLabel(filters) {
  const parts = [];
  if (filters?.corridor && filters.corridor !== "all") parts.push(`Corredor: ${filters.corridor}`);
  if (filters?.sealType && filters.sealType !== "all") parts.push(`Tipo: ${filters.sealType}`);
  if (filters?.terminal && filters.terminal !== "all") parts.push(`Terminal: ${filters.terminal}`);
  if (filters?.technician && filters.technician !== "all") parts.push(`Técnico: ${filters.technician}`);
  if (filters?.startDate) parts.push(`De: ${filters.startDate}`);
  if (filters?.endDate) parts.push(`Até: ${filters.endDate}`);
  return parts.length > 0 ? parts.join("  |  ") : "Todos os registos";
}

// ── Excel multi-sheet ──────────────────────────────────────────────────────
export function exportFinanceExcel(data, filters) {
  const wb = XLSX.utils.book_new();
  const s = data.summary;
  const now = new Date().toISOString().split("T")[0];

  // Sheet 1: Resumo Financeiro
  const resumoRows = [
    ["SIGMA-MECTS, SA"],
    ["Relatório Financeiro de Manutenção de Selos"],
    [],
    ["Data de geração:", now],
    ["Filtros:", getFiltersLabel(filters)],
    ["Cálculo:", "Preço actual de cadastro × quantidade em cada consumo. Total = soma dos consumos do período."],
    [],
    ["INDICADOR", "VALOR"],
    ["Custo Total (MZN)", fmtMZN(s.totalCost)],
    ["Selos Reparados", s.sealsRepaired],
    ["Intervenções", s.totalInterventions],
    ["Peças Consumidas (qtd)", s.totalPartsQty],
    ["Custo Médio por Selo (MZN)", fmtMZN(s.avgCostPerSeal)],
    ["Custo Médio por Intervenção (MZN)", fmtMZN(s.avgCostPerIntervention)],
    ["Peças sem Preço Cadastrado", s.partsWithoutPrice.length],
    [],
    [SIGMA_SIGNATURE],
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(resumoRows), "Resumo Financeiro");

  // Sheet 2: Custo por Tipo de Selo
  const sealTypeRows = [["Tipo de Selo", "Custo (MZN)", "Movimentações"]];
  data.bySealType.forEach((t) => sealTypeRows.push([t.type, fmtMZN(t.cost), t.count]));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(sealTypeRows), "Custo por Tipo de Selo");

  // Sheet 3: Custo por Fabricante
  const supplierRows = [["Fabricante", "Custo (MZN)", "Movimentações", "Selos Únicos"]];
  data.bySupplier.forEach((t) => supplierRows.push([t.supplier, fmtMZN(t.cost), t.count, t.seals]));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(supplierRows), "Custo por Fabricante");

  // Sheet 4: Custo por Corredor
  const corridorRows = [["Corredor", "Custo (MZN)", "Movimentações"]];
  data.byCorridor.forEach((t) => corridorRows.push([t.corridor, fmtMZN(t.cost), t.count]));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(corridorRows), "Custo por Corredor");

  // Sheet 5: Custo por Terminal
  const terminalRows = [["Terminal/Localização", "Custo (MZN)", "Movimentações"]];
  data.byTerminal.forEach((t) => terminalRows.push([t.terminal, fmtMZN(t.cost), t.count]));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(terminalRows), "Custo por Terminal");

  // Sheet 6: Custo por Técnico
  const techRows = [["Técnico", "Custo (MZN)", "Intervenções", "Peças (qtd)"]];
  data.byTechnician.forEach((t) => techRows.push([t.technician, fmtMZN(t.cost), t.count, t.parts]));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(techRows), "Custo por Técnico");

  // Sheet 7: Custo por Tipo de Peça
  const partTypeRows = [["Tipo/Categoria", "Custo (MZN)", "Movimentações", "Quantidade"]];
  data.byPartType.forEach((t) => partTypeRows.push([t.category, fmtMZN(t.cost), t.count, t.quantity]));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(partTypeRows), "Custo por Tipo de Peça");

  // Sheet 8: Evolução Mensal
  const monthlyRows = [["Mês", "Custo (MZN)", "Movimentações"]];
  data.monthlyEvolution.forEach((m) => monthlyRows.push([m.month, fmtMZN(m.cost), m.count]));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(monthlyRows), "Evolução Mensal");

  // Sheet 9: Detalhe por Selo
  const perSealRows = [["Selo", "Tipo", "Fabricante", "Corredor", "Intervenções", "Custo Total (MZN)"]];
  data.perSeal.forEach((seal) => {
    perSealRows.push([
      seal.equipment_number, seal.seal_type, seal.supplier,
      seal.corridor, seal.interventions, fmtMZN(seal.totalCost),
    ]);
  });
  perSealRows.push([]);
  perSealRows.push(["TOTAL", "", "", "", "", fmtMZN(s.totalCost)]);
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(perSealRows), "Detalhe por Selo");

  // Sheet 10: Peças Detalhadas (individual por selo)
  const detailRows = [["Selo", "Data", "Peça", "Código", "Quantidade Consumida", "Preço de Cadastro (MZN)", "Custo Linha (MZN)", "Técnico"]];
  data.perSeal.forEach((seal) => {
    (seal.partsDetail || []).forEach((p) => {
      detailRows.push([
        seal.equipment_number, p.date || "", p.part_name || "", p.part_code || "",
        p.quantity, fmtMZN(p.unit_cost), fmtMZN(p.line_cost), p.technician || "",
      ]);
    });
  });
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(detailRows), "Peças Detalhadas");

  XLSX.writeFile(wb, `SIGMA_financeiro_manutencao_selos_${now}.xlsx`);
}

// ── PDF profissional ─────────────────────────────────────────────────────────
export function exportFinancePdf(data, filters) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageW = 210;
  const pageH = 297;
  const margin = 20;
  let y = 0;
  const s = data.summary;
  const now = new Date().toLocaleString("pt-PT");

  // ─── Cover ───
  doc.setFillColor(...BLUE);
  doc.rect(0, 0, pageW, pageH, "F");

  doc.setFillColor(255, 255, 255);
  doc.roundedRect(pageW / 2 - 12, 45, 24, 24, 3, 3, "F");
  doc.setTextColor(...BLUE);
  doc.setFontSize(20);
  doc.setFont("helvetica", "bold");
  doc.text("S", pageW / 2, 61, { align: "center" });

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(26);
  doc.setFont("helvetica", "bold");
  doc.text("SIGMA-MECTS, SA", pageW / 2, 85, { align: "center" });
  doc.setFontSize(11);
  doc.setFont("helvetica", "normal");
  doc.text("Sistema Integrado de Gestão e Manutenção", pageW / 2, 93, { align: "center" });

  doc.setDrawColor(255, 255, 255);
  doc.setLineWidth(0.3);
  doc.line(60, 102, pageW - 60, 102);

  doc.setFontSize(18);
  doc.setFont("helvetica", "bold");
  doc.text("Relatório Financeiro de Manutenção de Selos", pageW / 2, 115, { align: "center" });

  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.text(`Data de geração: ${now}`, pageW / 2, 130, { align: "center" });
  doc.text(`Filtros: ${getFiltersLabel(filters)}`, pageW / 2, 138, { align: "center" });

  doc.setFontSize(9);
  doc.text(`Custo Total: ${fmtMZNDisplay(s.totalCost)}  |  Selos Reparados: ${s.sealsRepaired}  |  Intervenções: ${s.totalInterventions}`, pageW / 2, 150, { align: "center" });
  doc.text(`Custo Médio/Selo: ${fmtMZNDisplay(s.avgCostPerSeal)}  |  Peças Consumidas: ${s.totalPartsQty}`, pageW / 2, 158, { align: "center" });

  doc.setFontSize(8);
  doc.setTextColor(200, 200, 200);
  doc.text("Documento Confidencial — SIGMA-MECTS, SA", pageW / 2, 280, { align: "center" });

  // ─── Helper: add section title ───
  function sectionTitle(title) {
    if (y > pageH - 30 || y === 0) { doc.addPage(); y = margin; }
    doc.setTextColor(...BLUE);
    doc.setFontSize(13);
    doc.setFont("helvetica", "bold");
    doc.text(title, margin, y);
    y += 7;
    doc.setDrawColor(...BLUE);
    doc.setLineWidth(0.5);
    doc.line(margin, y, pageW - margin, y);
    y += 5;
  }

  // ─── Helper: simple table ───
  function simpleTable(headers, rows, colWidths) {
    const totalW = colWidths.reduce((a, b) => a + b, 0);
    const startX = margin + (pageW - 2 * margin - totalW) / 2;
    // Header
    doc.setFillColor(...BLUE);
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(8);
    doc.setFont("helvetica", "bold");
    let cx = startX;
    headers.forEach((h, i) => {
      doc.text(String(h), cx + 1, y + 4);
      cx += colWidths[i];
    });
    y += 6;
    // Rows
    doc.setFont("helvetica", "normal");
    doc.setTextColor(15, 23, 42);
    rows.forEach((row, ri) => {
      if (y > pageH - 15) { doc.addPage(); y = margin; }
      if (ri % 2 === 0) {
        doc.setFillColor(...BLUE_LIGHT);
        doc.rect(startX, y - 1, totalW, 5.5, "F");
      }
      cx = startX;
      row.forEach((cell, i) => {
        const txt = String(cell ?? "");
        const truncated = txt.length > 30 ? txt.substring(0, 28) + "…" : txt;
        doc.text(truncated, cx + 1, y + 3);
        cx += colWidths[i];
      });
      y += 5.5;
    });
    y += 4;
  }

  // ─── KPIs ───
  sectionTitle("Indicadores Financeiros Principais");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.text("Cálculo: preço actual de cadastro x quantidade em cada consumo.", margin, y);
  y += 5;
  doc.text("Total: soma dos consumos do período. Sem preços históricos.", margin, y);
  y += 8;
  const kpiRows = [
    ["Custo Total", fmtMZNDisplay(s.totalCost)],
    ["Selos Reparados", String(s.sealsRepaired)],
    ["Intervenções", String(s.totalInterventions)],
    ["Peças Consumidas (qtd)", String(s.totalPartsQty)],
    ["Custo Médio por Selo", fmtMZNDisplay(s.avgCostPerSeal)],
    ["Custo Médio por Intervenção", fmtMZNDisplay(s.avgCostPerIntervention)],
    ["Peças sem Preço Cadastrado", String(s.partsWithoutPrice.length)],
  ];
  simpleTable(["Indicador", "Valor"], kpiRows, [90, 60]);

  // ─── Custo por Tipo de Selo ───
  sectionTitle("Custo por Tipo de Selo");
  simpleTable(
    ["Tipo de Selo", "Custo (MZN)", "Mov."],
    data.bySealType.map((t) => [t.type, fmtMZNDisplay(t.cost), String(t.count)]),
    [60, 50, 40]
  );

  // ─── Custo por Fabricante ───
  sectionTitle("Custo por Fabricante (NUCTECH / JOINTECH)");
  simpleTable(
    ["Fabricante", "Custo (MZN)", "Mov.", "Selos"],
    data.bySupplier.map((t) => [t.supplier, fmtMZNDisplay(t.cost), String(t.count), String(t.seals)]),
    [50, 50, 30, 30]
  );

  // ─── Custo por Corredor ───
  sectionTitle("Custo por Corredor");
  simpleTable(
    ["Corredor", "Custo (MZN)", "Mov."],
    data.byCorridor.map((t) => [t.corridor, fmtMZNDisplay(t.cost), String(t.count)]),
    [60, 50, 40]
  );

  // ─── Custo por Terminal ───
  if (data.byTerminal.length > 0) {
    sectionTitle("Custo por Terminal / Localização");
    simpleTable(
      ["Terminal/Localização", "Custo (MZN)", "Mov."],
      data.byTerminal.map((t) => [t.terminal, fmtMZNDisplay(t.cost), String(t.count)]),
      [70, 45, 35]
    );
  }

  // ─── Custo por Técnico ───
  if (data.byTechnician.length > 0) {
    sectionTitle("Custo por Técnico");
    simpleTable(
      ["Técnico", "Custo (MZN)", "Interv.", "Peças"],
      data.byTechnician.map((t) => [t.technician, fmtMZNDisplay(t.cost), String(t.count), String(t.parts)]),
      [55, 45, 30, 30]
    );
  }

  // ─── Custo por Tipo de Peça ───
  if (data.byPartType.length > 0) {
    sectionTitle("Consumo Financeiro por Tipo de Peça");
    simpleTable(
      ["Tipo/Categoria", "Custo (MZN)", "Mov.", "Qtd."],
      data.byPartType.map((t) => [t.category, fmtMZNDisplay(t.cost), String(t.count), String(t.quantity)]),
      [60, 45, 25, 30]
    );
  }

  // ─── Top Selos por Custo ───
  if (data.perSeal.length > 0) {
    sectionTitle("Top 15 Selos por Custo de Manutenção");
    simpleTable(
      ["Selo", "Tipo", "Fabr.", "Corredor", "Interv.", "Custo (MZN)"],
      data.perSeal.slice(0, 15).map((seal) => [
        seal.equipment_number, seal.seal_type, seal.supplier,
        seal.corridor, String(seal.interventions), fmtMZNDisplay(seal.totalCost),
      ]),
      [30, 28, 25, 25, 20, 40]
    );
  }

  // ─── Signature ───
  if (y > pageH - 20) { doc.addPage(); y = margin; }
  y += 6;
  doc.setDrawColor(...BLUE);
  doc.setLineWidth(0.3);
  doc.line(margin, y, pageW - margin, y);
  y += 6;
  doc.setTextColor(...BLUE);
  doc.setFontSize(9);
  doc.setFont("helvetica", "bold");
  doc.text(SIGMA_SIGNATURE, pageW / 2, y, { align: "center" });

  // Footer on all pages
  const pageCount = doc.internal.getNumberOfPages();
  for (let i = 2; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setTextColor(150, 150, 150);
    doc.setFontSize(7);
    doc.setFont("helvetica", "normal");
    doc.text("SIGMA-MECTS, SA — Relatório Financeiro Confidencial", margin, pageH - 8);
    doc.text(`Página ${i}/${pageCount}`, pageW - margin, pageH - 8, { align: "right" });
  }

  doc.save(`SIGMA_financeiro_manutencao_selos_${new Date().toISOString().split("T")[0]}.pdf`);
}