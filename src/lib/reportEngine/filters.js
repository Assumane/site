/**
 * Configuração de filtros avançados por tipo de relatório + aplicação central.
 * Cada relatório declara os filtros disponíveis; o componente renderiza-os
 * dinamicamente e applyAdvancedFilters pré-filtra o rawData antes do cálculo.
 */

export const FILTER_DEFS = {
  period: { label: "Período", type: "period" },
  corridor: { label: "Corredor", type: "select", options: ["Norte", "Centro", "Sul"] },
  terminal: { label: "Terminal/Site", type: "dynamic", source: "terminals" },
  status: { label: "Estado/Status", type: "dynamic", source: "statuses" },
  seal_type: { label: "Tipo de Selo", type: "dynamic", source: "seal_types" },
  type: { label: "Tipo", type: "dynamic", source: "types" },
  category: { label: "Categoria", type: "dynamic", source: "categories" },
  technician: { label: "Técnico/Responsável", type: "dynamic", source: "technicians" },
  supervisor: { label: "Supervisor", type: "dynamic", source: "supervisors" },
  user: { label: "Utilizador", type: "dynamic", source: "users" },
  manufacturer: { label: "Fabricante", type: "dynamic", source: "manufacturers" },
  model: { label: "Modelo", type: "dynamic", source: "models" },
  number_id: { label: "Número/ID", type: "text" },
  priority: { label: "Prioridade", type: "select", options: ["baixa", "media", "alta", "critica"] },
  criticality: { label: "Criticidade", type: "select", options: ["baixa", "media", "alta", "critica"] },
  maint_status: { label: "Situação de Manutenção", type: "select", options: ["agendada", "em_execucao", "concluida", "cancelada", "atrasada"] },
  inv_status: { label: "Situação de Inventário", type: "select", options: ["confirmado", "pendente", "fantasma"] },
  action: { label: "Operação", type: "dynamic", source: "actions" },
};

/** Configuração de filtros por tipo de relatório. */
export const REPORT_FILTER_CONFIG = {
  executive: ["period", "corridor", "terminal"],
  seals: ["period", "corridor", "terminal", "status", "seal_type", "manufacturer", "model", "number_id", "inv_status"],
  cabins: ["period", "corridor", "terminal", "status", "type", "technician", "priority", "maint_status"],
  maintenance: ["period", "corridor", "terminal", "status", "type", "technician", "priority"],
  stock: ["period", "corridor", "terminal", "category", "manufacturer", "criticality"],
  assets: ["period", "corridor", "terminal", "status", "seal_type", "manufacturer", "model", "number_id"],
  audit: ["period", "corridor", "user", "action"],
};

