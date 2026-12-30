import { format, startOfMonth, endOfMonth, isWithinInterval } from "date-fns";
import { pt } from "date-fns/locale";
import { escapeHtml } from "@/lib/escapeHtml";

/**
 * Generates a monthly maintenance + parts consumption report PDF.
 * All entity-derived values are HTML-escaped before interpolation to prevent
 * stored XSS via document.write into an about:blank iframe (same origin).
 */
export function generateMonthlyReportPDF({ month, year, corridor, technician, equipment, movements, parts, technicians }) {
  const generatedAt = format(new Date(), "dd/MM/yyyy HH:mm");
  const monthLabel = format(new Date(year, month - 1, 1), "MMMM 'de' yyyy", { locale: pt });
  const monthStart = startOfMonth(new Date(year, month - 1, 1));
  const monthEnd   = endOfMonth(new Date(year, month - 1, 1));

  const inPeriod = (dateStr) => {
    if (!dateStr) return false;
    try { return isWithinInterval(new Date(dateStr), { start: monthStart, end: monthEnd }); }
    catch { return false; }
  };

  // Filter equipment repaired in period
  let repaired = equipment.filter(eq => eq.repair_date && inPeriod(eq.repair_date));
  if (corridor && corridor !== "all") repaired = repaired.filter(eq => eq.corridor === corridor);
  if (technician && technician !== "all") repaired = repaired.filter(eq => eq.created_by === technician);

  // Filter movements (saída = consumption) in period
  let partMovements = movements.filter(mv => mv.movement_type === "saida" && inPeriod(mv.date));
  if (corridor && corridor !== "all") {
    const corridorPartIds = parts.filter(p => p.corridor === corridor).map(p => p.id);
    partMovements = partMovements.filter(mv => corridorPartIds.includes(mv.part_id));
  }

  // Aggregations
  const byType = { Granel: 0, Contentor: 0, Combustivel: 0, Outro: 0 };
  repaired.forEach(eq => {
    const t = eq.seal_type || "Outro";
    byType[t] = (byType[t] || 0) + 1;
  });

  const byCorridor = {};
  repaired.forEach(eq => {
    const c = eq.corridor || "—";
    byCorridor[c] = (byCorridor[c] || 0) + 1;
  });

  // Parts consumption
  const partConsumption = {};
  partMovements.forEach(mv => {
    const p = parts.find(x => x.id === mv.part_id);
    if (!p) return;
    if (!partConsumption[p.id]) partConsumption[p.id] = { name: p.name, code: p.code, qty: 0, cost: 0 };
    partConsumption[p.id].qty += mv.quantity || 0;
    partConsumption[p.id].cost += (mv.cost || 0);
  });
  const partRows = Object.values(partConsumption).sort((a, b) => b.qty - a.qty);
  const totalCost = partRows.reduce((s, r) => s + r.cost, 0);
  const totalPartsQty = partRows.reduce((s, r) => s + r.qty, 0);

  // Damage type breakdown
  const byDamage = {};
  repaired.forEach(eq => {
    const d = eq.damage_type || "outro";
    byDamage[d] = (byDamage[d] || 0) + 1;
  });

  const DAMAGE_LABELS = {
    "cabo-rebentado": "Cabo Rebentado",
    "falta-posicionamento-geografico": "Sem GPS",
    "problema-leds": "Problema LEDs",
    "bateria-danificada": "Bateria Danificada",
    "ponta-fixa-movel-danificada": "Ponta Fixa/Móvel",
    "placa-simcard-danificada": "SIM Card",
    "selo-extraviado": "Extraviado",
    "outro": "Outro",
  };

  // Sample repaired items table (max 30)
  const repairedSample = repaired.slice(0, 30);

  const filterLabel = [
    corridor && corridor !== "all" ? `Corredor: ${corridor}` : "Todos os Corredores",
    technician && technician !== "all" ? `Técnico: ${technicians.find(t => t.corporate_email === technician)?.name || technician}` : "Todos os Técnicos",
  ].join(" · ");

  const html = `<!DOCTYPE html>
<html lang="pt">
<head>
  <meta charset="UTF-8"/>
  <title>Relatório Mensal — ${escapeHtml(monthLabel)}</title>
  <style>
    * { margin:0; padding:0; box-sizing:border-box; }
    body { font-family: Arial, sans-serif; color: #1e293b; background:#fff; padding:36px; position:relative; font-size:12px; }
    .watermark-logo {
      position:fixed; top:50%; left:50%;
      transform:translate(-50%,-50%) rotate(-30deg);
      opacity:0.04; pointer-events:none; z-index:0; text-align:center;
    }
    .wm-title { font-size:120px; font-weight:900; color:#1e40af; letter-spacing:8px; }
    .wm-sub   { font-size:24px;  font-weight:700; color:#1e40af; letter-spacing:4px; margin-top:8px; }
    body > * { position:relative; z-index:1; }

    /* Header */
    .header { display:flex; justify-content:space-between; align-items:flex-start; border-bottom:3px solid #1e40af; padding-bottom:18px; margin-bottom:24px; }
    .brand-title { font-size:22px; font-weight:900; color:#1e40af; letter-spacing:1px; }
    .brand-sub   { font-size:10px; color:#64748b; margin-top:3px; }
    .doc-meta    { text-align:right; }
    .doc-title   { font-size:16px; font-weight:800; color:#1e40af; }
    .doc-sub     { font-size:10px; color:#64748b; margin-top:3px; }

    /* Sections */
    .section       { margin-bottom:20px; }
    .section-title { font-size:9px; font-weight:700; text-transform:uppercase; letter-spacing:1.5px; color:#64748b; border-bottom:1px solid #e2e8f0; padding-bottom:5px; margin-bottom:10px; }

    /* KPI row */
    .kpi-row  { display:grid; grid-template-columns:repeat(4,1fr); gap:10px; margin-bottom:20px; }
    .kpi-card { background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:12px 14px; }
    .kpi-val  { font-size:26px; font-weight:800; color:#1e40af; }
    .kpi-lbl  { font-size:9px; color:#64748b; margin-top:2px; text-transform:uppercase; letter-spacing:0.5px; }

    /* Distribution cards */
    .dist-row  { display:grid; grid-template-columns:1fr 1fr; gap:12px; margin-bottom:20px; }
    .dist-card { background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:12px 14px; }
    .dist-row-item { display:flex; justify-content:space-between; align-items:center; padding:4px 0; border-bottom:1px solid #f1f5f9; }
    .dist-row-item:last-child { border-bottom:none; }
    .dist-label { font-size:11px; color:#475569; }
    .dist-value { font-size:12px; font-weight:700; color:#1e293b; }
    .dist-bar-wrap { background:#e2e8f0; border-radius:4px; height:5px; margin-top:3px; }
    .dist-bar { background:#3b82f6; border-radius:4px; height:5px; }

    /* Table */
    table { width:100%; border-collapse:collapse; font-size:10px; }
    thead tr { background:#1e40af; color:#fff; }
    thead th { text-align:left; padding:7px 10px; font-weight:700; font-size:9px; text-transform:uppercase; letter-spacing:0.5px; }
    tbody tr:nth-child(even) { background:#f8fafc; }
    tbody td { padding:6px 10px; color:#334155; border-bottom:1px solid #f1f5f9; }
    tfoot tr { background:#eff6ff; }
    tfoot td { padding:7px 10px; font-weight:700; color:#1e40af; }

    /* Footer */
    .footer { margin-top:30px; text-align:center; font-size:9px; color:#94a3b8; border-top:1px solid #e2e8f0; padding-top:10px; }

    /* filter banner */
    .filter-banner { background:#eff6ff; border:1px solid #bfdbfe; border-radius:6px; padding:8px 14px; font-size:10px; color:#1d4ed8; margin-bottom:18px; }

    @media print { body { padding:20px; } .no-print { display:none!important; } }
  </style>
</head>
<body>
  <div class="watermark-logo">
    <div class="wm-title">SIGMA-MECTS</div>
    <div class="wm-sub">GESTÃO DE MANUTENÇÃO</div>
  </div>

  <!-- Header -->
  <div class="header">
    <div>
      <div class="brand-title">SIGMA-MECTS</div>
      <div class="brand-sub">Sistema de Gestão de Manutenção</div>
      <div class="brand-sub">Relatório Mensal de Reparações e Consumo</div>
    </div>
    <div class="doc-meta">
      <div class="doc-title">Relatório Mensal</div>
      <div class="doc-sub">${escapeHtml(monthLabel)}</div>
      <div class="doc-sub" style="margin-top:4px">Gerado: ${escapeHtml(generatedAt)}</div>
    </div>
  </div>

  <!-- Filter banner -->
  <div class="filter-banner">📋 Filtros aplicados: ${escapeHtml(filterLabel)}</div>

  <!-- KPIs -->
  <div class="kpi-row">
    <div class="kpi-card">
      <div class="kpi-val">${repaired.length}</div>
      <div class="kpi-lbl">Selos Reparados</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-val">${totalPartsQty}</div>
      <div class="kpi-lbl">Consumíveis Usados</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-val">${partRows.length}</div>
      <div class="kpi-lbl">Tipos de Peças</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-val">${totalCost > 0 ? totalCost.toFixed(0) + " MZN" : "—"}</div>
      <div class="kpi-lbl">Custo Total Consumo</div>
    </div>
  </div>

  <!-- Distribution -->
  <div class="dist-row">
    <!-- By type -->
    <div class="dist-card">
      <div class="section-title">Por Tipo de Selo</div>
      ${Object.entries(byType).filter(([,v]) => v > 0).map(([type, count]) => {
        const pct = repaired.length > 0 ? Math.round((count / repaired.length) * 100) : 0;
        return `<div class="dist-row-item">
          <span class="dist-label">${escapeHtml(type)}</span>
          <span class="dist-value">${count} (${pct}%)</span>
        </div>
        <div class="dist-bar-wrap"><div class="dist-bar" style="width:${pct}%"></div></div>`;
      }).join("") || "<p style='color:#94a3b8;font-size:10px'>Sem dados</p>"}
    </div>
    <!-- By damage -->
    <div class="dist-card">
      <div class="section-title">Por Tipo de Avaria</div>
      ${Object.entries(byDamage).sort((a,b)=>b[1]-a[1]).slice(0,5).map(([dmg, count]) => {
        const pct = repaired.length > 0 ? Math.round((count / repaired.length) * 100) : 0;
        return `<div class="dist-row-item">
          <span class="dist-label">${escapeHtml(DAMAGE_LABELS[dmg] || dmg)}</span>
          <span class="dist-value">${count} (${pct}%)</span>
        </div>
        <div class="dist-bar-wrap"><div class="dist-bar" style="width:${pct}%;background:#f59e0b"></div></div>`;
      }).join("") || "<p style='color:#94a3b8;font-size:10px'>Sem dados</p>"}
    </div>
  </div>

  <!-- Corredor breakdown -->
  ${Object.keys(byCorridor).length > 0 ? `
  <div class="section">
    <div class="section-title">Reparações por Corredor</div>
    <table>
      <thead><tr><th>Corredor</th><th>Reparações</th><th>% do Total</th></tr></thead>
      <tbody>
        ${Object.entries(byCorridor).sort((a,b)=>b[1]-a[1]).map(([c,n]) => `
          <tr>
            <td><strong>${escapeHtml(c)}</strong></td>
            <td>${n}</td>
            <td>${repaired.length > 0 ? Math.round((n/repaired.length)*100) : 0}%</td>
          </tr>
        `).join("")}
      </tbody>
    </table>
  </div>` : ""}

  <!-- Parts consumption table -->
  ${partRows.length > 0 ? `
  <div class="section">
    <div class="section-title">Consumo de Peças e Consumíveis</div>
    <table>
      <thead>
        <tr>
          <th>Peça / Consumível</th>
          <th>Código</th>
          <th style="text-align:center">Qty Usada</th>
          <th style="text-align:right">Custo Total</th>
        </tr>
      </thead>
      <tbody>
        ${partRows.map(r => `
          <tr>
            <td>${escapeHtml(r.name)}</td>
            <td style="font-family:monospace">${escapeHtml(r.code)}</td>
            <td style="text-align:center;font-weight:700">${r.qty}</td>
            <td style="text-align:right">${r.cost > 0 ? r.cost.toFixed(2) + " MZN" : "—"}</td>
          </tr>
        `).join("")}
      </tbody>
      <tfoot>
        <tr>
          <td colspan="2"><strong>TOTAL</strong></td>
          <td style="text-align:center"><strong>${totalPartsQty}</strong></td>
          <td style="text-align:right"><strong>${totalCost > 0 ? totalCost.toFixed(2) + " MZN" : "—"}</strong></td>
        </tr>
      </tfoot>
    </table>
  </div>` : `<div class="section"><div class="section-title">Consumo de Peças</div><p style="color:#94a3b8;font-size:11px;padding:10px 0">Nenhum consumo registado neste período.</p></div>`}

  <!-- Repaired seals list -->
  ${repairedSample.length > 0 ? `
  <div class="section">
    <div class="section-title">Selos Reparados (${repaired.length > 30 ? "primeiros 30 de " + repaired.length : repaired.length})</div>
    <table>
      <thead>
        <tr>
          <th>Nº Equipamento</th>
          <th>Tipo</th>
          <th>Corredor</th>
          <th>Avaria</th>
          <th>Data Reparação</th>
        </tr>
      </thead>
      <tbody>
        ${repairedSample.map(eq => `
          <tr>
            <td style="font-family:monospace;font-weight:600">${escapeHtml(eq.equipment_number || "—")}</td>
            <td>${escapeHtml(eq.seal_type || "—")}</td>
            <td>${escapeHtml(eq.corridor || "—")}</td>
            <td>${escapeHtml(DAMAGE_LABELS[eq.damage_type] || eq.damage_type || "—")}</td>
            <td>${eq.repair_date ? format(new Date(eq.repair_date), "dd/MM/yyyy") : "—"}</td>
          </tr>
        `).join("")}
      </tbody>
    </table>
  </div>` : ""}

  <div class="footer">
    SIGMA-MECTS, SA · Sistema Integrado de Gestão e Manutenção · Relatório Mensal · ${escapeHtml(monthLabel)} · Gerado: ${escapeHtml(generatedAt)}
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
  }, 600);
}