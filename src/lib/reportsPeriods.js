/**
 * Period definitions and comparison logic for the Reports Center.
 * Each period has a label, a function to compute [start, end] for the
 * current period, and a function to compute the equivalent previous period.
 */

export const PERIOD_OPTIONS = [
  { value: "today", label: "Hoje" },
  { value: "7d", label: "Últimos 7 dias" },
  { value: "30d", label: "Últimos 30 dias" },
  { value: "this_month", label: "Este mês" },
  { value: "last_month", label: "Mês anterior" },
  { value: "quarter", label: "Trimestre" },
  { value: "semester", label: "Semestre" },
  { value: "year", label: "Ano" },
  { value: "custom", label: "Período personalizado" },
];

function startOfDay(d) {
  const r = new Date(d);
  r.setHours(0, 0, 0, 0);
  return r;
}
function endOfDay(d) {
  const r = new Date(d);
  r.setHours(23, 59, 59, 999);
  return r;
}
function startOfMonth(d) {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}
function endOfMonth(d) {
  return new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59, 999);
}

/**
 * Returns { current: {start, end, label}, previous: {start, end, label} }
 * for the given period value. For "custom", caller supplies start/end.
 */
export function getPeriodRange(value, customStart, customEnd) {
  const now = new Date();
  let curStart, curEnd, prevStart, prevEnd, label;

  switch (value) {
    case "today":
      curStart = startOfDay(now);
      curEnd = endOfDay(now);
      prevStart = startOfDay(new Date(now.getTime() - 86400000));
      prevEnd = endOfDay(new Date(now.getTime() - 86400000));
      label = "Hoje";
      break;
    case "7d":
      curEnd = endOfDay(now);
      curStart = startOfDay(new Date(now.getTime() - 6 * 86400000));
      prevEnd = endOfDay(new Date(curStart.getTime() - 86400000));
      prevStart = startOfDay(new Date(curStart.getTime() - 7 * 86400000));
      label = "Últimos 7 dias";
      break;
    case "30d":
      curEnd = endOfDay(now);
      curStart = startOfDay(new Date(now.getTime() - 29 * 86400000));
      prevEnd = endOfDay(new Date(curStart.getTime() - 86400000));
      prevStart = startOfDay(new Date(curStart.getTime() - 30 * 86400000));
      label = "Últimos 30 dias";
      break;
    case "this_month":
      curStart = startOfMonth(now);
      curEnd = endOfMonth(now);
      prevStart = new Date(curStart.getFullYear(), curStart.getMonth() - 1, 1);
      prevEnd = endOfMonth(prevStart);
      label = "Este mês";
      break;
    case "last_month":
      curStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      curEnd = endOfMonth(curStart);
      prevStart = new Date(curStart.getFullYear(), curStart.getMonth() - 1, 1);
      prevEnd = endOfMonth(prevStart);
      label = "Mês anterior";
      break;
    case "quarter": {
      const q = Math.floor(now.getMonth() / 3);
      curStart = new Date(now.getFullYear(), q * 3, 1);
      curEnd = endOfMonth(new Date(curStart.getFullYear(), curStart.getMonth() + 2, 1));
      prevStart = new Date(curStart.getFullYear() - (q === 0 ? 1 : 0), q === 0 ? 9 : q * 3 - 3, 1);
      prevEnd = endOfMonth(new Date(prevStart.getFullYear(), prevStart.getMonth() + 2, 1));
      label = "Trimestre";
      break;
    }
    case "semester": {
      const s = Math.floor(now.getMonth() / 6);
      curStart = new Date(now.getFullYear(), s * 6, 1);
      curEnd = endOfMonth(new Date(curStart.getFullYear(), curStart.getMonth() + 5, 1));
      prevStart = new Date(curStart.getFullYear() - (s === 0 ? 1 : 0), s === 0 ? 6 : 0, 1);
      prevEnd = endOfMonth(new Date(prevStart.getFullYear(), prevStart.getMonth() + 5, 1));
      label = "Semestre";
      break;
    }
    case "year":
      curStart = new Date(now.getFullYear(), 0, 1);
      curEnd = new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999);
      prevStart = new Date(now.getFullYear() - 1, 0, 1);
      prevEnd = new Date(now.getFullYear() - 1, 11, 31, 23, 59, 59, 999);
      label = "Ano";
      break;
    case "custom":
    default:
      curStart = customStart ? startOfDay(customStart) : startOfDay(new Date(now.getTime() - 29 * 86400000));
      curEnd = customEnd ? endOfDay(customEnd) : endOfDay(now);
      // previous = same length immediately before
      const len = curEnd.getTime() - curStart.getTime();
      prevEnd = endOfDay(new Date(curStart.getTime() - 86400000));
      prevStart = startOfDay(new Date(prevEnd.getTime() - len));
      label = "Período personalizado";
      break;
  }

  return {
    current: { start: curStart, end: curEnd, label },
    previous: { start: prevStart, end: prevEnd, label: "Período anterior" },
  };
}

/** Format a Date range as a human-readable string */
export function formatPeriodRange(start, end) {
  const fmt = (d) =>
    d.toLocaleDateString("pt-PT", { day: "2-digit", month: "short", year: "numeric" });
  return `${fmt(start)} — ${fmt(end)}`;
}

/** Compute absolute difference and percentage variation between current and previous values */
export function computeVariation(current, previous) {
  const diff = current - previous;
  const pct = previous === 0 ? (current === 0 ? 0 : 100) : (diff / previous) * 100;
  return { diff, pct };
}