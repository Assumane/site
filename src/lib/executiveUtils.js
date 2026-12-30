import { subMonths, startOfMonth, endOfMonth, format } from "date-fns";
import { pt } from "date-fns/locale";

export function getMonthlyTrend(reports, months = 6, corridor = null) {
  return Array.from({ length: months }, (_, i) => {
    const d = subMonths(new Date(), months - 1 - i);
    const start = startOfMonth(d);
    const end = endOfMonth(d);
    const mr = reports.filter(r => {
      const rd = new Date(r.date);
      return rd >= start && rd <= end && (!corridor || r.location === corridor);
    });
    return {
      mes: format(d, "MMM", { locale: pt }),
      entrada: mr.reduce((s, r) => s + (r.entrada_granel || 0) + (r.entrada_contentor || 0) + (r.entrada_combustivel || 0), 0),
      reparado: mr.reduce((s, r) => s + (r.reparado_granel || 0) + (r.reparado_contentor || 0) + (r.reparado_combustivel || 0), 0),
      saida: mr.reduce((s, r) => s + (r.saida_granel || 0) + (r.saida_contentor || 0) + (r.saida_combustivel || 0), 0),
    };
  });
}