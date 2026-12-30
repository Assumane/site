import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { escapeHtml } from "@/lib/escapeHtml";

function generateGuideId() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `GR-${y}${m}${d}-${rand}`;
}

export function generateShipmentPDF(delivery, supervisor, createdBy, allEquipment = []) {
  const sealList = (delivery.equipment_numbers || "")
    .split(",")
    .map(s => s.trim())
    .filter(Boolean);

  // Match seals to equipment records for breakdown
  const sealDetails = sealList.map(num => {
    const eq = allEquipment.find(e => e.equipment_number === num);
    return { num, supplier: eq?.supplier || "—", seal_type: eq?.seal_type || "—" };
  });

  // Group by type + supplier
  const grouped = {};
  for (const s of sealDetails) {
    const key = `${s.seal_type}||${s.supplier}`;
    if (!grouped[key]) grouped[key] = { seal_type: s.seal_type, supplier: s.supplier, count: 0, items: [] };
    grouped[key].count++;
    grouped[key].items.push(s.num);
  }
  const groupedRows = Object.values(grouped);

  const guideId = generateGuideId();
  const dateStr = delivery.delivery_date
    ? format(new Date(delivery.delivery_date), "dd 'de' MMMM 'de' yyyy", { locale: ptBR })
    : "—";
  const createdDateStr = format(new Date(), "dd/MM/yyyy HH:mm");

  const html = `<!DOCTYPE html>
<html lang="pt">
<head>
  <meta charset="UTF-8"/>
  <title>${escapeHtml(guideId)}</title>
  <style>
    * { margin:0; padding:0; box-sizing:border-box; }
    body { font-family: Arial, sans-serif; color: #1a1a2e; background: #fff; padding: 40px; position: relative; }
    .watermark-logo {
      position: fixed; top: 50%; left: 50%;
      transform: translate(-50%, -50%) rotate(-30deg);
      opacity: 0.04; pointer-events: none; z-index: 0; text-align: center;
    }
    .watermark-logo .wm-title { font-size: 110px; font-weight: 900; color: #1e40af; letter-spacing: 8px; }
    .watermark-logo .wm-sub { font-size: 22px; font-weight: 700; color: #1e40af; letter-spacing: 4px; margin-top: 8px; }
    body > * { position: relative; z-index: 1; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 3px solid #1e40af; padding-bottom: 20px; margin-bottom: 28px; }
    .brand-title { font-size: 20px; font-weight: 800; color: #1e40af; letter-spacing: 1px; }
    .brand-sub { font-size: 11px; color: #64748b; }
    .doc-info { text-align: right; }
    .guide-id { font-size: 22px; font-weight: 900; color: #1e40af; font-family: monospace; letter-spacing: 2px; }
    .doc-date { font-size: 11px; color: #64748b; margin-top: 4px; }
    .section { margin-bottom: 22px; }
    .section-title { font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 1.5px; color: #64748b; border-bottom: 1px solid #e2e8f0; padding-bottom: 6px; margin-bottom: 12px; }
    .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
    .field { margin-bottom: 10px; }
    .field label { font-size: 10px; text-transform: uppercase; color: #94a3b8; letter-spacing: 0.8px; display: block; margin-bottom: 3px; }
    .field value { font-size: 13px; font-weight: 600; color: #1e293b; display: block; }
    .badge { display: inline-block; padding: 2px 10px; border-radius: 999px; font-size: 11px; font-weight: 700; }
    .badge-blue { background: #dbeafe; color: #1d4ed8; }
    .badge-green { background: #d1fae5; color: #065f46; }
    .badge-amber { background: #fef3c7; color: #92400e; }
    /* Breakdown table */
    .breakdown-table { width: 100%; border-collapse: collapse; margin-bottom: 12px; }
    .breakdown-table th { background: #f1f5f9; font-size: 10px; text-transform: uppercase; color: #475569; letter-spacing: 0.8px; padding: 8px 12px; text-align: left; border-bottom: 2px solid #e2e8f0; }
    .breakdown-table td { padding: 8px 12px; font-size: 12px; color: #1e293b; border-bottom: 1px solid #f1f5f9; }
    .breakdown-table tr:last-child td { border-bottom: none; }
    .breakdown-table .total-row td { font-weight: 700; background: #f0f9ff; color: #0369a1; border-top: 2px solid #bae6fd; }
    /* Seal grid */
    .seal-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
    .seal-item { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 6px 8px; font-size: 11px; font-family: monospace; font-weight: 600; color: #1e293b; text-align: center; }
    .total-row-standalone { background: #f0f9ff; border: 1px solid #bae6fd; border-radius: 8px; padding: 12px 16px; margin-top: 12px; display: flex; justify-content: space-between; align-items: center; }
    .total-label { font-size: 12px; color: #0369a1; font-weight: 600; }
    .total-value { font-size: 24px; font-weight: 800; color: #0369a1; }
    .signatures { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; margin-top: 40px; }
    .sig-box { border-top: 2px solid #334155; padding-top: 10px; }
    .sig-label { font-size: 10px; text-transform: uppercase; color: #94a3b8; letter-spacing: 0.8px; }
    .sig-name { font-size: 12px; font-weight: 600; color: #1e293b; margin-top: 4px; }
    .footer { margin-top: 40px; text-align: center; font-size: 10px; color: #94a3b8; border-top: 1px solid #e2e8f0; padding-top: 12px; }
    .watermark-doc { font-size: 10px; background: #f0fdf4; border: 1px solid #bbf7d0; color: #15803d; border-radius: 6px; padding: 8px 12px; margin-bottom: 20px; }
    @media print { body { padding: 20px; } }
  </style>
</head>
<body>
  <div class="watermark-logo">
    <div class="wm-title">SIGMA-MECTS</div>
    <div class="wm-sub">GESTÃO DE MANUTENÇÃO</div>
  </div>

  <div class="header">
    <div class="brand">
      <div class="brand-title">SIGMA-MECTS</div>
      <div class="brand-sub">Sistema de Gestão de Manutenção</div>
      <div class="brand-sub">Guia de Remessa Digital</div>
    </div>
    <div class="doc-info">
      <div class="guide-id">${escapeHtml(guideId)}</div>
      <div class="doc-date">Emitido em: ${escapeHtml(createdDateStr)}</div>
      <div style="margin-top:8px">
        <span class="badge badge-${delivery.status === 'entregue' ? 'green' : delivery.status === 'aprovado' ? 'blue' : 'amber'}">
          ${escapeHtml(delivery.status?.toUpperCase() || 'PENDENTE')}
        </span>
      </div>
    </div>
  </div>

  <div class="watermark-doc">✓ Guia de Remessa gerada automaticamente pelo SIGMA-MECTS — ID: ${escapeHtml(guideId)}</div>

  <div class="section">
    <div class="section-title">Informações da Entrega</div>
    <div class="grid-2">
      <div class="field"><label>Data de Entrega</label><value>${escapeHtml(dateStr)}</value></div>
      <div class="field"><label>Corredor de Destino</label><value>${escapeHtml(delivery.corridor || "—")}</value></div>
      <div class="field"><label>Site / Local</label><value>${escapeHtml(delivery.site || "—")}</value></div>
      <div class="field"><label>Total de Selos</label><value>${sealList.length} unidade(s)</value></div>
    </div>
  </div>

  <div class="section">
    <div class="section-title">Responsável pelo Envio</div>
    <div class="field"><label>Responsável (Manutenção)</label><value>${escapeHtml(createdBy || "—")}</value></div>
    ${supervisor ? `<div class="field"><label>Supervisor de Destino</label><value>${escapeHtml(supervisor.name)} — ${escapeHtml(supervisor.corridor)}</value></div>` : ""}
  </div>

  <div class="section">
    <div class="section-title">Resumo por Tipo de Selo e Fabricante</div>
    <table class="breakdown-table">
      <thead>
        <tr>
          <th>Tipo de Selo</th>
          <th>Fabricante</th>
          <th style="text-align:right">Quantidade</th>
        </tr>
      </thead>
      <tbody>
        ${groupedRows.map(g => `
          <tr>
            <td>${escapeHtml(g.seal_type)}</td>
            <td>${escapeHtml(g.supplier)}</td>
            <td style="text-align:right; font-family:monospace; font-weight:700">${g.count}</td>
          </tr>
        `).join("")}
        <tr class="total-row">
          <td colspan="2">TOTAL GERAL</td>
          <td style="text-align:right; font-size:16px">${sealList.length}</td>
        </tr>
      </tbody>
    </table>
  </div>

  <div class="section">
    <div class="section-title">Lista de Selos (${sealList.length} unidade(s))</div>
    <div class="seal-grid">
      ${sealList.map(s => `<div class="seal-item">${escapeHtml(s)}</div>`).join("")}
    </div>
  </div>

  ${delivery.notes ? `
  <div class="section">
    <div class="section-title">Observações</div>
    <p style="font-size:13px; color:#334155; line-height:1.6">${escapeHtml(delivery.notes)}</p>
  </div>` : ""}

  <div class="signatures">
    <div class="sig-box">
      <div class="sig-label">Entregue por (Manutenção)</div>
      <div class="sig-name">${escapeHtml(createdBy || "___________________")}</div>
      <div style="margin-top:30px; border-top:1px dashed #cbd5e1;"></div>
      <div style="font-size:10px; color:#94a3b8; margin-top:4px">Assinatura e Data</div>
    </div>
    <div class="sig-box">
      <div class="sig-label">Recebido por (Operações)</div>
      <div class="sig-name">___________________</div>
      <div style="margin-top:30px; border-top:1px dashed #cbd5e1;"></div>
      <div style="font-size:10px; color:#94a3b8; margin-top:4px">Assinatura e Data</div>
    </div>
  </div>

  <div class="footer">
    SIGMA-MECTS, SA · Sistema Integrado de Gestão e Manutenção · ${escapeHtml(guideId)} · ${escapeHtml(createdDateStr)}
  </div>
</body>
</html>`;

  const iframe = document.createElement("iframe");
  iframe.style.cssText = "position:fixed;top:-9999px;left:-9999px;width:0;height:0;border:0;";
  document.body.appendChild(iframe);
  iframe.contentDocument.write(html);
  iframe.contentDocument.close();
  setTimeout(() => {
    iframe.contentWindow.focus();
    iframe.contentWindow.print();
    setTimeout(() => document.body.removeChild(iframe), 2000);
  }, 500);
}