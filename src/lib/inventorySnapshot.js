import { base44 } from "@/api/base44Client";
import { normalizeManufacturer } from "./sealConfig";
import * as XLSX from "xlsx";

// === CONSTANTES ===
export const SNAPSHOT_STATUS = {
  RASCUNHO: "rascunho",
  CONCLUIDO: "concluido",
  CORRIGIDO: "corrigido",
};

export const INVENTORY_TYPES = {
  DIARIO: "diario",
  GERAL: "geral",
};

const EXIT_STATES = ["perdido", "furtado", "inutilizado", "destruido", "saida", "danificados-totalidade"];
const AVAILABLE_STATES = ["disponivel", "normal"];
const DAMAGED_STATES = ["danificado", "danificados-totalidade"];
const LOST_STATES = ["perdido", "furtado"];
const TRANSIT_STATES = ["em_transito", "saida"];
const MAINTENANCE_STATES = ["em_manutencao", "sob-manutencao", "por-reparar"];

/**
 * Computa as contagens agregadas a partir de uma lista de selos e validações.
 */
export function computeSnapshotCounts(equipment, validations, inventoryType, snapshotDate) {
  const validatedIds = new Set(
    (validations || [])
      .filter(v =>
        v.validation_date && v.validation_date.split("T")[0] === snapshotDate &&
        v.inventory_type === inventoryType &&
        (v.result === "VALIDADO" || v.result === "FANTASMA_RECONFIRMADO")
      )
      .map(v => v.seal_id)
  );

  const counts = {
    total_seals: equipment.length,
    confirmed: 0,
    not_found: 0,
    damaged: 0,
    lost: 0,
    in_transit: 0,
    in_maintenance: 0,
    available: 0,
    new_seals: 0,
    repaired: 0,
    pending: 0,
  };

  for (const seal of equipment) {
    const validated = validatedIds.has(seal.id);
    if (validated) counts.confirmed++;
    else counts.pending++;

    if (AVAILABLE_STATES.includes(seal.status)) counts.available++;
    if (DAMAGED_STATES.includes(seal.status)) counts.damaged++;
    if (LOST_STATES.includes(seal.status)) counts.lost++;
    if (TRANSIT_STATES.includes(seal.status)) counts.in_transit++;
    if (MAINTENANCE_STATES.includes(seal.status)) counts.in_maintenance++;
    if (seal.status === "reparado") counts.repaired++;
    if (seal.entry_date === snapshotDate) counts.new_seals++;
  }

  counts.not_found = counts.total_seals - counts.confirmed;
  return counts;
}

/**
 * Constrói a lista de itens do snapshot a partir dos selos e validações.
 */
export function buildSnapshotItems(equipment, validations, inventoryType, snapshotDate) {
  const validatedIds = new Set(
    (validations || [])
      .filter(v =>
        v.validation_date && v.validation_date.split("T")[0] === snapshotDate &&
        v.inventory_type === inventoryType &&
        (v.result === "VALIDADO" || v.result === "FANTASMA_RECONFIRMADO")
      )
      .map(v => v.seal_id)
  );

  return equipment.map(seal => {
    const validated = validatedIds.has(seal.id);
    return {
      seal_id: seal.id || "",
      seal_number: seal.equipment_number || "",
      qr_code: seal.qr_code || "",
      status: seal.status || "",
      seal_type: seal.seal_type || "",
      supplier: normalizeManufacturer(seal.supplier) || "",
      corridor: seal.corridor || "",
      location: seal.current_location || seal.location || "",
      validated,
      validation_result: validated ? "VALIDADO" : "PENDENTE",
      inventory_type: inventoryType,
    };
  });
}

/**
 * Cria um snapshot completo do inventário (diário ou geral).
 * Cria o registo principal + itens individuais (bulkCreate em lotes de 500).
 *
 * @param {Object} opts
 * @param {string} opts.inventoryType - "diario" | "geral"
 * @param {Object} opts.user - Utilizador actual
 * @param {string} opts.corridor - Corredor (opcional)
 * @param {string} opts.terminal - Terminal/localização (opcional)
 * @param {string} opts.sessionId - ID da sessão (se geral)
 * @param {string} opts.sessionNumber - Número da sessão (se geral)
 * @param {Array} opts.equipment - Lista de selos
 * @param {Array} opts.validations - Lista de validações
 * @param {string} opts.observations - Observações
 * @returns {Object} - Snapshot criado
 */
