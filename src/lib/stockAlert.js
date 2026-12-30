// Módulo central de alertas de stock profissionais — SIGMA-MECTS, SA.
// Padroniza título, prioridade, défice, localização, fornecedor e acção
// recomendada para todos os alertas de stock mínimo/crítico/reabastecimento.

const UNIT = (part) => part?.unit || "un";

/**
 * Avalia um artigo e, se o stock estiver abaixo do ponto de reposição,
 * devolve um objecto de alerta padronizado. Caso contrário devolve null.
 *
 * Prioridades:
 *   - critica  (CRÍTICO):  stock <= 0  OU  stock <= 50% do mínimo
 *   - alta     (ALTO):     stock <= mínimo
 *   - moderada (MODERADO): stock <= ponto de reposição (reorder_point)
 */
export function buildStockAlert(part) {
  if (!part) return null;
  const min = Number(part.min_stock ?? 0);
  if (min <= 0) return null; // mínimo não configurado → não gera alerta

  const current = Number(part.current_stock ?? 0);
  const reorder = Number(part.reorder_point || min);
  if (current > reorder) return null; // ainda acima do ponto de reposição

  const deficit = Math.max(0, min - current);
  const ratio = current / min;

  let level = "moderada";
  let priorityLabel = "MODERADO";
  if (current <= 0 || ratio <= 0.5) {
    level = "critica";
    priorityLabel = "CRÍTICO";
  } else if (current <= min) {
    level = "alta";
    priorityLabel = "ALTO";
  }

  const corridor = part.corridor || "—";
  const warehouse = part.warehouse || "";
  const locationDetail = part.location || "";
  const terminal = [warehouse, locationDetail].filter(Boolean).join(" · ") || "—";

  const supplier =
    part.preferred_supplier || part.supplier || part.supplier_email || "";

  const action =
    level === "critica"
      ? "REABASTECIMENTO URGENTE"
      : level === "alta"
        ? "REABASTECIMENTO PRIORITÁRIO"
        : "REABASTECIMENTO RECOMENDADO";

  const unit = UNIT(part);

  // Mensagem estruturada professional (usada em notificações e registos)
  const message = [
    `🔴 SIGMA-MECTS | ALERTA DE STOCK ${priorityLabel}`,
    "",
    "Atenção: Nível de stock abaixo do limite mínimo permitido.",
    "",
    "Identificação do artigo",
    `- Designação: ${part.name || "—"}`,
    `- Código: ${part.code || "—"}`,
    `- Corredor: ${corridor}`,
    `- Terminal/Armazém: ${terminal}`,
    "",
    "Situação actual do stock",
    `- Stock disponível: ${current} ${unit}`,
    `- Stock mínimo configurado: ${min} ${unit}`,
    `- Défice de stock: ${deficit} ${unit}`,
    `- Fornecedor: ${supplier || "Não registado"}`,
    "",
    `ACÇÃO NECESSÁRIA: ${action}`,
    "",
    "O stock disponível encontra-se abaixo do nível mínimo definido no sistema. Solicita-se a avaliação e a reposição prioritária do artigo, de modo a assegurar a continuidade das actividades de manutenção e prevenir eventuais interrupções operacionais.",
    "",
    "Responsável pelo acompanhamento: Gestão de Stock / Manutenção.",
    "",
    "SIGMA-MECTS, SA",
    "Sistema Integrado de Gestão e Manutenção",
  ].join("\n");

  return {
    level,
    priorityLabel,
    title: `ALERTA DE STOCK ${priorityLabel}`,
    shortTitle: `Alerta de Stock ${priorityLabel}`,
    message,
    current,
    min,
    deficit,
    corridor,
    terminal,
    supplier: supplier || "",
    action,
    unit,
    part,
  };
}

/**
 * Devolve a lista de alertas de stock a partir de um array de peças,
 * ordenada por gravidade (crítica → moderada) e depois por défice.
 */
export function getStockAlerts(parts = []) {
  return parts
    .map(buildStockAlert)
    .filter(Boolean)
    .sort((a, b) => {
      const order = { critica: 0, alta: 1, moderada: 2 };
      if (order[a.level] !== order[b.level]) return order[a.level] - order[b.level];
      return b.deficit - a.deficit;
    });
}

/**
 * Chave de desduplicação de notificações: inclui o nível de gravidade para
 * permitir actualizar o alerta quando a situação se agrava (moderada → alta →
 * crítica) sem gerar duplicados para a mesma ocorrência.
 */
export function stockAlertKey(partId, level) {
  return `stock_alert_${partId}_${level}`;
}

/**
 * Mapeia o nível de alerta para a prioridade do sistema de notificações.
 */
export function stockAlertPriority(level) {
  return level === "critica" || level === "alta" ? "high" : "normal";
}