import { base44 } from "@/api/base44Client";

// === CONSTANTES DE CONFIGURAÇÃO ===
export const GHOST_THRESHOLD_DAYS = 90;
export const ALERT_60_DAYS = 60;
export const ALERT_75_DAYS = 75;

// Estados de inventário
export const INVENTORY_STATUS = {
  CONFIRMADO: "confirmado",
  PENDENTE: "pendente",
  FANTASMA: "fantasma",
};

// === ESTADOS DE SESSÃO DE INVENTÁRIO ===
export const SESSION_STATUS = {
  ABERTO: "aberto",
  EM_CONTAGEM: "em_contagem",
  EM_REVISAO: "em_revisao",
  FECHADO: "fechado",
  FINALIZADO: "finalizado",
};

export const SESSION_STATUS_META = {
  aberto: { label: "Aberto", color: "bg-blue-100 text-blue-700" },
  em_contagem: { label: "Em Contagem", color: "bg-amber-100 text-amber-700" },
  em_revisao: { label: "Em Revisão", color: "bg-purple-100 text-purple-700" },
  fechado: { label: "Fechado", color: "bg-slate-200 text-slate-700" },
  finalizado: { label: "Finalizado", color: "bg-emerald-100 text-emerald-700" },
};

export function isInventoryFinalized(session) {
  return session?.status === SESSION_STATUS.FINALIZADO;
}

export function isInventoryLocked(session) {
  const s = session?.status;
  return s === SESSION_STATUS.FINALIZADO || s === SESSION_STATUS.FECHADO;
}

export const INVENTORY_LOCKED_MSG =
  "Este inventário foi finalizado e encontra-se permanentemente bloqueado. Não é possível reabrir ou modificar os seus registos.";

// Níveis de alerta
export const ALERT_LEVELS = {
  NONE: "none",
  ALERT_60: "60",
  ALERT_75: "75",
  GHOST: "90",
};

// Estados de saída (não contam para inventário ativo)
export const EXIT_STATES = ["perdido", "furtado", "inutilizado", "destruido", "saida", "danificados-totalidade"];

/**
 * Calcula os dias desde a última validação de inventário.
 * Usa last_inventory_validation (prioridade) ou last_physical_confirmation_date.
 * Se nunca foi validado, usa a data de entrada (entry_date) ou created_date.
 */
export function calculateDaysSinceValidation(seal) {
  if (!seal) return 0;
  const lastVal = seal.last_inventory_validation || seal.last_physical_confirmation_date || seal.entry_date || seal.created_date;
  if (!lastVal) return 999; // Nunca validado
  const diffMs = Date.now() - new Date(lastVal).getTime();
  return Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
}

/**
 * Determina o estado de inventário do selo.
 * - CONFIRMADO: tem registo de validação
 * - PENDENTE: nunca validado ou sem registo de validação (aguarda confirmação)
 * Nota: Selos sem validação há 90+ dias são considerados PENDENTES (não "fantasma").
 */
export function getInventoryStatus(seal) {
  const lastVal = seal.last_inventory_validation || seal.last_physical_confirmation_date;
  return lastVal ? INVENTORY_STATUS.CONFIRMADO : INVENTORY_STATUS.PENDENTE;
}

/**
 * Determina o nível de alerta do selo.
 * - NONE: < 60 dias
 * - ALERT_60: 60–74 dias
 * - ALERT_75: 75–89 dias
 * - GHOST: 90+ dias
 */
export function getAlertLevel(seal) {
  const days = calculateDaysSinceValidation(seal);
  if (days >= GHOST_THRESHOLD_DAYS) return ALERT_LEVELS.GHOST;
  if (days >= ALERT_75_DAYS) return ALERT_LEVELS.ALERT_75;
  if (days >= ALERT_60_DAYS) return ALERT_LEVELS.ALERT_60;
  return ALERT_LEVELS.NONE;
}

/**
 * Metadados visuais para cada estado de inventário.
 */
