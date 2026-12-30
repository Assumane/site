import {
  FileText, Wrench, Building2, Package, AlertTriangle, ShieldAlert,
  ArrowLeftRight, ClipboardCheck, Hourglass, ClipboardList, UserCheck,
  CheckCircle2, Stamp, Mail, ShieldCheck, BarChart3,
} from "lucide-react";

// 16 modelos institucionais de comunicação do SIGMA-MECTS, SA.
// Cada modelo: { icon, accent, categoryKey, titleKey }
export const SIGMA_NOTIFICATION_TYPES = {
  monthly_report: { icon: FileText, accent: "blue", titleKey: "sigma.type.monthly_report" },
  seal_repair: { icon: Wrench, accent: "blue", titleKey: "sigma.type.seal_repair" },
  cabin_repair: { icon: Building2, accent: "blue", titleKey: "sigma.type.cabin_repair" },
  parts_consumption: { icon: Package, accent: "blue", titleKey: "sigma.type.parts_consumption" },
  stock_min: { icon: AlertTriangle, accent: "orange", titleKey: "sigma.type.stock_min" },
  stock_critical: { icon: ShieldAlert, accent: "red", titleKey: "sigma.type.stock_critical" },
  transfer: { icon: ArrowLeftRight, accent: "blue", titleKey: "sigma.type.transfer" },
  seal_validation: { icon: ClipboardCheck, accent: "blue", titleKey: "sigma.type.seal_validation" },
  seal_unconfirmed: { icon: Hourglass, accent: "orange", titleKey: "sigma.type.seal_unconfirmed" },
  task_management: { icon: ClipboardList, accent: "blue", titleKey: "sigma.type.task_management" },
  task_assignment: { icon: UserCheck, accent: "blue", titleKey: "sigma.type.task_assignment" },
  intervention_done: { icon: CheckCircle2, accent: "green", titleKey: "sigma.type.intervention_done" },
  approval: { icon: Stamp, accent: "blue", titleKey: "sigma.type.approval" },
  rfq: { icon: Mail, accent: "blue", titleKey: "sigma.type.rfq" },
  admin_security: { icon: ShieldCheck, accent: "red", titleKey: "sigma.type.admin_security" },
  performance: { icon: BarChart3, accent: "blue", titleKey: "sigma.type.performance" },
};

// Mapa do tipo legado (entidade Notification) → tipo institucional
export const LEGACY_TYPE_MAP = {
  task_assigned: "task_assignment",
  task_due_soon: "task_management",
  task_overdue: "task_management",
  deadline_change: "task_management",
  meeting_invite: "admin_security",
  meeting_starting: "admin_security",
  meeting_changed: "admin_security",
  meeting_cancelled: "admin_security",
  stock_alert: "stock_min",
  purchase_request: "rfq",
  system: "admin_security",
};

export function resolveType(type) {
  return SIGMA_NOTIFICATION_TYPES[type] ? type : LEGACY_TYPE_MAP[type] || "admin_security";
}

export function typeMeta(type) {
  return SIGMA_NOTIFICATION_TYPES[resolveType(type)] || SIGMA_NOTIFICATION_TYPES.admin_security;
}