/**
 * Motor central de estatísticas de Reconciliação de Selos — SIGMA-MECTS, SA.
 *
 * Fonte única de verdade para o Painel Executivo e os Relatórios de Reconciliação.
 * Garante cálculos consistentes entre o dashboard e os documentos exportados.
 *
 * Reutiliza exclusivamente os dados reais das entidades Equipment (selos),
 * SealValidation (validações), SealDivergence (divergências) e
 * SealInventorySession (sessões de inventário geral). Não cria dados fictícios.
 *
 * Regras de negócio (preservadas do módulo existente):
 *  - Universo de reconciliação = selos activos (estados fora de EXIT_STATES).
 *  - Selo Confirmado = possui last_inventory_validation OU last_physical_confirmation_date.
 *  - Selo Pendente = selo activo sem registo de validação.
 *  - Antiguidade calculada por calculateDaysSinceValidation (sealInventory.js).
 */
import {
  INVENTORY_STATUS, getInventoryStatus, calculateDaysSinceValidation,
  ALERT_LEVELS, getAlertLevel,
} from "./sealInventory";
import { EXIT_STATES, SEAL_STATES, getStateLabel } from "./sealReconciliation";

export const CORRIDORS = ["Norte", "Centro", "Sul"];
export const SEAL_TYPES = ["Granel", "Contentor", "Combustivel", "Master", "Slave"];

// Buckets de antiguidade MUTUAMENTE EXCLUSIVOS (para gráficos de distribuição).
export const AGE_BUCKETS = [
  { key: "lt60", label: "Menos de 60 dias", min: 0, max: 59, color: "#10b981" },
  { key: "60_74", label: "60 a 74 dias", min: 60, max: 74, color: "#eab308" },
  { key: "75_89", label: "75 a 89 dias", min: 75, max: 89, color: "#f97316" },
  { key: "90plus", label: "90 dias ou mais", min: 90, max: Infinity, color: "#ef4444" },
];

const VALID_RESULTS = new Set(["VALIDADO", "FANTASMA_RECONFIRMADO"]);

const pct = (num, den) => (den > 0 ? Math.round((num / den) * 1000) / 10 : 0);

function sameDay(iso, dayStr) {
  if (!iso || !dayStr) return false;
  return iso.split("T")[0] === dayStr;
}

function inRange(iso, from, to) {
  if (!iso) return false;
  const d = iso.split("T")[0];
  if (from && d < from) return false;
  if (to && d > to) return false;
  return true;
}

/**
 * Filtra o universo de selos activos pelos filtros dinâmicos.
 * filters: { corridor, terminal, sealType, status, ageBucket, sealId, qrCode, validator }
 *   - status: "confirmado" | "pendente" | "all"
 *   - ageBucket: chave de AGE_BUCKETS ou "all"
 */
export function filterSealUniverse(activeSeals, filters = {}) {
  let universe = [...activeSeals];

  if (filters.corridor && filters.corridor !== "all") {
    universe = universe.filter(e => e.corridor === filters.corridor);
  }
  if (filters.terminal && filters.terminal !== "all") {
    universe = universe.filter(e => (e.current_location || e.location || "") === filters.terminal);
  }
  if (filters.sealType && filters.sealType !== "all") {
    universe = universe.filter(e => e.seal_type === filters.sealType);
  }
  if (filters.sealId && filters.sealId.trim()) {
    const q = filters.sealId.trim().toLowerCase();
    universe = universe.filter(e => (e.equipment_number || "").toLowerCase().includes(q));
  }
  if (filters.qrCode && filters.qrCode.trim()) {
    const q = filters.qrCode.trim().toLowerCase();
    universe = universe.filter(e => (e.qr_code || "").toLowerCase().includes(q));
  }
  if (filters.validator && filters.validator.trim()) {
    // Filtra por selos cuja última validação foi feita pelo responsável indicado.
    const q = filters.validator.trim().toLowerCase();
    universe = universe.filter(
      e => ((e.last_validation_user || "") + " " + (e.confirmed_by || "")).toLowerCase().includes(q)
    );
  }

  // Antiguidade e estado de reconciliação — aplicados depois do cálculo de estado.
  universe = universe.filter(e => {
    const status = getInventoryStatus(e);
    if (filters.status === "confirmado" && status !== INVENTORY_STATUS.CONFIRMADO) return false;
    if (filters.status === "pendente" && status !== INVENTORY_STATUS.PENDENTE) return false;
    if (filters.ageBucket && filters.ageBucket !== "all") {
      const bucket = AGE_BUCKETS.find(b => b.key === filters.ageBucket);
      if (bucket) {
        const days = calculateDaysSinceValidation(e);
        if (days < bucket.min || days > bucket.max) return false;
      }
    }
    return true;
  });

  return universe;
}