export async function createSnapshot(opts) {
  const {
    inventoryType, user, corridor, terminal,
    sessionId, sessionNumber, equipment, validations, observations,
  } = opts;

  const now = new Date();
  const snapshotDate = now.toISOString().split("T")[0];
  const snapshotTime = now.toTimeString().slice(0, 5);
  const snapshotDatetime = now.toISOString();

  // Filtrar por corredor se especificado
  const relevantEquipment = corridor && corridor !== "GERAL" && corridor !== ""
    ? (equipment || []).filter(e => e.corridor === corridor)
    : (equipment || []);

  const counts = computeSnapshotCounts(relevantEquipment, validations, inventoryType, snapshotDate);
  const items = buildSnapshotItems(relevantEquipment, validations, inventoryType, snapshotDate);

  // 1) Criar o snapshot principal
  const snapshot = await base44.entities.InventorySnapshot.create({
    snapshot_date: snapshotDate,
    snapshot_time: snapshotTime,
    snapshot_datetime: snapshotDatetime,
    inventory_type: inventoryType,
    session_id: sessionId || "",
    session_number: sessionNumber || "",
    corridor: corridor || "",
    terminal: terminal || "",
    user_ids: JSON.stringify([user?.id].filter(Boolean)),
    user_names: JSON.stringify([user?.full_name].filter(Boolean)),
    ...counts,
    observations: observations || "",
    status: SNAPSHOT_STATUS.CONCLUIDO,
    is_protected: true,
    created_by_id: user?.id || "",
    created_by_name: user?.full_name || "",
    closed_at: snapshotDatetime,
    correction_history: "[]",
  });

  // 2) Criar os itens em lotes de 500
  const itemsWithSnapshot = items.map(it => ({ ...it, snapshot_id: snapshot.id }));
  for (let i = 0; i < itemsWithSnapshot.length; i += 500) {
    const batch = itemsWithSnapshot.slice(i, i + 500);
    await base44.entities.InventorySnapshotItem.bulkCreate(batch);
  }

  return snapshot;
}

/**
 * Verifica se já existe um snapshot para uma data e tipo específicos.
 */
export async function checkSnapshotExists(snapshotDate, inventoryType, corridor) {
  try {
    const existing = await base44.entities.InventorySnapshot.filter(
      { snapshot_date: snapshotDate, inventory_type: inventoryType },
      "-snapshot_datetime", 50
    );
    if (corridor && corridor !== "GERAL" && corridor !== "") {
      return existing.find(s => s.corridor === corridor) || null;
    }
    return existing[0] || null;
  } catch {
    return null;
  }
}

/**
 * Busca snapshots com filtros opcionais.
 */
export async function fetchSnapshots({ dateFrom, dateTo, inventoryType, corridor } = {}) {
  const filter = {};
  if (inventoryType) filter.inventory_type = inventoryType;
  if (dateFrom || dateTo) {
    filter.snapshot_date = {};
    if (dateFrom) filter.snapshot_date.$gte = dateFrom;
    if (dateTo) filter.snapshot_date.$lte = dateTo;
  }

  let snapshots = await base44.entities.InventorySnapshot.filter(
    filter, "-snapshot_date", 500
  );

  if (corridor && corridor !== "GERAL" && corridor !== "") {
    snapshots = snapshots.filter(s => s.corridor === corridor || s.corridor === "");
  }

  return snapshots;
}

/**
 * Busca os itens de um snapshot específico.
 */
export async function fetchSnapshotItems(snapshotId) {
  return await base44.entities.InventorySnapshotItem.filter(
    { snapshot_id: snapshotId }, "-seal_number", 1000
  );
}

/**
 * Compara dois snapshots e seus itens.
 */