/** Constrói as opções dinâmicas para um filtro com base no rawData. */
export function getFilterOptions(source, rawData) {
  if (!rawData) return [];
  switch (source) {
    case "terminals": {
      const set = new Set();
      for (const c of rawData.cabins || []) { if (c.terminal) set.add(c.terminal); if (c.location) set.add(c.location); }
      for (const e of rawData.equipment || []) { if (e.current_location) set.add(e.current_location); if (e.location) set.add(e.location); }
      return [...set].filter(Boolean).sort();
    }
    case "statuses": {
      const set = new Set();
      for (const e of rawData.equipment || []) set.add(e.status);
      for (const c of rawData.cabins || []) set.add(c.status);
      for (const w of rawData.workOrders || []) set.add(w.status);
      for (const w of rawData.cabinWorkOrders || []) set.add(w.status);
      return [...set].filter(Boolean).sort();
    }
    case "seal_types": {
      const set = new Set();
      for (const e of rawData.equipment || []) if (e.seal_type) set.add(e.seal_type);
      return [...set].filter(Boolean).sort();
    }
    case "types": {
      const set = new Set();
      for (const w of rawData.workOrders || []) if (w.type) set.add(w.type);
      for (const w of rawData.cabinWorkOrders || []) if (w.type) set.add(w.type);
      for (const m of rawData.cabinMaintenance || []) if (m.type) set.add(m.type);
      return [...set].filter(Boolean).sort();
    }
    case "categories": {
      const set = new Set();
      for (const p of rawData.parts || []) if (p.category) set.add(p.category);
      return [...set].filter(Boolean).sort();
    }
    case "technicians": {
      const set = new Set();
      for (const w of rawData.workOrders || []) { if (w.technician_name) set.add(w.technician_name); if (w.responsible_name) set.add(w.responsible_name); }
      for (const w of rawData.cabinWorkOrders || []) { if (w.technician_name) set.add(w.technician_name); if (w.responsible_name) set.add(w.responsible_name); }
      for (const t of rawData.technicians || []) if (t.name) set.add(t.name);
      return [...set].filter(Boolean).sort();
    }
    case "supervisors": {
      const set = new Set();
      for (const s of rawData.supervisors || []) if (s.name) set.add(s.name);
      return [...set].filter(Boolean).sort();
    }
    case "users": {
      const set = new Set();
      for (const u of rawData.userActivity || []) if (u.user_name) set.add(u.user_name);
      for (const l of rawData.auditLogs || []) if (l.user_name) set.add(l.user_name);
      return [...set].filter(Boolean).sort();
    }
    case "manufacturers": {
      const set = new Set();
      for (const e of rawData.equipment || []) if (e.supplier) set.add(e.supplier);
      for (const p of rawData.parts || []) if (p.brand) set.add(p.brand);
      return [...set].filter(Boolean).sort();
    }
    case "models": {
      const set = new Set();
      for (const e of rawData.equipment || []) if (e.model) set.add(e.model);
      for (const p of rawData.parts || []) if (p.model) set.add(p.model);
      return [...set].filter(Boolean).sort();
    }
    case "actions": {
      const set = new Set();
      for (const l of rawData.auditLogs || []) if (l.action) set.add(l.action);
      return [...set].filter(Boolean).sort();
    }
    default:
      return [];
  }
}

/** Estado inicial dos filtros para um tipo de relatório. */
export function initialFilters(reportType) {
  const cfg = REPORT_FILTER_CONFIG[reportType] || [];
  const f = { period: "this_month", corridor: "all", customStart: "", customEnd: "" };
  for (const key of cfg) {
    if (key === "period" || key === "corridor") continue;
    f[key] = FILTER_DEFS[key]?.type === "text" ? "" : "all";
  }
  return f;
}

