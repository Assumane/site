/**
 * PDF export for reports — professional executive document with cover
 * (logo, company, report name, period, site/region, generation info),
 * executive summary, KPIs, charts, comparisons, highlights, tables,
 * and SIGMA signature footer.
 */
import { jsPDF } from "jspdf";
import { METHODOLOGY } from "./reportsKpis";

const SIGMA_SIGNATURE = "Relatório gerado pelo SIGMA — Sistema Integrado de Gestão e Manutenção";
const BLUE = [33, 55, 115];
const BLUE_LIGHT = [245, 247, 250];

function formatValue(value, unit) {
  if (value === undefined || value === null) return "—";
  const v = typeof value === "number" && !Number.isInteger(value) ? value.toFixed(1) : value;
  return unit ? `${v} ${unit}` : `${v}`;
}

function formatVariation(variation) {
  if (!variation) return "";
  const sign = variation.diff >= 0 ? "+" : "";
  const pct = variation.pct.toFixed(1);
  return `${sign}${variation.diff} (${sign}${pct}%)`;
}

function getSiteLabel(meta) {
  const c = meta?.filters?.corridor;
  if (c && c !== "all") return `Corredor: ${c}`;
  return "Todos os Corredores / Geral";
}

export function exportReportPdf(reportData, meta) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageW = 210;
  const pageH = 297;
  const margin = 20;
  let y = 0;

  // ─── Cover Page ───
  doc.setFillColor(...BLUE);
  doc.rect(0, 0, pageW, pageH, "F");

  // Logo placeholder — rounded square with "S"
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

  // Divider
  doc.setDrawColor(255, 255, 255);
  doc.setLineWidth(0.3);
  doc.line(60, 102, pageW - 60, 102);

  doc.setFontSize(18);
  doc.setFont("helvetica", "bold");
  doc.text(meta.reportTitle || "Relatório", pageW / 2, 115, { align: "center" });

  doc.setFontSize(12);
  doc.setFont("helvetica", "normal");
  doc.text(meta.periodLabel || "", pageW / 2, 128, { align: "center" });
  doc.text(meta.periodRange || "", pageW / 2, 136, { align: "center" });

  // Info block
  doc.setFontSize(10);
  doc.text(`Site / Região: ${getSiteLabel(meta)}`, pageW / 2, 150, { align: "center" });
  doc.text(`Data de geração: ${meta.generatedAt}`, pageW / 2, 158, { align: "center" });
  doc.text(`Responsável: ${meta.generatedBy}`, pageW / 2, 166, { align: "center" });

  // Executive totals
  const exec = reportData.executiveSummary || {};
  if (exec.totalRecords > 0) {
    doc.setFontSize(9);
    doc.text(
      `Total: ${exec.totalRecords}  |  Concluídos: ${exec.totalCompleted}  |  Pendentes: ${exec.totalPending}  |  Atrasados: ${exec.totalDelayed}  |  Críticos: ${exec.totalCritical}`,
      pageW / 2, 174, { align: "center" }
    );
  }

  // Filters summary
  const f = meta.filters || {};
  const filterParts = [];
  if (f.status && f.status !== "all") filterParts.push(`Estado: ${f.status}`);
  if (f.type && f.type !== "all") filterParts.push(`Tipo: ${f.type}`);
  if (f.technician && f.technician !== "all") filterParts.push(`Técnico: ${f.technician}`);
  if (f.priority && f.priority !== "all") filterParts.push(`Prioridade: ${f.priority}`);
  if (filterParts.length > 0) {
    doc.setFontSize(9);
    doc.text("Filtros aplicados:", pageW / 2, 180, { align: "center" });
    doc.text(filterParts.join("  |  "), pageW / 2, 186, { align: "center" });
  }

  doc.setFontSize(8);
  doc.setTextColor(200, 200, 200);
  doc.text("Documento Confidencial — SIGMA-MECTS, SA", pageW / 2, 280, { align: "center" });

  // ─── Content Pages ───
  for (const section of reportData.sections) {
    if (y > pageH - 40 || y === 0) {
      doc.addPage();
      y = margin;
    }
    doc.setTextColor(...BLUE);
    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.text(section.title, margin, y);
    y += 8;
    doc.setDrawColor(...BLUE);
    doc.setLineWidth(0.5);
    doc.line(margin, y, pageW - margin, y);
    y += 6;

    if (section.type === "summary" || section.type === "kpis") {
      const colW = (pageW - 2 * margin - 5) / 2;
      let col = 0;
      let rowY = y;
      for (const item of section.items) {
        const x = margin + col * (colW + 5);
        doc.setFillColor(...BLUE_LIGHT);
        doc.roundedRect(x, rowY, colW, 16, 1, 1, "F");
        doc.setTextColor(100, 116, 139);
        doc.setFontSize(8);
        doc.setFont("helvetica", "normal");
        doc.text(item.label, x + 3, rowY + 5);
        doc.setTextColor(15, 23, 42);
        doc.setFontSize(14);
        doc.setFont("helvetica", "bold");
        doc.text(formatValue(item.value, item.unit), x + 3, rowY + 12);
        if (item.variation) {
          const v = formatVariation(item.variation);
          doc.setFontSize(7);
          doc.setFont("helvetica", "normal");
          doc.setTextColor(item.variation.diff >= 0 ? 22 : 185, item.variation.diff >= 0 ? 163 : 28, item.variation.diff >= 0 ? 74 : 28);
          doc.text(v, x + colW - 3, rowY + 12, { align: "right" });
        }
        col++;
        if (col >= 2) {
          col = 0;
          rowY += 18;
        }
      }
      y = rowY + (col > 0 ? 18 : 4);
    } else if (section.type === "table") {
      const colW = (pageW - 2 * margin) / section.headers.length;
      doc.setFillColor(...BLUE);
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(8);
      doc.setFont("helvetica", "bold");
      section.headers.forEach((h, i) => {
        doc.text(String(h), margin + i * colW + 2, y + 5);
      });
      y += 7;
      doc.setFont("helvetica", "normal");
      doc.setTextColor(15, 23, 42);
      for (const row of section.rows) {
        if (y > pageH - 20) {
          doc.addPage();
          y = margin;
        }
        doc.setFillColor(y % 14 < 7 ? 248 : 255, y % 14 < 7 ? 250 : 255, y % 14 < 7 ? 252 : 255);
        doc.rect(margin, y, pageW - 2 * margin, 6, "F");
        row.forEach((cell, i) => {
          doc.text(String(cell ?? ""), margin + i * colW + 2, y + 4);
        });
        y += 6;
      }
      y += 4;
    } else if (section.type === "percentual") {
      const colW = (pageW - 2 * margin) / 3;
      doc.setFillColor(...BLUE);
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(8);
      doc.setFont("helvetica", "bold");
      ["Categoria", "Quantidade", "Percentagem"].forEach((h, i) => {
        doc.text(h, margin + i * colW + 2, y + 5);
      });
      y += 7;
      doc.setFont("helvetica", "normal");
      doc.setTextColor(15, 23, 42);
      for (const item of section.items) {
        if (y > pageH - 20) { doc.addPage(); y = margin; }
        doc.text(String(item.label).substring(0, 30), margin + 2, y + 4);
        doc.text(String(item.count), margin + colW + 2, y + 4);
        doc.text(`${item.percentage.toFixed(1)}%`, margin + 2 * colW + 2, y + 4);
        y += 6;
      }
      doc.setFont("helvetica", "bold");
      doc.text("Total", margin + 2, y + 4);
      doc.text(String(section.total), margin + colW + 2, y + 4);
      doc.text("100,0%", margin + 2 * colW + 2, y + 4);
      y += 10;
    } else if (section.type === "comparison") {
      const colW = (pageW - 2 * margin) / 5;
      doc.setFillColor(...BLUE);
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(7);
      doc.setFont("helvetica", "bold");
      ["Indicador", "Actual", "Anterior", "Diferença", "Variação %"].forEach((h, i) => {
        doc.text(h, margin + i * colW + 2, y + 5);
      });
      y += 7;
      doc.setFont("helvetica", "normal");
      for (const item of section.items) {
        if (y > pageH - 20) { doc.addPage(); y = margin; }
        doc.setTextColor(15, 23, 42);
        doc.text(String(item.label).substring(0, 22), margin + 2, y + 4);
        doc.text(String(item.current), margin + colW + 2, y + 4);
        doc.text(String(item.previous), margin + 2 * colW + 2, y + 4);
        doc.text(`${item.diff >= 0 ? "+" : ""}${item.diff}`, margin + 3 * colW + 2, y + 4);
        doc.setTextColor(item.trend === "up" ? 22 : item.trend === "down" ? 185 : 100, item.trend === "up" ? 163 : item.trend === "down" ? 28 : 116, item.trend === "up" ? 74 : item.trend === "down" ? 28 : 139);
        doc.text(`${item.pct >= 0 ? "+" : ""}${item.pct.toFixed(1)}%`, margin + 4 * colW + 2, y + 4);
        y += 6;
      }
      y += 4;
    } else if (section.type === "insights") {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      for (let i = 0; i < section.items.length; i++) {
        if (y > pageH - 20) { doc.addPage(); y = margin; }
        doc.setTextColor(245, 158, 11);
        doc.setFont("helvetica", "bold");
        doc.text(`${i + 1}.`, margin, y + 4);
        doc.setTextColor(51, 65, 85);
        doc.setFont("helvetica", "normal");
        const lines = doc.splitTextToSize(section.items[i], pageW - 2 * margin - 8);
        doc.text(lines, margin + 6, y + 4);
        y += lines.length * 5 + 3;
      }
      y += 4;
    } else if (section.type === "chart") {
      // Chart subtitle/metadata
      if (section.subtitle) {
        doc.setTextColor(100, 116, 139);
        doc.setFontSize(8);
        doc.setFont("helvetica", "italic");
        doc.text(section.subtitle, margin, y);
        y += 5;
      }
      if (section.chartType === "bar") {
        const maxVal = Math.max(...section.data.map((d) => d.value), 1);
        const barH = 4;
        const labelW = 50;
        const barW = pageW - 2 * margin - labelW - 15;
        for (const item of section.data) {
          if (y > pageH - 20) { doc.addPage(); y = margin; }
          doc.setTextColor(100, 116, 139);
          doc.setFontSize(7);
          doc.setFont("helvetica", "normal");
          doc.text(String(item.name).substring(0, 28), margin, y + 4);
          const w = (item.value / maxVal) * barW;
          doc.setFillColor(...BLUE);
          doc.rect(margin + labelW, y, w, barH, "F");
          doc.setTextColor(15, 23, 42);
          doc.setFont("helvetica", "bold");
          doc.text(String(item.value), margin + labelW + w + 2, y + 4);
          y += barH + 3;
        }
      } else if (section.chartType === "line") {
        const maxVal = Math.max(...section.data.map((d) => d.value), 1);
        const chartX = margin;
        const chartY = y;
        const chartW = pageW - 2 * margin;
        const chartH = 80;
        for (let i = 0; i <= 5; i++) {
          const gy = chartY + (chartH / 5) * i;
          doc.setDrawColor(226, 232, 240);
          doc.setLineWidth(0.2);
          doc.line(chartX, gy, chartX + chartW, gy);
        }
        doc.setDrawColor(...BLUE);
        doc.setLineWidth(0.5);
        const step = chartW / Math.max(section.data.length - 1, 1);
        for (let i = 0; i < section.data.length - 1; i++) {
          const x1 = chartX + step * i;
          const y1 = chartY + chartH - (section.data[i].value / maxVal) * chartH;
          const x2 = chartX + step * (i + 1);
          const y2 = chartY + chartH - (section.data[i + 1].value / maxVal) * chartH;
          doc.line(x1, y1, x2, y2);
        }
        for (let i = 0; i < section.data.length; i++) {
          const x = chartX + step * i;
          const yVal = chartY + chartH - (section.data[i].value / maxVal) * chartH;
          doc.setFillColor(59, 130, 246);
          doc.circle(x, yVal, 1.2, "F");
          doc.setTextColor(100, 116, 139);
          doc.setFontSize(7);
          doc.text(String(section.data[i].name), x, chartY + chartH + 5, { align: "center" });
        }
        y = chartY + chartH + 10;
      } else if (section.chartType === "pie") {
        const total = section.data.reduce((s, d) => s + d.value, 0) || 1;
        const cx = margin + 30;
        const cy = y + 30;
        const r = 25;
        let angle = 0;
        const colors = [[33, 55, 115], [59, 130, 246], [245, 158, 11], [239, 68, 68], [34, 197, 94], [168, 85, 247]];
        section.data.forEach((item, i) => {
          const slice = (item.value / total) * 360;
          if (slice <= 0) return;
          doc.setFillColor(...colors[i % colors.length]);
          // Approximate arc with line segments (jsPDF v4 has no arc method)
          const startRad = (angle * Math.PI) / 180;
          const endRad = ((angle + slice) * Math.PI) / 180;
          const steps = Math.max(2, Math.ceil(slice / 5));
          doc.moveTo(cx, cy);
          for (let s = 0; s <= steps; s++) {
            const a = startRad + (endRad - startRad) * (s / steps);
            doc.lineTo(cx + r * Math.cos(a), cy + r * Math.sin(a));
          }
          doc.lineTo(cx, cy);
          doc.fill();
          angle += slice;
        });
        let ly = y;
        section.data.forEach((item, i) => {
          doc.setFillColor(...colors[i % colors.length]);
          doc.rect(margin + 70, ly, 4, 4, "F");
          doc.setTextColor(15, 23, 42);
          doc.setFontSize(7);
          doc.setFont("helvetica", "normal");
          doc.text(`${item.name}: ${item.value} (${((item.value / total) * 100).toFixed(1)}%)`, margin + 76, ly + 4);
          ly += 7;
        });
        y = Math.max(cy + r + 5, ly + 4);
      }
      // Font annotation
      doc.setTextColor(150, 150, 150);
      doc.setFontSize(6);
      doc.setFont("helvetica", "italic");
      doc.text(`Fonte: SIGMA · ${meta.periodLabel || ""}`, margin, y);
      y += 4;
    }
  }

  // ─── Methodology Page ───
  doc.addPage();
  y = margin;
  doc.setTextColor(...BLUE);
  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  doc.text(METHODOLOGY.title, margin, y);
  y += 8;
  doc.setDrawColor(...BLUE);
  doc.line(margin, y, pageW - margin, y);
  y += 6;
  for (const item of METHODOLOGY.items) {
    if (y > pageH - 25) { doc.addPage(); y = margin; }
    doc.setTextColor(...BLUE);
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    doc.text(item.indicator, margin, y);
    y += 5;
    doc.setTextColor(71, 85, 105);
    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    const lines = doc.splitTextToSize(item.definition, pageW - 2 * margin);
    doc.text(lines, margin, y);
    y += lines.length * 4 + 3;
  }

  // ─── Signature on last content page ───
  y += 10;
  if (y > pageH - 20) { doc.addPage(); y = margin; }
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
    doc.text("SIGMA-MECTS, SA — Relatório Confidencial", margin, pageH - 8);
    doc.text(`Página ${i}/${pageCount}`, pageW - margin, pageH - 8, { align: "right" });
  }

  doc.save(`SIGMA_${meta.reportType || "relatorio"}_${Date.now()}.pdf`);
}