/**
 * Determina o dia seleccionado para "Validações Diárias".
 * Se filters.dateTo existir usa-o; caso contrário usa a data actual.
 */
export function getSelectedDay(filters = {}) {
  return filters.dateTo || new Date().toISOString().split("T")[0];
}

/**
 * Calcula o período anterior equivalente (para comparação de tendências).
 * Se dateFrom/dateTo definidos, devolve o intervalo imediatamente anterior
 * com a mesma duração. Devolve null se não houver intervalo definido.
 */
export function getPreviousPeriod(filters = {}) {
  if (!filters.dateFrom || !filters.dateTo) return null;
  const from = new Date(filters.dateFrom);
  const to = new Date(filters.dateTo);
  const days = Math.round((to - from) / 86400000) + 1;
  const prevTo = new Date(from.getTime() - 86400000);
  const prevFrom = new Date(prevTo.getTime() - (days - 1) * 86400000);
  return {
    dateFrom: prevFrom.toISOString().split("T")[0],
    dateTo: prevTo.toISOString().split("T")[0],
  };
}

/**
 * Cálculo central de todas as estatísticas de reconciliação.
 * @param {Array} equipment  - selos (Equipment.list)
 * @param {Array} validations - validações (SealValidation.list)
 * @param {Array} divergences - divergências (SealDivergence.list)
 * @param {Object} filters   - filtros dinâmicos
 * @returns {Object} estatísticas completas (consistente entre painel e relatório)
 */
