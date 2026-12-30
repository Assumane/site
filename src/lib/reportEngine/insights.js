/**
 * Geração de Principais Destaques baseados exclusivamente nos dados.
 * Analisa o reportData enriquecido e produz observações como:
 *  - "A taxa de reparação aumentou 12% em relação ao período anterior."
 *  - "O Corredor Norte representa 43% das ocorrências registadas."
 *  - "3 manutenções encontram-se atrasadas e requerem intervenção."
 */
import { distribution, pct } from "./stats";

const UPTAKE_LABELS = {
  up: "aumentou",
  down: "diminuiu",
  flat: "manteve-se",
};

/**
 * Gera Principais Destaques a partir do reportData + rawData + filters.
 * @returns {string[]} lista de destaques (strings).
 */
export function generateInsights(reportData, rawData, filters = {}) {
  const insights = [];
  const corridor = filters.corridor && filters.corridor !== "all" ? filters.corridor : null;

  // 1. Variações relevantes (comparações entre períodos)
  for (const section of reportData.sections) {
    if (section.type !== "comparison") continue;
    for (const item of section.items) {
      if (item.previous === 0 || item.previous === undefined) continue;
      const absChange = Math.abs(item.pct);
      if (absChange < 5) continue; // só reporta variações significativas
      const verb = UPTAKE_LABELS[item.trend] || "alterou-se";
      insights.push(
        `${item.label} ${verb} ${Math.abs(item.pct).toFixed(1)}% em relação ao período anterior (${item.previous} → ${item.current}${item.unit ? " " + item.unit : ""}).`
      );
    }
  }

  // 2. Distribuição percentual — destacar a categoria dominante
  for (const section of reportData.sections) {
    if (section.type !== "percentual") continue;
    if (!section.items || section.items.length === 0) continue;
    const top = section.items[0];
    if (top.percentage >= 40) {
      insights.push(
        `${top.label} representa ${top.percentage.toFixed(1)}% de ${section.total} (${top.count} registos).`
      );
    }
    const small = section.items.find((i) => i.percentage > 0 && i.percentage < 5);
    if (small) {
      insights.push(
        `${small.label} representa apenas ${small.percentage.toFixed(1)}% do total (${small.count} registos).`
      );
    }
  }

  // 3. Distribuição por corredor (se não filtrado por corredor)
  if (!corridor && rawData?.equipment) {
    const corrDist = distribution(rawData.equipment, "corridor");
    const topCorr = corrDist[0];
    if (topCorr && topCorr.percentage >= 35) {
      insights.push(
        `O Corredor ${topCorr.label} concentra ${topCorr.percentage.toFixed(1)}% dos activos registados (${topCorr.count} de ${rawData.equipment.length}).`
      );
    }
  }

  // 4. Taxas de conclusão / pendências
  for (const section of reportData.sections) {
    if (section.type !== "summary" && section.type !== "kpis") continue;
    const completionItem = section.items.find((i) => /conclus/i.test(i.label));
    if (completionItem && typeof completionItem.value === "number") {
      const v = completionItem.value;
      if (v >= 80) {
        insights.push(`A taxa de conclusão das manutenções foi de ${v.toFixed(1)}%, acima do objetivo de 80%.`);
      } else if (v < 50 && v > 0) {
        insights.push(`A taxa de conclusão das manutenções foi de ${v.toFixed(1)}%, abaixo do recomendado (80%).`);
      }
    }
  }

  // 5. Alertas de stock baixo
  if (rawData?.parts) {
    const belowMin = rawData.parts.filter(
      (p) => p.min_stock > 0 && (p.current_stock || 0) <= (p.min_stock || 0)
    );
    if (belowMin.length > 0) {
      const pctStock = pct(belowMin.length, rawData.parts.length);
      insights.push(
        `${belowMin.length} itens (${pctStock.toFixed(1)}% do catálogo) estão com stock igual ou abaixo do mínimo e requerem reposição.`
      );
    }
  }

  // 6. Cabines paradas
  if (rawData?.cabins) {
    const stopped = rawData.cabins.filter((c) => c.status === "inoperacional");
    if (stopped.length > 0) {
      const pctStopped = pct(stopped.length, rawData.cabins.length);
      if (pctStopped >= 10) {
        insights.push(
          `${stopped.length} cabines (${pctStopped.toFixed(1)}%) encontram-se inoperacionais e requerem intervenção prioritária.`
        );
      }
    }
  }

  // 7. Manutenções atrasadas
  const allWos = [...(rawData?.workOrders || []), ...(rawData?.cabinWorkOrders || [])];
  const delayed = allWos.filter(
    (w) => w.deadline && new Date(w.deadline) < new Date() && w.status !== "concluida" && w.status !== "cancelada"
  );
  if (delayed.length > 0) {
    insights.push(
      `${delayed.length} manutenções encontram-se atrasadas (prazo ultrapassado sem conclusão).`
    );
  }

  // 8. Equipamentos recorrentes (com mais ordens de trabalho)
  if (allWos.length > 0) {
    const eqMap = {};
    for (const w of allWos) {
      const name = w.equipment_name || w.cabin_name || w.title;
      if (!name) continue;
      eqMap[name] = (eqMap[name] || 0) + 1;
    }
    const recurring = Object.entries(eqMap).sort((a, b) => b[1] - a[1])[0];
    if (recurring && recurring[1] >= 3) {
      insights.push(
        `"${recurring[0]}" é o equipamento com maior incidência de ordens de trabalho (${recurring[1]} OM).`
      );
    }
  }

  // 9. Sites com maior volume de ocorrências
  if (!corridor && rawData?.cabins) {
    const siteMap = {};
    for (const c of rawData.cabins) {
      const site = c.terminal || c.location;
      if (!site) continue;
      siteMap[site] = (siteMap[site] || 0) + 1;
    }
    const topSite = Object.entries(siteMap).sort((a, b) => b[1] - a[1])[0];
    if (topSite && topSite[1] >= 3) {
      const pctSite = pct(topSite[1], rawData.cabins.length);
      insights.push(
        `O site "${topSite[0]}" concentra ${topSite[1]} cabines (${pctSite.toFixed(1)}% do total).`
      );
    }
  }

  // 10. Indicadores críticos (custos elevados, MTTR alto)
  for (const section of reportData.sections) {
    if (section.type !== "summary" && section.type !== "kpis") continue;
    const mttrItem = section.items.find((i) => /MTTR/i.test(i.label));
    if (mttrItem && typeof mttrItem.value === "number" && mttrItem.value > 24) {
      insights.push(
        `MTTR elevado: ${mttrItem.value.toFixed(1)}h — tempo médio de reparação acima de 24h indica gargalo operacional.`
      );
    }
    const costItem = section.items.find((i) => /Custo.*Manuten/i.test(i.label));
    if (costItem && typeof costItem.value === "number" && costItem.value > 100000) {
      insights.push(
        `Custo de manutenções no período: ${costItem.value.toLocaleString("pt-PT")} ${costItem.unit || ""}.`
      );
    }
  }

  // Deduplica e limita a 12 destaques
  const unique = [...new Set(insights)];
  return unique.slice(0, 12);
}