export function compareSnapshots(snapshotA, snapshotB, itemsA, itemsB) {
  const mapA = new Map((itemsA || []).filter(i => i.seal_id).map(i => [i.seal_id, i]));
  const mapB = new Map((itemsB || []).filter(i => i.seal_id).map(i => [i.seal_id, i]));
  const allIds = new Set([...mapA.keys(), ...mapB.keys()]);

  const newSeals = [];
  const disappeared = [];
  const statusChanged = [];
  const transferred = [];
  const confirmedNow = [];
  const unconfirmedNow = [];

  for (const id of allIds) {
    const a = mapA.get(id);
    const b = mapB.get(id);
    if (!a && b) {
      newSeals.push(b);
    } else if (a && !b) {
      disappeared.push(a);
    } else if (a && b) {
      if (a.status !== b.status) statusChanged.push({ a, b });
      if ((a.location || "") !== (b.location || "") || (a.corridor || "") !== (b.corridor || "")) {
        transferred.push({ a, b });
      }
      if (!a.validated && b.validated) confirmedNow.push({ a, b });
      if (a.validated && !b.validated) unconfirmedNow.push({ a, b });
    }
  }

  const totalDiff = (snapshotB?.total_seals || 0) - (snapshotA?.total_seals || 0);
  const totalPct = (snapshotA?.total_seals || 0) > 0
    ? (totalDiff / (snapshotA?.total_seals || 1)) * 100
    : 0;

  return {
    snapshotA, snapshotB,
    totalDiff,
    totalPct,
    confirmedDiff: (snapshotB?.confirmed || 0) - (snapshotA?.confirmed || 0),
    newSeals,
    disappeared,
    statusChanged,
    transferred,
    confirmedNow,
    unconfirmedNow,
  };
}

/**
 * Corrige um campo de um snapshot protegido.
 * Guarda o valor anterior, novo valor, motivo, utilizador e data.
 */
export async function correctSnapshotField(snapshot, field, newValue, reason, user) {
  const oldValue = snapshot[field];
  const history = JSON.parse(snapshot.correction_history || "[]");
  history.push({
    field,
    old_value: oldValue,
    new_value: newValue,
    reason,
    user_id: user?.id || "",
    user_name: user?.full_name || "",
    corrected_at: new Date().toISOString(),
  });

  return await base44.entities.InventorySnapshot.update(snapshot.id, {
    [field]: newValue,
    status: SNAPSHOT_STATUS.CORRIGIDO,
    correction_history: JSON.stringify(history),
  });
}

/**
 * Formata data ISO para dd/mm/aaaa.
 */
export function formatSnapshotDate(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("pt-PT");
}

/**
 * Formata data ISO para dd/mm/aaaa hh:mm.
 */
export function formatSnapshotDateTime(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("pt-PT", {
    day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

/**
 * Exporta snapshots históricos para Excel.
 */
export function exportSnapshotsExcel(snapshots) {
  const rows = snapshots.map(s => {
    const userNames = (() => { try { return JSON.parse(s.user_names || "[]").join(", "); } catch { return ""; } })();
    return {
      "Data": formatSnapshotDate(s.snapshot_date),
      "Hora": s.snapshot_time || "",
      "Tipo": s.inventory_type === "diario" ? "Diário" : "Geral",
      "Corredor": s.corridor || "Todos",
      "Terminal": s.terminal || "—",
      "Utilizador(es)": userNames || s.created_by_name || "",
      "Total": s.total_seals || 0,
      "Confirmados": s.confirmed || 0,
      "Não Encontrados": s.not_found || 0,
      "Danificados": s.damaged || 0,
      "Perdidos": s.lost || 0,
      "Em Trânsito": s.in_transit || 0,
      "Em Manutenção": s.in_maintenance || 0,
      "Disponíveis": s.available || 0,
      "Novos": s.new_seals || 0,
      "Reparados": s.repaired || 0,
      "Pendentes": s.pending || 0,
      "Estado": s.status || "",
      "Sessão": s.session_number || "",
      "Observações": s.observations || "",
    };
  });

  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Snapshots Históricos");
  const filename = `Historico_Inventarios_${new Date().toISOString().split("T")[0]}`;
  XLSX.writeFile(wb, `${filename}.xlsx`);
}


export const SNAPSHOT_STATUS_META = {
  rascunho: { label: "Rascunho", color: "bg-slate-100 text-slate-700" },
  concluido: { label: "Concluído", color: "bg-emerald-100 text-emerald-700" },
  corrigido: { label: "Corrigido", color: "bg-amber-100 text-amber-700" },
};

/**
 * Metadados visuais para tipo de inventário.
 */
export const INVENTORY_TYPE_META = {
  diario: { label: "Inventário Diário", color: "bg-blue-100 text-blue-700" },
  geral: { label: "Inventário Geral", color: "bg-purple-100 text-purple-700" },
};