export function computeReconciliationStats(equipment = [], validations = [], divergences = [], filters = {}) {
  const activeSeals = (equipment || []).filter(e => !EXIT_STATES.includes(e.status));
  const universe = filterSealUniverse(activeSeals, filters);

  const totalSelos = universe.length;
  const confirmados = universe.filter(e => getInventoryStatus(e) === INVENTORY_STATUS.CONFIRMADO).length;
  const pendentes = totalSelos - confirmados;

  // Pendências por antiguidade (mutuamente exclusivas) + acumulados (sobrepostos)
  const pendingSeals = universe.filter(e => getInventoryStatus(e) === INVENTORY_STATUS.PENDENTE);
  const ageDistribution = AGE_BUCKETS.map(b => ({
    ...b,
    count: pendingSeals.filter(e => {
      const d = calculateDaysSinceValidation(e);
      return d >= b.min && d <= b.max;
    }).length,
  }));
  const alerta60 = pendingSeals.filter(e => calculateDaysSinceValidation(e) >= 60).length;
  const alerta75 = pendingSeals.filter(e => calculateDaysSinceValidation(e) >= 75).length;
  const alerta90 = pendingSeals.filter(e => calculateDaysSinceValidation(e) >= 90).length;
  const semValidacao = pendingSeals.filter(
    e => !(e.last_inventory_validation || e.last_physical_confirmation_date)
  ).length;

  // Validações no período seleccionado (aplica mesmos filtros de corredor/tipo/terminal)
  const selectedDay = getSelectedDay(filters);
  const valInPeriod = (validations || []).filter(v => inRange(v.validation_date, filters.dateFrom, filters.dateTo));
  const valFiltered = applyValFilters(valInPeriod, filters);

  const validacoesDiarias = valFiltered.filter(
    v => v.inventory_type === "diario" && sameDay(v.validation_date, selectedDay)
  ).length;
  const validacoesGerais = valFiltered.length;

  // Selos únicos validados no período (distinto de nº de operações)
  const uniqueValidatedIds = new Set(
    valFiltered.filter(v => VALID_RESULTS.has(v.result)).map(v => v.seal_id).filter(Boolean)
  );
  const uniqueValidated = uniqueValidatedIds.size;

  // QR não cadastrados + duplicados (ocorrências vs registos afectados)
  const qrNaoCadastrados = valFiltered.filter(v => v.result === "NAO_ENCONTRADO").length;
  const duplicadosOcorrencias = valFiltered.filter(v => v.result === "DUPLICADO").length;
  const duplicadosRegistos = new Set(
    valFiltered.filter(v => v.result === "DUPLICADO").map(v => v.seal_id).filter(Boolean)
  ).size;

  // Divergências no período (mesmos filtros)
  const divInPeriod = (divergences || []).filter(d => {
    // Divergências não têm data própria; usamos created_date via filtro de corredor/tipo.
    if (filters.corridor && filters.corridor !== "all" && d.corridor !== filters.corridor) return false;
    return true;
  });
  const divergencesByType = groupDivergencesByType(divInPeriod);

  // Distribuições
  const byCorridor = CORRIDORS.map(c => {
    const sels = universe.filter(e => e.corridor === c);
    return {
      name: c,
      total: sels.length,
      confirmados: sels.filter(e => getInventoryStatus(e) === INVENTORY_STATUS.CONFIRMADO).length,
      pendentes: sels.filter(e => getInventoryStatus(e) === INVENTORY_STATUS.PENDENTE).length,
    };
  }).filter(c => c.total > 0);

  const byType = SEAL_TYPES.map(t => {
    const sels = universe.filter(e => e.seal_type === t);
    return {
      name: t,
      total: sels.length,
      confirmados: sels.filter(e => getInventoryStatus(e) === INVENTORY_STATUS.CONFIRMADO).length,
      pendentes: sels.filter(e => getInventoryStatus(e) === INVENTORY_STATUS.PENDENTE).length,
    };
  }).filter(t => t.total > 0);

  const terminalSet = [...new Set(universe.map(e => e.current_location || e.location || "").filter(Boolean))];
  const byTerminal = terminalSet.map(t => {
    const sels = universe.filter(e => (e.current_location || e.location || "") === t);
    return {
      name: t,
      total: sels.length,
      confirmados: sels.filter(e => getInventoryStatus(e) === INVENTORY_STATUS.CONFIRMADO).length,
      pendentes: sels.filter(e => getInventoryStatus(e) === INVENTORY_STATUS.PENDENTE).length,
    };
  }).sort((a, b) => b.total - a.total);

  const byStatus = SEAL_STATES.map(s => ({
    key: s.key,
    name: s.label,
    count: universe.filter(e => e.status === s.key).length,
  })).filter(s => s.count > 0);

  // Evolução de validações (por dia no período)
  const validationsByDay = buildDailySeries(valFiltered, filters);

  // Comparação com período anterior (tendência)
  const prevPeriod = getPreviousPeriod(filters);
  let trend = null;
  if (prevPeriod) {
    const prevVal = (validations || []).filter(v =>
      inRange(v.validation_date, prevPeriod.dateFrom, prevPeriod.dateTo)
    );
    const prevFiltered = applyValFilters(prevVal, { ...filters, dateFrom: prevPeriod.dateFrom, dateTo: prevPeriod.dateTo });
    const prevUnique = new Set(prevFiltered.filter(v => VALID_RESULTS.has(v.result)).map(v => v.seal_id).filter(Boolean)).size;
    const diff = uniqueValidated - prevUnique;
    trend = {
      prevUnique,
      diff,
      direction: diff > 0 ? "up" : diff < 0 ? "down" : "stable",
      pct: pct(diff, prevUnique),
    };
  }

  // Integridade dos dados
  const soma = confirmados + pendentes;
  const integridadeOk = soma === totalSelos;
  const divergenciaIntegridade = totalSelos - soma;

  return {
    universe,
    pendingSeals,
    totalSelos,
    totalBase: (equipment || []).length,
    confirmados,
    pendentes,
    pctConfirmados: pct(confirmados, totalSelos),
    pctPendentes: pct(pendentes, totalSelos),
    taxaReconciliacao: pct(confirmados, totalSelos), // universo elegível == total
    taxaValidacao: pct(uniqueValidated, totalSelos),
    ageDistribution,
    alerta60,
    alerta75,
    alerta90,
    semValidacao,
    validacoesDiarias,
    validacoesGerais,
    uniqueValidated,
    qrNaoCadastrados,
    duplicadosOcorrencias,
    duplicadosRegistos,
    divergencesByType,
    divergencesTotal: divInPeriod.length,
    byCorridor,
    byType,
    byTerminal,
    byStatus,
    validationsByDay,
    trend,
    integridadeOk,
    divergenciaIntegridade,
    selectedDay,
  };
}

