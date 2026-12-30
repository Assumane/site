/**
 * PDF generator for multi-item quotations — professional document with
 * company header, supplier info, items table, grand total, and terms.
 */
import { jsPDF } from "jspdf";
import { base44 } from "@/api/base44Client";

const COMPANY = "SIGMA-MECTS, SA";
const SYSTEM = "SIGMA-MECTS, SA";

function fmtMoney(v) {
  return new Intl.NumberFormat("pt-PT", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v || 0);
}

function fmtDate(iso) {
  if (!iso) return "—";
  try { return new Date(iso).toLocaleDateString("pt-PT"); } catch { return "—"; }
}

/**
 * Gera o documento PDF da cotação. Retorna o objeto jsPDF.
 * @param {object} rfq - cotação com items já parseados (array)
 */
export function generateQuotationPDF(rfq) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageW = 210;
  const pageH = 297;
  const margin = 15;
  let y = 0;

  // ── Header bar ──
  doc.setFillColor(33, 55, 115);
  doc.rect(0, 0, pageW, 28, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.setFont("helvetica", "bold");
  doc.text(SYSTEM, margin, 13);
  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  doc.text("Solicitação de Cotação", margin, 20);
  doc.setFontSize(13);
  doc.setFont("helvetica", "bold");
  doc.text(rfq.rfq_number || "—", pageW - margin, 13, { align: "right" });
  doc.setFontSize(8);
  doc.setFont("helvetica", "normal");
  doc.text(`Data: ${fmtDate(rfq.sent_date || new Date().toISOString())}`, pageW - margin, 20, { align: "right" });

  y = 36;

  // ── Quotation title ──
  if (rfq.title) {
    doc.setTextColor(15, 23, 42);
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.text(rfq.title, margin, y);
    y += 7;
  }

  // ── Info grid (2 columns) ──
  const infoLeft = [
    ["Fornecedor:", rfq.supplier || "—"],
    ["E-mail:", rfq.supplier_email || "—"],
    ["Departamento:", rfq.department || "—"],
  ];
  const infoRight = [
    ["Responsável:", rfq.requested_by_name || "—"],
    ["Prazo de resposta:", fmtDate(rfq.deadline) !== "—" ? fmtDate(rfq.deadline) : "—"],
    ["Data de criação:", fmtDate(rfq.created_date)],
  ];

  doc.setFontSize(8);
  infoLeft.forEach(([label, val], i) => {
    doc.setFont("helvetica", "bold");
    doc.setTextColor(100, 116, 139);
    doc.text(label, margin, y + i * 5);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(15, 23, 42);
    doc.text(String(val).substring(0, 60), margin + 28, y + i * 5);
  });
  infoRight.forEach(([label, val], i) => {
    const x = pageW / 2;
    doc.setFont("helvetica", "bold");
    doc.setTextColor(100, 116, 139);
    doc.text(label, x, y + i * 5);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(15, 23, 42);
    doc.text(String(val).substring(0, 50), x + 28, y + i * 5);
  });
  y += infoLeft.length * 5 + 4;

  // ── Items table ──
  const items = Array.isArray(rfq.items) ? rfq.items : [];
  // Nº, Código, Descrição, Especificação, Qtd, Un, Preço Unit. (a preencher), Total (a preencher)
  const colW = [8, 18, 40, 35, 14, 10, 30, 30];
  const headers = ["Nº", "Código", "Descrição", "Especificação", "Qtd", "Un", "Preço Unit.", "Total (MZN)"];
  const tableW = colW.reduce((a, b) => a + b, 0);

  // Header row
  doc.setFillColor(33, 55, 115);
  doc.rect(margin, y, tableW, 9, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(7);
  doc.setFont("helvetica", "bold");
  let x = margin;
  headers.forEach((h, i) => {
    doc.text(h, x + 1.5, y + 6);
    x += colW[i];
  });
  y += 9;

  // Item rows
  doc.setFont("helvetica", "normal");
  doc.setTextColor(15, 23, 42);
  items.forEach((item, idx) => {
    if (y > pageH - 35) {
      doc.addPage();
      y = margin;
    }
    const rowH = 7;
    if (idx % 2 === 0) {
      doc.setFillColor(248, 250, 252);
      doc.rect(margin, y, tableW, rowH, "F");
    }
    x = margin;
    doc.setFontSize(7);
    doc.text(String(item.item_no || idx + 1), x + 1.5, y + 4.5);
    x += colW[0];
    doc.setFont("helvetica", "bold");
    doc.text(String(item.code || "").substring(0, 16), x + 1.5, y + 4.5);
    doc.setFont("helvetica", "normal");
    x += colW[1];
    const descLines = doc.splitTextToSize(String(item.description || "").substring(0, 100), colW[2] - 3);
    doc.text(descLines[0] || "", x + 1.5, y + 4.5);
    x += colW[2];
    const specLines = doc.splitTextToSize(String(item.tech_spec || "").substring(0, 90), colW[3] - 3);
    doc.text(specLines[0] || "", x + 1.5, y + 4.5);
    x += colW[3];
    doc.text(String(item.quantity || 0), x + 1.5, y + 4.5);
    x += colW[4];
    doc.text(String(item.unit || "un"), x + 1.5, y + 4.5);
    x += colW[5];
    // Preço unitário — a preencher pelo fornecedor
    const priceEmpty = item.unit_price === "" || item.unit_price === null || item.unit_price === undefined;
    doc.setTextColor(priceEmpty ? 150 : 15, priceEmpty ? 150 : 23, priceEmpty ? 150 : 42);
    doc.setFont("helvetica", "italic");
    doc.text(priceEmpty ? "A preencher" : fmtMoney(item.unit_price), x + 1.5, y + 4.5);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(15, 23, 42);
    x += colW[6];
    // Total — a preencher pelo fornecedor
    const totalEmpty = priceEmpty;
    doc.setTextColor(totalEmpty ? 150 : 15, totalEmpty ? 150 : 23, totalEmpty ? 150 : 42);
    doc.setFont("helvetica", "italic");
    doc.text(totalEmpty ? "A preencher" : fmtMoney((item.quantity || 0) * (item.unit_price || 0)), x + 1.5, y + 4.5);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(15, 23, 42);
    y += rowH;
  });

  // ── Grand total (apenas se houver preços preenchidos) ──
  y += 3;
  const grandTotal = items.reduce((s, it) => s + (it.quantity || 0) * (parseFloat(it.unit_price) || 0), 0);
  const anyPriceFilled = items.some(it => it.unit_price !== "" && it.unit_price !== null && it.unit_price !== undefined);
  const totalW = 45;
  doc.setFillColor(33, 55, 115);
  doc.rect(pageW - margin - totalW, y, totalW, 9, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("TOTAL GERAL", pageW - margin - totalW + 2, y + 6);
  doc.text(anyPriceFilled ? fmtMoney(grandTotal) + " MZN" : "A preencher", pageW - margin - 2, y + 6, { align: "right" });
  y += 16;

  // ── Notes ──
  if (rfq.notes) {
    if (y > pageH - 30) { doc.addPage(); y = margin; }
    doc.setTextColor(100, 116, 139);
    doc.setFontSize(8);
    doc.setFont("helvetica", "bold");
    doc.text("Observações:", margin, y);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(51, 65, 85);
    const noteLines = doc.splitTextToSize(rfq.notes, pageW - 2 * margin);
    doc.text(noteLines, margin, y + 5);
    y += noteLines.length * 4 + 6;
  }

  // ── Terms ──
  if (y > pageH - 35) { doc.addPage(); y = margin; }
  y += 4;
  doc.setDrawColor(200, 200, 200);
  doc.setLineWidth(0.3);
  doc.line(margin, y, pageW - margin, y);
  y += 5;
  doc.setTextColor(100, 116, 139);
  doc.setFontSize(7);
  doc.setFont("helvetica", "normal");
  const terms = [
    "1. Solicita-se a cotação de todos os itens acima discriminados.",
    "2. A proposta deve incluir preços unitários, prazos de entrega e condições de pagamento.",
    "3. A resposta deve ser enviada até a data limite indicada.",
    "4. Esta cotação não constitui compromisso de compra.",
  ];
  terms.forEach(t => {
    doc.text(t, margin, y);
    y += 4;
  });

  // ── Signature area ──
  y += 8;
  if (y > pageH - 25) { doc.addPage(); y = margin; }
  doc.setDrawColor(150, 150, 150);
  doc.setLineWidth(0.3);
  doc.line(margin, y, margin + 60, y);
  doc.line(pageW - margin - 60, y, pageW - margin, y);
  doc.setTextColor(100, 116, 139);
  doc.setFontSize(7);
  doc.text("Responsável SIGMA-MECTS, SA", margin, y + 4);
  doc.text("Fornecedor", pageW - margin - 60, y + 4);

  // ── Footer on all pages ──
  const pageCount = doc.internal.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setTextColor(150, 150, 150);
    doc.setFontSize(7);
    doc.setFont("helvetica", "normal");
    doc.text(`${SYSTEM} — Documento Confidencial`, margin, pageH - 8);
    doc.text(`Página ${i}/${pageCount}`, pageW - margin, pageH - 8, { align: "right" });
  }

  return doc;
}

/**
 * Faz download do PDF da cotação.
 */
export function downloadQuotationPDF(rfq) {
  const doc = generateQuotationPDF(rfq);
  doc.save(`Cotacao_${rfq.rfq_number || "sem_numero"}.pdf`);
}

/**
 * Gera o PDF, faz upload para storage público e retorna a file_url.
 */
export async function uploadQuotationPDF(rfq) {
  const doc = generateQuotationPDF(rfq);
  const blob = doc.output("blob");
  const file = new File([blob], `Cotacao_${rfq.rfq_number || "sem_numero"}.pdf`, { type: "application/pdf" });
  const { file_url } = await base44.integrations.Core.UploadPublicFile({ file });
  return file_url;
}