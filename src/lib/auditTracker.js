import { base44 } from "@/api/base44Client";
import { getDeviceInfo, getIPLocation } from "./deviceInfo";

const state = { initialized: false, user: null, activityId: null, sessionId: null, deviceInfo: null, ipInfo: null, currentPage: null };
const activityReadyListeners = new Set();

const TRACKED = ["Equipment","Part","Technician","Supervisor","Logistics","PreventiveMaintenance","DailyReport","RFQ","Meeting","ChatMessage","Customization","UserPermission","PartMovement"];
let interceptionDone = false;

function truncateJSON(obj, maxLen = 2000) {
  if (!obj) return "";
  try {
    const s = JSON.stringify(obj);
    return s.length > maxLen ? s.substring(0, maxLen) + "..." : s;
  } catch { return ""; }
}

function actionVerb(action) {
  const v = { login:"Login",logout:"Logout",create:"Criou",update:"Editou",delete:"Eliminou",approve:"Aprovou",print:"Imprimiu",export:"Exportou",upload:"Carregou",download:"Descarregou",password_change:"Alterou palavra-passe",permission_change:"Alterou permissões",page_view:"Abriu",search:"Pesquisou" };
  return v[action] || action;
}

export async function initSession(user) {
  if (!user || state.initialized) return;
  state.initialized = true;
  state.user = user;
  const [deviceInfo, ipInfo] = await Promise.all([Promise.resolve(getDeviceInfo()), getIPLocation()]);
  state.deviceInfo = deviceInfo;
  state.ipInfo = ipInfo;
  const now = new Date().toISOString();
  const sessionId = `sess-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  state.sessionId = sessionId;
  const locFields = ipInfo.lat != null && ipInfo.lng != null ? { ip_lat: ipInfo.lat, ip_lng: ipInfo.lng } : {};
  try {
    const act = await base44.entities.UserActivity.create({
      user_id: user.id, user_name: user.full_name || user.email, user_email: user.email, user_role: user.role || "user",
      session_id: sessionId, is_online: true, last_seen: now, login_time: now,
      current_page: "Dashboard", last_action: "Login", last_action_time: now,
      ip_address: ipInfo.ip, city: ipInfo.city, country: ipInfo.country,
      device: deviceInfo.device, browser: deviceInfo.browser, os: deviceInfo.os,
      ...locFields,
    });
    state.activityId = act.id;
    activityReadyListeners.forEach((listener) => listener());
  } catch {}
  try {
    await base44.entities.UserSession.create({
      user_id: user.id, user_name: user.full_name || user.email, user_email: user.email, user_role: user.role || "user",
      session_id: sessionId, login_time: now, ip_address: ipInfo.ip, city: ipInfo.city, country: ipInfo.country,
      device: deviceInfo.device, browser: deviceInfo.browser, os: deviceInfo.os, end_reason: "unknown",
      ...locFields,
    });
  } catch {}
  logAction("login", null, null, "Login", null, null, 0, locFields);
  checkLoginAlerts(user, ipInfo);
  setupInterception();
  return state.activityId;
}

export function getActivityId() { return state.activityId; }

export function onActivityReady(listener) {
  activityReadyListeners.add(listener);
  if (state.activityId) listener();
  return () => activityReadyListeners.delete(listener);
}

export async function heartbeat() {
  if (!state.activityId) return;
  try { await base44.entities.UserActivity.update(state.activityId, { last_seen: new Date().toISOString(), is_online: true }); } catch {}
}

export async function trackPageView(pageName) {
  if (!state.activityId || pageName === state.currentPage) return;
  state.currentPage = pageName;
  const now = new Date().toISOString();
  try {
    await base44.entities.UserActivity.update(state.activityId, {
      current_page: pageName, last_action: `Abriu ${pageName}`, last_action_time: now, last_seen: now,
    });
  } catch {}
  logAction("page_view", null, null, pageName, null, null, 0);
}

export async function logAction(action, entityType, recordId, recordName, oldValues, newValues, durationMs, locFields) {
  if (!state.user) return;
  const now = new Date().toISOString();
  const loc = locFields || (action === "login" && state.ipInfo?.lat != null && state.ipInfo?.lng != null
    ? { ip_lat: state.ipInfo.lat, ip_lng: state.ipInfo.lng }
    : {});
  try {
    await base44.entities.AuditLog.create({
      session_id: state.sessionId || "", user_id: state.user.id, user_name: state.user.full_name || state.user.email,
      user_email: state.user.email, user_role: state.user.role || "user", timestamp: now,
      ip_address: state.ipInfo?.ip || "", city: state.ipInfo?.city || "", country: state.ipInfo?.country || "",
      device: state.deviceInfo?.device || "", browser: state.deviceInfo?.browser || "", os: state.deviceInfo?.os || "",
      page: state.currentPage || "", module: entityType || "", action,
      entity_type: entityType || "", record_id: recordId || "", record_name: recordName || "",
      old_values: truncateJSON(oldValues), new_values: truncateJSON(newValues), duration_ms: durationMs || 0,
      ...loc,
    });
  } catch {}
  if (state.activityId && action !== "login" && action !== "logout" && action !== "page_view") {
    try {
      await base44.entities.UserActivity.update(state.activityId, {
        last_action: `${actionVerb(action)} ${recordName || entityType || ""}`.trim(),
        last_action_time: now, last_seen: now,
      });
    } catch {}
  }
}

export async function endSession() {
  if (!state.activityId) return;
  const now = new Date().toISOString();
  logAction("logout", null, null, "Logout", null, null, 0);
  try { await base44.entities.UserActivity.update(state.activityId, { is_online: false, last_seen: now, last_action: "Logout", last_action_time: now }); } catch {}
  try {
    const sessions = await base44.entities.UserSession.filter({ session_id: state.sessionId });
    if (sessions.length > 0) {
      const s = sessions[0];
      const dur = Math.round((new Date(now) - new Date(s.login_time)) / 60000);
      await base44.entities.UserSession.update(s.id, { logout_time: now, duration_minutes: dur, end_reason: "manual_logout" });
    }
  } catch {}
  state.initialized = false; state.activityId = null; state.sessionId = null; state.currentPage = null;
}

function setupInterception() {
  if (interceptionDone) return;
  interceptionDone = true;
  TRACKED.forEach(name => {
    const entity = base44.entities[name];
    if (!entity) return;
    const origCreate = entity.create.bind(entity);
    entity.create = async function(data) {
      const start = Date.now();
      const result = await origCreate(data);
      logAction("create", name, result?.id, data?.name || data?.title || data?.equipment_number || name, null, data, Date.now() - start);
      return result;
    };
    const origUpdate = entity.update.bind(entity);
    entity.update = async function(id, data) {
      const start = Date.now();
      let old = null;
      try { old = await entity.get(id); } catch {}
      const result = await origUpdate(id, data);
      logAction("update", name, id, old?.name || old?.title || old?.equipment_number || name, old, data, Date.now() - start);
      if (name === "UserPermission") createAlert("permission_change", `Permissões alteradas por ${state.user?.full_name || ""}`, "high");
      if (name === "Customization") createAlert("critical_config_change", `Configuração crítica alterada por ${state.user?.full_name || ""}`, "medium");
      return result;
    };
    const origDelete = entity.delete.bind(entity);
    entity.delete = async function(id) {
      const start = Date.now();
      let old = null;
      try { old = await entity.get(id); } catch {}
      const result = await origDelete(id);
      logAction("delete", name, id, old?.name || old?.title || old?.equipment_number || name, old, null, Date.now() - start);
      return result;
    };
    const origDeleteMany = entity.deleteMany.bind(entity);
    entity.deleteMany = async function(query) {
      const start = Date.now();
      let count = 0;
      try { count = (await entity.filter(query)).length; } catch {}
      const result = await origDeleteMany(query);
      logAction("delete", name, null, `${count} registos`, null, null, Date.now() - start);
      if (count >= 5) createAlert("mass_deletion", `${count} registos de ${name} eliminados por ${state.user?.full_name || ""}`, "high");
      return result;
    };
  });
}

async function createAlert(type, details, severity) {
  if (!state.user) return;
  try {
    await base44.entities.SecurityAlert.create({
      alert_type: type, user_id: state.user.id, user_name: state.user.full_name || state.user.email,
      user_role: state.user.role || "user", severity, details,
      ip_address: state.ipInfo?.ip || "", city: state.ipInfo?.city || "",
      timestamp: new Date().toISOString(), resolved: false,
    });
  } catch {}
}

async function checkLoginAlerts(user, ipInfo) {
  const now = new Date();
  const hour = now.getHours();
  if (hour < 6 || hour >= 22) createAlert("off_hours_login", `Login fora do horário permitido (${hour}:${String(now.getMinutes()).padStart(2,"0")})`, "medium");
  try {
    const prev = await base44.entities.UserSession.filter({ user_id: user.id });
    if (prev.length > 0 && ipInfo.city && ipInfo.city !== "Desconhecida") {
      const cities = new Set(prev.map(s => s.city).filter(Boolean));
      if (!cities.has(ipInfo.city)) createAlert("unusual_location", `Login a partir de ${ipInfo.city}, ${ipInfo.country} (localização incomum)`, "high");
    }
  } catch {}
  try {
    const active = await base44.entities.UserActivity.filter({ user_id: user.id, is_online: true });
    if (active.length > 1) createAlert("multiple_logins", `Múltiplas sessões simultâneas (${active.length})`, "medium");
  } catch {}
}

export async function logExport(format, module, count) {
  logAction("export", module, null, `${format.toUpperCase()} - ${module} (${count} registos)`, null, null, 0);
  if (count >= 50) createAlert("mass_export", `Exportação massiva: ${count} registos de ${module} em ${format}`, "medium");
}