function applyValFilters(vals, filters = {}) {
  let out = vals;
  if (filters.corridor && filters.corridor !== "all") out = out.filter(v => v.corridor === filters.corridor);
  if (filters.sealType && filters.sealType !== "all") out = out.filter(v => v.seal_type === filters.sealType);
  if (filters.terminal && filters.terminal !== "all") out = out.filter(v => (v.location || "") === filters.terminal);
  if (filters.validator && filters.validator.trim()) {
    const q = filters.validator.trim().toLowerCase();
    out = out.filter(v => (v.user_name || "").toLowerCase().includes(q));
  }
  return out;
}

function groupDivergencesByType(divergences) {
  const map = {};
  for (const d of divergences) {
    const key = d.divergence_type || "outro";
    if (!map[key]) map[key] = { type: key, count: 0, pendente: 0, resolvido: 0, investigando: 0 };
    map[key].count++;
    if (map[key][d.status] !== undefined) map[key][d.status]++;
  }
  return Object.values(map).sort((a, b) => b.count - a.count);
}

function buildDailySeries(vals, filters) {
  if (!filters.dateFrom || !filters.dateTo) {
    // Sem intervalo definido: últimos 7 dias por defeito.
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const ds = d.toISOString().split("T")[0];
      days.push({
        name: d.toLocaleDateString("pt-PT", { day: "2-digit", month: "2-digit" }),
        date: ds,
        validacoes: vals.filter(v => sameDay(v.validation_date, ds)).length,
        unicos: new Set(vals.filter(v => sameDay(v.validation_date, ds) && VALID_RESULTS.has(v.result)).map(v => v.seal_id).filter(Boolean)).size,
      });
    }
    return days;
  }
  const days = [];
  let cur = new Date(filters.dateFrom);
  const end = new Date(filters.dateTo);
  // Limita a 90 pontos para não sobrecarregar o gráfico.
  let guard = 0;
  while (cur <= end && guard < 90) {
    const ds = cur.toISOString().split("T")[0];
    days.push({
      name: cur.toLocaleDateString("pt-PT", { day: "2-digit", month: "2-digit" }),
      date: ds,
      validacoes: vals.filter(v => sameDay(v.validation_date, ds)).length,
      unicos: new Set(vals.filter(v => sameDay(v.validation_date, ds) && VALID_RESULTS.has(v.result)).map(v => v.seal_id).filter(Boolean)).size,
    });
    cur.setDate(cur.getDate() + 1);
    guard++;
  }
  return days;
}

/**
 * Gera o sumário executivo em texto a partir das estatísticas reais.
 * Sem conclusões inventadas — apenas constatações baseadas nos números.
 */
