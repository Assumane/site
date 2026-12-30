/**
 * Fetches all entity data needed by the Reports Center.
 * RLS already enforces regional access at the database level,
 * so no manual corridor filtering is needed for access control.
 * Report-level filters (corridor, date, etc.) are applied in reportsKpis.js.
 */
import { base44 } from "@/api/base44Client";

const FETCH_LIMIT = 10000;

/** Entidades usadas pelo enhanceReport (rankings, tendências, insights) */
const ENHANCEMENT_ENTITIES = [
  "workOrders", "cabinWorkOrders", "sealMovements", "cabins", "equipment", "parts",
];

/** Entidades necessárias por tipo de relatório (inclui base de enriquecimento) */
export const REPORT_ENTITIES = {
  executive: [...ENHANCEMENT_ENTITIES, "partMovements", "purchaseRequests"],
  seals: [...ENHANCEMENT_ENTITIES],
  cabins: [...ENHANCEMENT_ENTITIES, "cabinMaintenance", "cabinInspections"],
  maintenance: [...ENHANCEMENT_ENTITIES],
  stock: [...ENHANCEMENT_ENTITIES, "partMovements"],
  assets: [...ENHANCEMENT_ENTITIES],
  audit: [...ENHANCEMENT_ENTITIES, "userActivity", "auditLogs"],
};

const ENTITY_FETCHERS = {
  equipment: () => base44.entities.Equipment.list("-created_date", FETCH_LIMIT).catch(() => []),
  cabins: () => base44.entities.Cabin.list("-created_date", FETCH_LIMIT).catch(() => []),
  workOrders: () => base44.entities.WorkOrder.list("-created_date", FETCH_LIMIT).catch(() => []),
  cabinWorkOrders: () => base44.entities.CabinWorkOrder.list("-created_date", FETCH_LIMIT).catch(() => []),
  parts: () => base44.entities.Part.list("-created_date", FETCH_LIMIT).catch(() => []),
  partMovements: () => base44.entities.PartMovement.list("-created_date", FETCH_LIMIT).catch(() => []),
  preventive: () => base44.entities.PreventiveMaintenance.list("-created_date", FETCH_LIMIT).catch(() => []),
  sealMovements: () => base44.entities.SealMovement.list("-created_date", FETCH_LIMIT).catch(() => []),
  cabinMaintenance: () => base44.entities.CabinMaintenance.list("-created_date", FETCH_LIMIT).catch(() => []),
  cabinInspections: () => base44.entities.CabinInspection.list("-created_date", FETCH_LIMIT).catch(() => []),
  purchaseRequests: () => base44.entities.PurchaseRequest.list("-created_date", FETCH_LIMIT).catch(() => []),
  dailyReports: () => base44.entities.DailyReport.list("-created_date", FETCH_LIMIT).catch(() => []),
  userActivity: () => base44.entities.UserActivity.list("-created_date", FETCH_LIMIT).catch(() => []),
  auditLogs: () => base44.entities.AuditLog.list("-created_date", FETCH_LIMIT).catch(() => []),
  technicians: () => base44.entities.Technician.list("-created_date", FETCH_LIMIT).catch(() => []),
};

const ALL_ENTITY_KEYS = Object.keys(ENTITY_FETCHERS);

/**
 * Fetches entities relevant to reporting in parallel.
 * If reportType is provided, fetches only the entities needed for that report
 * (plus the enhancement base), avoiding rate-limit failures from over-fetching.
 * Returns an object with arrays keyed by entity name.
 */
export async function fetchAllReportData(reportType) {
  const keys = reportType && REPORT_ENTITIES[reportType]
    ? [...new Set([...REPORT_ENTITIES[reportType], ...ENHANCEMENT_ENTITIES])]
    : ALL_ENTITY_KEYS;

  const results = await Promise.all(keys.map((k) => ENTITY_FETCHERS[k]()));
  const out = {};
  for (let i = 0; i < keys.length; i++) {
    out[keys[i]] = results[i] || [];
  }
  // Ensure enhancement entities always exist (even if not fetched) to avoid crashes
  for (const k of ALL_ENTITY_KEYS) {
    if (!(k in out)) out[k] = [];
  }
  return out;
}

/** Applies corridor filter to an array of records that have a `corridor` field */
export function filterByCorridor(records, corridor) {
  if (!corridor || corridor === "all") return records;
  return records.filter((r) => r.corridor === corridor);
}

/** Checks if a record falls within a date range based on a date field */
export function filterByDateRange(records, dateField, start, end) {
  if (!start || !end) return records;
  return records.filter((r) => {
    const d = r[dateField] ? new Date(r[dateField]) : null;
    if (!d || isNaN(d)) return false;
    return d >= start && d <= end;
  });
}

/** Groups records by a field and returns { value: count } */
export function groupCount(records, field) {
  const map = {};
  for (const r of records) {
    const key = r[field] || "N/A";
    map[key] = (map[key] || 0) + 1;
  }
  return map;
}

/** Computes MTTR (Mean Time To Repair) in hours from work orders */
export function computeMTTR(workOrders) {
  const completed = workOrders.filter((w) => w.started_at && w.completed_at);
  if (completed.length === 0) return 0;
  const totalHours = completed.reduce((sum, w) => {
    const start = new Date(w.started_at).getTime();
    const end = new Date(w.completed_at).getTime();
    return sum + (end - start) / 3600000;
  }, 0);
  return totalHours / completed.length;
}

/** Computes MTBF (Mean Time Between Failures) in days */
export function computeMTBF(workOrders) {
  const failures = workOrders
    .filter((w) => w.type === "correctiva" && w.created_date)
    .sort((a, b) => new Date(a.created_date) - new Date(b.created_date));
  if (failures.length < 2) return 0;
  let totalDays = 0;
  for (let i = 1; i < failures.length; i++) {
    totalDays += (new Date(failures[i].created_date) - new Date(failures[i - 1].created_date)) / 86400000;
  }
  return totalDays / (failures.length - 1);
}