export const INVENTORY_STATUS_META = {
  confirmado: { label: "CONFIRMADO", color: "emerald", bg: "bg-emerald-100", text: "text-emerald-700", dot: "bg-emerald-500" },
  pendente: { label: "PENDENTE — AGUARDA CONFIRMAÇÃO", color: "amber", bg: "bg-amber-100", text: "text-amber-700", dot: "bg-amber-500" },
  fantasma: { label: "PENDENTE — AGUARDA CONFIRMAÇÃO", color: "amber", bg: "bg-amber-100", text: "text-amber-700", dot: "bg-amber-500" },
};

/**
 * Metadados visuais para cada nível de alerta.
 */
export const ALERT_LEVEL_META = {
  none: { label: "Sem alerta", color: "slate", bg: "bg-slate-100", text: "text-slate-600", icon: null },
  "60": { label: "SELO SEM VALIDAÇÃO HÁ 60 DIAS", color: "yellow", bg: "bg-yellow-100", text: "text-yellow-700" },
  "75": { label: "ALERTA — SELO SEM VALIDAÇÃO HÁ 75 DIAS", color: "orange", bg: "bg-orange-100", text: "text-orange-700" },
  "90": { label: "SELO SEM VALIDAÇÃO HÁ 90+ DIAS — AGUARDA CONFIRMAÇÃO", color: "red", bg: "bg-red-100", text: "text-red-700" },
};

/**
 * Calcula todas as estatísticas do dashboard de inventário.
 */
export function computeInventoryStats(seals, validations = [], sessions = []) {
  const activeSeals = seals.filter(s => !EXIT_STATES.includes(s.status));

  let confirmados = 0, pendentes = 0, alerta90 = 0;
  let alerta60 = 0, alerta75 = 0, semValidacao = 0;

  for (const seal of activeSeals) {
    const status = getInventoryStatus(seal);
    if (status === INVENTORY_STATUS.CONFIRMADO) confirmados++;
    else pendentes++;

    const alert = getAlertLevel(seal);
    if (alert === ALERT_LEVELS.ALERT_60) alerta60++;
    else if (alert === ALERT_LEVELS.ALERT_75) alerta75++;
    else if (alert === ALERT_LEVELS.GHOST) alerta90++;

    const lastVal = seal.last_inventory_validation || seal.last_physical_confirmation_date;
    if (!lastVal) semValidacao++;
  }

  const validacoesDiarias = validations.filter(v => v.inventory_type === "diario").length;
  const validacoesGerais = validations.filter(v => v.inventory_type === "geral").length;
  const qrNaoCadastrados = validations.filter(v => v.result === "NAO_ENCONTRADO").length;
  const duplicados = validations.filter(v => v.result === "DUPLICADO").length;

  return {
    totalSelos: activeSeals.length,
    totalBase: seals.length,
    confirmados,
    pendentes,
    alerta90,
    fantasma: alerta90, // alias para compatibilidade com relatórios
    alerta60,
    alerta75,
    semValidacao,
    validacoesDiarias,
    validacoesGerais,
    qrNaoCadastrados,
    duplicados,
    sessoesGerais: sessions.filter(s => s.status === "em_contagem" || s.status === "em_revisao").length,
  };
}

/**
 * Verifica se um selo já foi validado hoje (em qualquer inventário).
 * Consulta a base de dados de validações para o mesmo sel_id com a data de hoje.
 */
export async function checkAlreadyValidatedToday(sealId) {
  if (!sealId) return null;
  const todayStr = new Date().toISOString().split("T")[0];
  try {
    const recent = await base44.entities.SealValidation.filter(
      { seal_id: sealId, result: { $in: ["VALIDADO", "FANTASMA_RECONFIRMADO"] } },
      "-validation_date", 50
    );
    return recent.find(v => v.validation_date && v.validation_date.split("T")[0] === todayStr) || null;
  } catch {
    return null;
  }
}

