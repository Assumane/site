/**
 * Identidade visual única e consistente para todos os relatórios do SIGMA.
 * Usada pelos exportadores (PDF/Excel/Word/PPT) e pelos componentes visuais.
 */
export const REPORT_BRAND = {
  name: "SIGMA-MECTS, SA",
  shortName: "SIGMA",
  org: "SIGMA-MECTS, SA",
  country: "Moçambique",
  primary: "213773", // azul corporativo
  primaryDark: "161269",
  primaryLight: "F5F7FA",
  accent: "3B82F6",
  success: "16A34A",
  warning: "F59E0B",
  danger: "EF4444",
  info: "8B5CF6",
  slate: "64748B",
  dark: "0F172A",
  light: "F8FAFC",
  border: "E2E8F0",
  white: "FFFFFF",
  confidential: "Documento Confidencial — SIGMA-MECTS, SA",
};

export const CHART_PALETTE = [
  "213773", "3B82F6", "F59E0B", "EF4444", "16A34A",
  "8B5CF6", "EC4899", "14B8A6", "F97316", "6366F1",
];

export const REPORT_FOOTER = "SIGMA-MECTS, SA — Relatório Confidencial";

/** Formata um número com separadores pt-PT */
export function fmtNum(n) {
  if (n === undefined || n === null) return "—";
  if (typeof n !== "number") return String(n);
  return n.toLocaleString("pt-PT", { maximumFractionDigits: 1 });
}

/** Formata uma percentagem com 1 casa decimal */
export function fmtPct(n) {
  if (n === undefined || n === null || isNaN(n)) return "—";
  return `${n.toFixed(1)}%`;
}

/** Formata variação com sinal */
export function fmtVariation(variation) {
  if (!variation) return "";
  const sign = variation.diff >= 0 ? "+" : "";
  return `${sign}${variation.diff} (${sign}${variation.pct.toFixed(1)}%)`;
}