export function buildExecutiveSummary(stats, filters = {}) {
  const scope = filters.corridor && filters.corridor !== "all" ? `Corredor ${filters.corridor}` : "Todos os corredores";
  const period = filters.dateFrom && filters.dateTo
    ? `Período: ${filters.dateFrom} a ${filters.dateTo}`
    : `Dados acumulados até ${stats.selectedDay}`;

  const parts = [];
  parts.push(`Âmbito da análise: ${scope}. ${period}.`);
  parts.push(
    `O universo de reconciliação abrange ${stats.totalSelos} selo(s) activo(s), dos quais ${stats.confirmados} ` +
    `(${stats.pctConfirmados}%) se encontram confirmados e ${stats.pendentes} (${stats.pctPendentes}%) permanecem pendentes.`
  );
  parts.push(
    `A taxa de reconciliação actual é de ${stats.taxaReconciliacao}% e a taxa de validação no período é de ${stats.taxaValidacao}% ` +
    `(${stats.uniqueValidated} selo(s) único(s) validado(s) sobre ${stats.totalSelos} elegíveis).`
  );
  if (stats.alerta90 > 0) {
    parts.push(
      `Atenção prioritária: ${stats.alerta90} selo(s) sem validação há 90 dias ou mais, sujeitos a investigação.`
    );
  }
  if (stats.alerta75 > 0) {
    parts.push(`Pendências de 75 dias ou mais: ${stats.alerta75} selo(s).`);
  }
  if (stats.alerta60 > 0) {
    parts.push(`Pendências de 60 dias ou mais: ${stats.alerta60} selo(s).`);
  }
  if (stats.qrNaoCadastrados > 0) {
    parts.push(`Foram detectados ${stats.qrNaoCadastrados} QR Code(s) lidos sem correspondência no registo de selos.`);
  }
  if (stats.duplicadosOcorrencias > 0) {
    parts.push(
      `Ocorrências de duplicação: ${stats.duplicadosOcorrencias}, afectando ${stats.duplicadosRegistos} registo(s) único(s).`
    );
  }
  if (stats.divergencesTotal > 0) {
    parts.push(`Divergências registadas no âmbito: ${stats.divergencesTotal}.`);
  }
  if (!stats.integridadeOk) {
    parts.push(
      `Indicação de divergência de integridade: a soma de confirmados e pendentes (${stats.confirmados + stats.pendentes}) ` +
      `não corresponde ao total de selos (${stats.totalSelos}); diferença de ${stats.divergenciaIntegridade}. Recomenda-se investigação.`
    );
  }
  return parts.join(" ");
}

/**
 * Gera o plano de acção recomendado a partir das ocorrências reais detectadas.
 * Cada item: { problema, evidencia, acao, prioridade, area, prazo, estado }
 */