/** Aplica os filtros avançados ao rawData, devolvendo cópias filtradas. */
export function applyAdvancedFilters(rawData, filters) {
  if (!rawData) return rawData;
  const out = { ...rawData };

  const match = (val, filterVal) => !filterVal || filterVal === "all" || val === filterVal;
  const matchText = (val, filterVal) => !filterVal || !filterVal.trim() || (val && String(val).toLowerCase().includes(filterVal.trim().toLowerCase()));

  if (filters.corridor && filters.corridor !== "all") {
    out.equipment = (out.equipment || []).filter((e) => e.corridor === filters.corridor);
    out.cabins = (out.cabins || []).filter((c) => c.corridor === filters.corridor);
    out.workOrders = (out.workOrders || []).filter((w) => w.corridor === filters.corridor);
    out.cabinWorkOrders = (out.cabinWorkOrders || []).filter((w) => w.corridor === filters.corridor);
    out.parts = (out.parts || []).filter((p) => p.corridor === filters.corridor);
    out.partMovements = (out.partMovements || []).filter((m) => m.corridor === filters.corridor);
    out.sealMovements = (out.sealMovements || []).filter((m) => m.corridor === filters.corridor);
    out.cabinMaintenance = (out.cabinMaintenance || []).filter((m) => m.corridor === filters.corridor);
    out.cabinInspections = (out.cabinInspections || []).filter((i) => i.corridor === filters.corridor);
    out.purchaseRequests = (out.purchaseRequests || []).filter((p) => p.corridor === filters.corridor);
  }

  if (filters.terminal && filters.terminal !== "all") {
    const t = filters.terminal;
    out.cabins = (out.cabins || []).filter((c) => c.terminal === t || c.location === t);
    out.equipment = (out.equipment || []).filter((e) => e.current_location === t || e.location === t);
    out.cabinWorkOrders = (out.cabinWorkOrders || []).filter((w) => {
      const cabin = (rawData.cabins || []).find((c) => c.id === w.cabin_id);
      return cabin && (cabin.terminal === t || cabin.location === t);
    });
  }

  if (filters.status && filters.status !== "all") {
    const s = filters.status;
    out.equipment = (out.equipment || []).filter((e) => e.status === s);
    out.cabins = (out.cabins || []).filter((c) => c.status === s);
    out.workOrders = (out.workOrders || []).filter((w) => w.status === s);
    out.cabinWorkOrders = (out.cabinWorkOrders || []).filter((w) => w.status === s);
  }

  if (filters.seal_type && filters.seal_type !== "all") {
    out.equipment = (out.equipment || []).filter((e) => e.seal_type === filters.seal_type);
  }

  if (filters.type && filters.type !== "all") {
    const t = filters.type;
    out.workOrders = (out.workOrders || []).filter((w) => w.type === t);
    out.cabinWorkOrders = (out.cabinWorkOrders || []).filter((w) => w.type === t);
    out.cabinMaintenance = (out.cabinMaintenance || []).filter((m) => m.type === t);
  }

  if (filters.category && filters.category !== "all") {
    out.parts = (out.parts || []).filter((p) => p.category === filters.category);
  }

  if (filters.technician && filters.technician !== "all") {
    const t = filters.technician;
    const tEq = (arr) => arr.filter((w) => w.technician_name === t || w.responsible_name === t);
    out.workOrders = tEq(out.workOrders || []);
    out.cabinWorkOrders = tEq(out.cabinWorkOrders || []);
    out.cabinMaintenance = (out.cabinMaintenance || []).filter((m) => m.technician_name === t);
  }

  if (filters.supervisor && filters.supervisor !== "all") {
    out.supervisors = (out.supervisors || []).filter((s) => s.name === filters.supervisor);
  }

  if (filters.user && filters.user !== "all") {
    const u = filters.user;
    out.userActivity = (out.userActivity || []).filter((a) => a.user_name === u);
    out.auditLogs = (out.auditLogs || []).filter((l) => l.user_name === u);
  }

  if (filters.manufacturer && filters.manufacturer !== "all") {
    const m = filters.manufacturer;
    out.equipment = (out.equipment || []).filter((e) => e.supplier === m);
    out.parts = (out.parts || []).filter((p) => p.brand === m);
  }

  if (filters.model && filters.model !== "all") {
    const m = filters.model;
    out.equipment = (out.equipment || []).filter((e) => e.model === m);
    out.parts = (out.parts || []).filter((p) => p.model === m);
  }

  if (filters.number_id && filters.number_id.trim()) {
    const n = filters.number_id.trim().toLowerCase();
    out.equipment = (out.equipment || []).filter((e) =>
      (e.equipment_number || "").toLowerCase().includes(n) ||
      (e.name || "").toLowerCase().includes(n) ||
      (e.qr_code || "").toLowerCase().includes(n)
    );
  }

  if (filters.priority && filters.priority !== "all") {
    const p = filters.priority;
    out.workOrders = (out.workOrders || []).filter((w) => w.priority === p);
    out.cabinWorkOrders = (out.cabinWorkOrders || []).filter((w) => w.priority === p);
    out.cabinMaintenance = (out.cabinMaintenance || []).filter((m) => m.priority === p);
  }

  if (filters.criticality && filters.criticality !== "all") {
    out.parts = (out.parts || []).filter((p) => p.criticality === filters.criticality);
  }

  if (filters.maint_status && filters.maint_status !== "all") {
    out.cabinMaintenance = (out.cabinMaintenance || []).filter((m) => m.status === filters.maint_status);
  }

  if (filters.inv_status && filters.inv_status !== "all") {
    out.equipment = (out.equipment || []).filter((e) => e.inventory_status === filters.inv_status);
  }

  if (filters.action && filters.action !== "all") {
    out.auditLogs = (out.auditLogs || []).filter((l) => l.action === filters.action);
  }

  return out;
}