/**
 * Valida um selo: cria registo permanente de validação, atualiza a Base de Selos
 * (last_inventory_validation, inventory_status, physical_status) e cria movimento.
 * NUNCA cria um novo selo — apenas valida selos existentes na Base de Selos.
 * Bloqueia validação duplicada no mesmo dia (retorna alreadyValidatedToday: true).
 *
 * @param {Object} seal - Selo encontrado na Base de Selos
 * @param {Object} user - Utilizador actual
 * @param {string} location - Localização da validação
 * @param {string} inventoryType - "diario" | "geral"
 * @param {Object} opts - { sessionId, sessionNumber, qrCodeRead, isDuplicate }
 * @returns {Object} - { validation, daysBefore, daysAfter, alreadyValidatedToday }
 */
export async function validateSeal(seal, user, location, inventoryType = "diario", opts = {}) {
  const now = new Date();
  const nowISO = now.toISOString();
  const nowTime = now.toTimeString().slice(0, 5);

  const previousValidation = seal.last_inventory_validation || seal.last_physical_confirmation_date;
  const daysBefore = calculateDaysSinceValidation(seal);
  const isDuplicate = opts.isDuplicate || false;

  // 0) Verificar se já foi validado hoje (bloquear duplicação no mesmo dia)
  if (!isDuplicate) {
    const existingToday = await checkAlreadyValidatedToday(seal.id);
    if (existingToday) {
      return {
        validation: existingToday,
        daysBefore,
        daysAfter: 0,
        alreadyValidatedToday: true,
      };
    }
  }

  // 1) Criar registo permanente de validação (histórico)
  const validation = await base44.entities.SealValidation.create({
    seal_id: seal.id,
    seal_number: seal.equipment_number,
    qr_code_read: opts.qrCodeRead || seal.qr_code || seal.equipment_number,
    validation_date: nowISO,
    validation_time: nowTime,
    user_id: user?.id || "",
    user_name: user?.full_name || "",
    location: location || seal.current_location || seal.location || "",
    corridor: seal.corridor,
    current_status: seal.status,
    seal_type: seal.seal_type,
    supplier: seal.supplier,
    previous_validation_date: previousValidation || "",
    days_since_last_validation: daysBefore,
    result: isDuplicate ? "DUPLICADO" : "VALIDADO",
    inventory_type: inventoryType,
    session_id: opts.sessionId || "",
    session_number: opts.sessionNumber || "",
    was_ghost: false,
  });

  // 2) Se for duplicado, não atualizar a Base de Selos — apenas regista no histórico
  if (isDuplicate) {
    return { validation, daysBefore, daysAfter: daysBefore, alreadyValidatedToday: false };
  }

  // 3) Atualizar a Base de Selos (fonte única de verdade)
  await base44.entities.Equipment.update(seal.id, {
    last_inventory_validation: nowISO,
    last_validation_user: user?.full_name || "",
    inventory_status: INVENTORY_STATUS.CONFIRMADO,
    physical_status: "confirmado",
    last_physical_confirmation_date: nowISO,
    confirmed_by: user?.full_name || "",
    current_location: location || seal.current_location || seal.location,
  });

  // 4) Cadeia de custódia (movimento)
  try {
    await base44.entities.SealMovement.create({
      seal_id: seal.id,
      seal_number: seal.equipment_number,
      qr_code: seal.qr_code,
      movement_type: "confirmacao",
      from_location: seal.current_location || seal.location,
      to_location: location || seal.current_location || seal.location,
      previous_state: seal.status,
      new_state: seal.status,
      user_id: user?.id,
      user_name: user?.full_name,
      date: nowISO,
      reason: `Validação de Inventário ${inventoryType === "diario" ? "Diário" : "Geral"}${opts.sessionNumber ? ` — ${opts.sessionNumber}` : ""}`,
      corridor: seal.corridor,
    });
  } catch {}

  const daysAfter = 0; // Acabou de ser validado
  return { validation, daysBefore, daysAfter, alreadyValidatedToday: false };
}

/**
 * Formata data ISO para exibição (dd/mm/aaaa hh:mm).
 */
export function formatValidationDate(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  return d.toLocaleString("pt-PT", {
    day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

/**
 * Formata data ISO para exibição de data apenas (dd/mm/aaaa).
 */
export function formatDate(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  return d.toLocaleDateString("pt-PT");
}