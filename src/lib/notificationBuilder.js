// Construtor centralizado de comunicações institucionais SIGMA-MECTS, SA.
// Produz um payload estruturado consumido por <SigmaNotificationTemplate /> e
// pelos modelos de email. Não altera registos nem cálculos — apenas formata.
import { typeMeta, resolveType } from "./notificationTypes";

const fmtDate = (iso) => {
  if (!iso) return null;
  try { return new Date(iso).toLocaleDateString("pt-PT"); } catch { return null; }
};
const fmtDateTime = (iso) => {
  if (!iso) return null;
  try {
    return new Date(iso).toLocaleString("pt-PT", { date: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
  } catch { return null; }
};
const daysSince = (iso) => {
  if (!iso) return 0;
  const ms = Date.now() - new Date(iso).getTime();
  return ms <= 0 ? 0 : Math.floor(ms / 86400000);
};

// Formatação monetária MZN. Devolve null quando o valor não é apurável
// (para que o template apresente "Não apurado" em vez de "0,00 MZN").
export function formatMZN(value) {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  if (Number.isNaN(n)) return null;
  return new Intl.NumberFormat("pt-PT", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n) + " MZN";
}

const moneyOr = (value, t) => {
  const f = formatMZN(value);
  return f || t("sigma.not_appraised");
};

const periodLabel = (iso) => {
  if (!iso) return null;
  try { return new Date(iso).toLocaleDateString("pt-PT", { month: "long", year: "numeric" }); } catch { return null; }
};

// ── Construtores por tipo (dados reais do sistema) ──
function buildStock(part, t, { critical }) {
  const min = Number(part.min_stock ?? 0);
  const current = Number(part.current_stock ?? 0);
  const deficit = Math.max(0, min - current);
  const reorder = Number(part.reorder_point || min);
  const supplier = part.preferred_supplier || part.supplier || part.supplier_email || null;
  const corridor = part.corridor || "—";
  const location = [part.warehouse, part.location].filter(Boolean).join(" · ") || "—";
  const cost = formatMZN(part.cost != null ? part.cost * deficit : null);
  return {
    type: critical ? "stock_critical" : "stock_min",
    title: critical ? t("sigma.type.stock_critical") : t("sigma.type.stock_min"),
    reference: part.code ? `STK-${part.code}` : null,
    issuedAt: new Date().toISOString(),
    period: periodLabel(new Date().toISOString()),
    recipient: t("sigma.recipient.gestor"),
    summary: critical
      ? t("sigma.stock.critical_summary", { part: part.name || "—", corridor })
      : t("sigma.stock.min_summary", { part: part.name || "—", corridor }),
    indicators: [
      { label: t("sigma.stock.current"), value: `${current} ${part.unit || "un"}`, accent: critical ? "red" : "orange" },
      { label: t("sigma.stock.minimum"), value: `${min} ${part.unit || "un"}`, accent: "blue" },
      { label: t("sigma.stock.deficit"), value: `${deficit} ${part.unit || "un"}`, accent: deficit > 0 ? "red" : "green" },
      { label: t("sigma.stock.reorder"), value: `${reorder} ${part.unit || "un"}`, accent: "gray" },
    ],
    tables: [{
      title: t("sigma.stock.article"),
      columns: [t("sigma.stock.article"), t("common.code"), t("sigma.stock.current"), t("sigma.stock.minimum"), t("sigma.stock.deficit"), t("common.region")],
      rows: [[part.name || "—", part.code || "—", String(current), String(min), String(deficit), corridor]],
    }],
    costs: [{ label: t("sigma.stock.replenish_cost"), value: cost || t("sigma.not_appraised") }],
    status: { label: critical ? t("sigma.tone.critical") : t("sigma.tone.warning"), tone: critical ? "critical" : "warning" },
    priority: critical ? "critical" : "high",
    observations: supplier ? t("sigma.stock.supplier", { supplier }) : null,
    recommendations: [t("sigma.stock.action", { action: critical ? t("sigma.stock.urgent") : t("sigma.stock.priority") })],
    link: "/Parts",
  };
}

function buildTaskManagement(wo, t, { overdue }) {
  const due = fmtDate(wo.due_date);
  const days = overdue ? daysSince(wo.due_date) : null;
  return {
    type: "task_management",
    title: overdue ? t("sigma.type.task_management") + " — " + t("sigma.task.overdue") : t("sigma.type.task_management"),
    reference: wo.order_number || null,
    issuedAt: new Date().toISOString(),
    recipient: wo.technician_name || wo.assigned_to || null,
    summary: overdue
      ? t("sigma.task.overdue_summary", { title: wo.title, ref: wo.order_number || "—", due })
      : t("sigma.task.due_summary", { title: wo.title, ref: wo.order_number || "—", due }),
    indicators: [
      { label: t("common.priority"), value: wo.priority || "—", accent: wo.priority === "critica" ? "red" : wo.priority === "alta" ? "orange" : "blue" },
      { label: t("common.status"), value: wo.status || "—", accent: "gray" },
      { label: t("sigma.task.corridor"), value: wo.corridor || "—", accent: "blue" },
      { label: t("sigma.task.overdue_days"), value: days != null ? String(days) : "—", accent: days != null && days > 0 ? "red" : "green" },
    ],
    tables: [{
      title: t("sigma.task.order"),
      columns: [t("sigma.task.order"), t("sigma.task.title_col"), t("common.priority"), t("common.status"), t("sigma.task.corridor"), t("sigma.task.due")],
      rows: [[wo.order_number || "—", wo.title || "—", wo.priority || "—", wo.status || "—", wo.corridor || "—", due || "—"]],
    }],
    costs: [],
    status: { label: overdue ? t("sigma.tone.critical") : t("sigma.tone.warning"), tone: overdue ? "critical" : "warning" },
    priority: overdue ? "high" : "normal",
    observations: wo.notes || null,
    recommendations: [t("sigma.task.proceed")],
    link: "/KanbanBoard",
  };
}

function buildSealRepair(e, t) {
  const overdue = daysSince(e.repair_date || e.entry_date);
  const cost = formatMZN(e.accumulated_cost);
  return {
    type: "seal_repair",
    title: t("sigma.type.seal_repair"),
    reference: e.equipment_number || e.name || null,
    issuedAt: new Date().toISOString(),
    recipient: e.responsible_name || null,
    summary: t("sigma.seal.summary", { name: e.name || "—", ref: e.equipment_number || "—", status: e.status || "—" }),
    indicators: [
      { label: t("sigma.seal.type"), value: e.seal_type || "—", accent: "blue" },
      { label: t("sigma.seal.supplier"), value: e.supplier || "—", accent: "gray" },
      { label: t("sigma.seal.corridor"), value: e.corridor || "—", accent: "blue" },
      { label: t("sigma.seal.days"), value: String(overdue), accent: overdue > 30 ? "red" : "orange" },
    ],
    tables: [{
      title: t("sigma.seal.detail"),
      columns: [t("sigma.seal.name"), t("common.code"), t("sigma.seal.type"), t("common.status"), t("sigma.seal.corridor")],
      rows: [[e.name || "—", e.equipment_number || "—", e.seal_type || "—", e.status || "—", e.corridor || "—"]],
    }],
    costs: cost ? [{ label: t("sigma.seal.accumulated"), value: cost }] : [],
    status: { label: t("sigma.tone.operational"), tone: "operational" },
    priority: "normal",
    observations: e.repair_notes || e.required_repair || null,
    recommendations: [t("sigma.seal.evaluate")],
    link: "/Equipment",
  };
}

function buildTaskAssignment(wo, t) {
  return {
    type: "task_assignment",
    title: t("sigma.type.task_assignment"),
    reference: wo.order_number || null,
    issuedAt: new Date().toISOString(),
    recipient: wo.technician_name || wo.assigned_to || null,
    summary: t("sigma.task.assigned_summary", { title: wo.title, ref: wo.order_number || "—" }),
    indicators: [
      { label: t("common.priority"), value: wo.priority || "—", accent: "blue" },
      { label: t("sigma.task.corridor"), value: wo.corridor || "—", accent: "blue" },
      { label: t("sigma.task.due"), value: fmtDate(wo.due_date) || "—", accent: "orange" },
      { label: t("common.status"), value: wo.status || "—", accent: "gray" },
    ],
    tables: [{
      title: t("sigma.task.order"),
      columns: [t("sigma.task.order"), t("sigma.task.title_col"), t("common.priority"), t("sigma.task.corridor"), t("sigma.task.due")],
      rows: [[wo.order_number || "—", wo.title || "—", wo.priority || "—", wo.corridor || "—", fmtDate(wo.due_date) || "—"]],
    }],
    costs: [],
    status: { label: t("sigma.tone.info"), tone: "info" },
    priority: "normal",
    observations: wo.notes || null,
    recommendations: [],
    link: "/KanbanBoard",
  };
}

function buildMonthlyReport(ctx, t) {
  const { filteredRepaired = [], partConsumption = [], byType = {}, totalCost = 0, monthLabel, corridor, technician, technicians = [], currentUser } = ctx;
  const totalRepaired = filteredRepaired.length;
  const totalConsumables = partConsumption.reduce((s, r) => s + (r.qty || 0), 0);
  const periodRange = monthLabel || periodLabel(new Date().toISOString());

  const corridorLabel = corridor && corridor !== "all" ? corridor : t("sigma.monthly.all_corridors");
  const techLabel = technician && technician !== "all"
    ? (technicians.find(x => x.corporate_email === technician)?.name || technician)
    : t("sigma.monthly.all_technicians");

  const categoryRows = [
    ["Granel", String(byType.Granel || 0)],
    ["Contentor", String(byType.Contentor || 0)],
    ["Combustível", String(byType.Combustivel || 0)],
    [t("sigma.monthly.quantity").toUpperCase() === "QUANTIDADE" ? "TOTAL" : "TOTAL", String(totalRepaired)],
  ];
  const consumptionRows = [
    ...partConsumption.map(r => [r.name || "—", r.code || "—", String(r.qty)]),
    ["TOTAL", "", String(totalConsumables)],
  ];

  const criteriaText = [
    `${t("sigma.monthly.corridor")}: ${corridorLabel}`,
    `${t("sigma.monthly.technicians")}: ${techLabel}`,
    `${t("sigma.monthly.period")}: ${periodRange}`,
  ].join("\n");

  return {
    type: "monthly_report",
    title: t("sigma.monthly.title"),
    reference: `RMR-${periodRange}`,
    issuedAt: new Date().toISOString(),
    period: periodRange,
    recipient: currentUser?.full_name || "Exmos. Senhores",
    summary: t("sigma.monthly.intro"),
    indicators: [
      { label: t("sigma.monthly.repaired_total"), value: `${totalRepaired} ${t("sigma.monthly.units")}`, accent: totalRepaired > 0 ? "green" : "gray" },
      { label: t("sigma.monthly.consumables_total"), value: `${totalConsumables} ${t("sigma.monthly.units")}`, accent: totalConsumables > 0 ? "orange" : "gray" },
      { label: t("sigma.type.parts_consumption"), value: String(partConsumption.length), accent: "blue" },
      { label: t("sigma.monthly.total_cost"), value: totalCost > 0 ? formatMZN(totalCost) : t("sigma.not_appraised"), accent: totalCost > 0 ? "green" : "gray" },
    ],
    tables: [
      { title: t("sigma.monthly.by_category"), columns: [t("sigma.monthly.category"), t("sigma.monthly.quantity")], rows: categoryRows },
      { title: t("sigma.monthly.consumption"), columns: [t("sigma.monthly.part"), t("common.code"), t("sigma.monthly.quantity")], rows: consumptionRows },
    ],
    costs: [{ label: t("sigma.monthly.total_cost"), value: totalCost > 0 ? formatMZN(totalCost) : t("sigma.not_appraised") }],
    status: { label: t("sigma.tone.info"), tone: "info" },
    priority: "normal",
    observations: `${t("sigma.monthly.criteria")}\n${criteriaText}\n\n${t("sigma.monthly.observations")}`,
    recommendations: [],
    link: null,
  };
}

// ── Construtor público ──
// type: tipo institucional ou tipo legado; entity: registo real; opts: { t, critical, overdue }
export function buildInstitutionalNotification(type, entity, opts = {}) {
  const { t = (k) => k, critical = false, overdue = false } = opts;
  const itype = resolveType(type);

  if (itype === "stock_critical" || itype === "stock_min") return buildStock(entity, t, { critical: itype === "stock_critical" ? true : critical });
  if (itype === "seal_repair") return buildSealRepair(entity, t);
  if (itype === "task_management") return buildTaskManagement(entity, t, { overdue });
  if (itype === "task_assignment") return buildTaskAssignment(entity, t);
  if (itype === "monthly_report") return buildMonthlyReport(entity, t);

  // Fallback genérico institucional (para os restantes modelos sem entity dedicada)
  const meta = typeMeta(itype);
  return {
    type: itype,
    title: t(meta.titleKey),
    reference: entity?.order_number || entity?.code || entity?.equipment_number || null,
    issuedAt: new Date().toISOString(),
    recipient: entity?.technician_name || entity?.responsible_name || null,
    summary: entity?.title || entity?.name || t("sigma.generic.summary"),
    indicators: [],
    tables: [],
    costs: [],
    status: { label: t("sigma.tone.info"), tone: "info" },
    priority: "normal",
    observations: entity?.notes || null,
    recommendations: [],
    link: null,
  };
}

// Converte uma notificação persistida (entidade Notification) + entity opcional
// num payload institucional para o template.
export function legacyToTemplateData(notification, entity, t) {
  if (!notification) return null;
  const itype = resolveType(notification.type);
  // Se houver entidade relacionada, deriva o conteúdo rico
  if (entity) {
    const isStockCritical = notification.type === "stock_alert" && notification.priority === "high";
    const isOverdue = notification.type === "task_overdue";
    if (itype === "stock_critical" || itype === "stock_min") return buildInstitutionalNotification("stock_alert", entity, { t, critical: isStockCritical });
    if (itype === "seal_repair") return buildInstitutionalNotification("seal_repair", entity, { t });
    if (itype === "task_management") return buildInstitutionalNotification("task_management", entity, { t, overdue: isOverdue });
    if (itype === "task_assignment") return buildInstitutionalNotification("task_assignment", entity, { t });
  }
  // Sem entidade: monta a partir dos campos disponíveis da notificação
  const meta = typeMeta(itype);
  return {
    type: itype,
    title: notification.title || t(meta.titleKey),
    reference: notification.entity_id ? notification.entity_id.slice(-8).toUpperCase() : null,
    issuedAt: notification.created_date || new Date().toISOString(),
    recipient: notification.user_name || null,
    summary: notification.message || "",
    indicators: [],
    tables: [],
    costs: [],
    status: { label: t("sigma.tone.info"), tone: "info" },
    priority: notification.priority || "normal",
    observations: null,
    recommendations: [],
    link: notification.link || null,
  };
}