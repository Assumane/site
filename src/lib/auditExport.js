import { logExport } from "./auditTracker";

function download(content, filename, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

const HEADERS = ["Data/Hora","Utilizador","Email","Perfil","IP","Cidade","País","Dispositivo","Browser","SO","Página","Módulo","Ação","Registo","Duração(ms)"];

function row(l) {
  return [l.timestamp||"",l.user_name||"",l.user_email||"",l.user_role||"",l.ip_address||"",l.city||"",l.country||"",l.device||"",l.browser||"",l.os||"",l.page||"",l.module||"",l.action||"",l.record_name||"",l.duration_ms||0];
}

export function exportLogsCSV(logs) {
  const csv = [HEADERS, ...logs.map(row)].map(r => r.map(c => `"${String(c).replace(/"/g,'""')}"`).join(",")).join("\n");
  download("\uFEFF" + csv, "audit_logs.csv", "text/csv;charset=utf-8");
  logExport("csv", "AuditLog", logs.length);
}

export function exportLogsExcel(logs) {
  const th = HEADERS.map(h => `<th>${h}</th>`).join("");
  const trs = logs.map(l => `<tr>${row(l).map(c => `<td>${String(c).replace(/</g,"&lt;")}</td>`).join("")}</tr>`).join("");
  download(`<table border="1"><thead><tr>${th}</tr></thead><tbody>${trs}</tbody></table>`, "audit_logs.xls", "application/vnd.ms-excel");
  logExport("excel", "AuditLog", logs.length);
}

export async function exportLogsPDF(logs) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF();
  doc.setFontSize(14); doc.text("Centro de Auditoria - Logs", 14, 20);
  doc.setFontSize(8);
  doc.text(`Exportado em: ${new Date().toLocaleString("pt-PT")}`, 14, 26);
  doc.text(`Total: ${logs.length} registos`, 14, 30);
  let y = 40;
  logs.slice(0, 100).forEach(l => {
    if (y > 280) { doc.addPage(); y = 20; }
    doc.text(`${(l.timestamp||"").substring(0,16)} | ${(l.user_name||"").substring(0,18)} | ${(l.action||"").substring(0,12)} | ${(l.module||"").substring(0,14)} | ${(l.record_name||"").substring(0,20)}`, 14, y);
    y += 5;
  });
  doc.save("audit_logs.pdf");
  logExport("pdf", "AuditLog", logs.length);
}