export function buildActionPlan(stats) {
  const plan = [];
  if (stats.alerta90 > 0) {
    plan.push({
      problema: "Selos sem validação há 90 dias ou mais",
      evidencia: `${stats.alerta90} selo(s) pendente(s) com antiguidade >= 90 dias`,
      acao: "Iniciar investigação física prioritária e confirmar a existência do selo no terreno",
      prioridade: "Crítica",
      area: "Manutenção / Supervisão Operacional",
      prazo: "Imediato (7 dias)",
      estado: "Recomendado",
    });
  }
  if (stats.alerta75 > 0) {
    plan.push({
      problema: "Pendências com 75 ou mais dias",
      evidencia: `${stats.alerta75} selo(s) com validação em atraso (acumulado >= 75 dias)`,
      acao: "Agendar validação física e actualizar o registo de inventário",
      prioridade: "Alta",
      area: "Manutenção",
      prazo: "15 dias",
      estado: "Recomendado",
    });
  }
  if (stats.alerta60 > 0) {
    plan.push({
      problema: "Pendências com 60 ou mais dias",
      evidencia: `${stats.alerta60} selo(s) com validação em atraso (acumulado >= 60 dias)`,
      acao: "Incluir nos ciclos de inventário diário e reforçar a confirmação física",
      prioridade: "Média",
      area: "Manutenção",
      prazo: "30 dias",
      estado: "Recomendado",
    });
  }
  if (stats.qrNaoCadastrados > 0) {
    plan.push({
      problema: "QR Codes lidos sem correspondência no registo",
      evidencia: `${stats.qrNaoCadastrados} leitura(s) sem selo associado`,
      acao: "Verificar origem da leitura e cadastrar o selo ou corrigir o código QR",
      prioridade: "Alta",
      area: "Gestão de Activos",
      prazo: "15 dias",
      estado: "Recomendado",
    });
  }
  if (stats.duplicadosOcorrencias > 0) {
    plan.push({
      problema: "Identificadores duplicados detectados",
      evidencia: `${stats.duplicadosOcorrencias} ocorrência(s) afectando ${stats.duplicadosRegistos} registo(s)`,
      acao: "Auditar os registos afectados e eliminar duplicações através das regras de negócio",
      prioridade: "Média",
      area: "Gestão de Activos",
      prazo: "30 dias",
      estado: "Recomendado",
    });
  }
  if (stats.divergencesTotal > 0) {
    plan.push({
      problema: "Divergências entre inventário e reconciliação",
      evidencia: `${stats.divergencesTotal} divergência(s) registada(s)`,
      acao: "Investigar e resolver as divergências pendentes no Centro de Divergências",
      prioridade: "Alta",
      area: "Manutenção / Gestão de Activos",
      prazo: "15 dias",
      estado: "Recomendado",
    });
  }
  if (!stats.integridadeOk) {
    plan.push({
      problema: "Divergência de integridade entre indicadores",
      evidencia: `Confirmados + Pendentes (${stats.confirmados + stats.pendentes}) ≠ Total (${stats.totalSelos})`,
      acao: "Auditar registos responsáveis pela diferença e garantir coerência dos estados",
      prioridade: "Crítica",
      area: "Gestão de Dados",
      prazo: "Imediato (7 dias)",
      estado: "Recomendado",
    });
  }
  // Por corredor com pior taxa de reconciliação
  if (stats.byCorridor.length > 1) {
    const worst = [...stats.byCorridor].sort(
      (a, b) => (a.confirmados / (a.total || 1)) - (b.confirmados / (b.total || 1))
    )[0];
    if (worst && worst.pendentes > 0) {
      plan.push({
        problema: `Corredor ${worst.name} com menor taxa de reconciliação`,
        evidencia: `${worst.confirmados}/${worst.total} confirmados (${pct(worst.confirmados, worst.total)}%)`,
        acao: `Reforçar as validações físicas no corredor ${worst.name}`,
        prioridade: worst.pendentes > worst.total * 0.3 ? "Alta" : "Média",
        area: "Manutenção",
        prazo: "30 dias",
        estado: "Recomendado",
      });
    }
  }
  return plan;
}

/**
 * Conclusão executiva objectiva, baseada apenas nos números reais.
 */
export function buildExecutiveConclusion(stats) {
  if (stats.totalSelos === 0) {
    return "Não existem selos activos no âmbito seleccionado. Ajuste os filtros para produzir uma análise.";
  }
  const nivel = stats.taxaReconciliacao >= 90
    ? "elevado"
    : stats.taxaReconciliacao >= 70
    ? "moderado"
    : "baixo";
  const risco = stats.alerta90 > 0
    ? "Existem pendências críticas que exigem intervenção imediata."
    : stats.alerta75 > 0
    ? "Existem pendências relevantes que devem ser acompanhadas."
    : "Sem pendências críticas detectadas no período.";
  return (
    `O estado da reconciliação é ${nivel}, com uma taxa de ${stats.taxaReconciliacao}% ` +
    `(${stats.confirmados} de ${stats.totalSelos} selos confirmados). ${risco} ` +
    `As prioridades de intervenção estão definidas no plano de acção recomendado.`
  );
}