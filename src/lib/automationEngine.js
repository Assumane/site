import { base44 } from "@/api/base44Client";
import { TRIGGER_ENTITIES } from "./automationConfig";

let initialized = false;
let automations = [];
let unsubs = [];
const executing = new Set();
let scheduledTimer = null;

export async function initAutomationEngine(user) {
  if (initialized || !user || user.role !== "admin") return;
  initialized = true;
  await loadAutomations();
  setupSubscriptions(user);
  setupScheduledChecks(user);
}

export function stopAutomationEngine() {
  unsubs.forEach(u => { try { u(); } catch {} });
  unsubs = [];
  if (scheduledTimer) { clearInterval(scheduledTimer); scheduledTimer = null; }
  initialized = false;
  automations = [];
}

async function loadAutomations() {
  try { automations = await base44.entities.Automation.filter({ enabled: true }); } catch { automations = []; }
}

function setupSubscriptions(user) {
  TRIGGER_ENTITIES.forEach(({ key }) => {
    const entity = base44.entities[key];
    if (!entity) return;
    const unsub = entity.subscribe((e) => handleEntityEvent(key, e, user));
    unsubs.push(unsub);
  });
  const unsubAuto = base44.entities.Automation.subscribe(() => loadAutomations());
  unsubs.push(unsubAuto);
}

function setupScheduledChecks(user) {
  scheduledTimer = setInterval(async () => {
    for (const auto of automations) {
      let cfg; try { cfg = JSON.parse(auto.config || "{}"); } catch { continue; }
      if (cfg.trigger?.type !== "scheduled") continue;
      const ent = cfg.trigger.entity;
      if (!ent || !base44.entities[ent]) continue;
      try {
        const records = await base44.entities[ent].list("-created_date", 50);
        for (const r of records) {
          if (evaluateConditions(cfg.conditions || [], r)) {
            await executeAutomation(auto, r, user, ent);
          }
        }
      } catch {}
    }
  }, 5 * 60 * 1000);
}

async function handleEntityEvent(entityType, event, user) {
  const record = event.data;
  for (const auto of automations) {
    if (!auto.enabled) continue;
    let cfg; try { cfg = JSON.parse(auto.config || "{}"); } catch { continue; }
    const trigger = cfg.trigger || {};
    if (trigger.entity && trigger.entity !== entityType) continue;
    if (!matchesTriggerType(trigger.type, event.type, record)) continue;
    if (!evaluateConditions(cfg.conditions || [], record)) continue;
    await executeAutomation(auto, record, user, entityType);
  }
}

function matchesTriggerType(triggerType, eventType, record) {
  const map = { entity_created: "create", entity_updated: "update", entity_deleted: "delete", field_changed: "update", stock_low: ["create", "update"] };
  const expected = map[triggerType];
  if (triggerType === "stock_low") {
    if (!Array.isArray(expected) || !expected.includes(eventType)) return false;
    return record?.current_stock <= record?.min_stock;
  }
  return expected === eventType;
}

function evaluateConditions(conditions, record) {
  return conditions.every(c => {
    const val = record?.[c.field];
    switch (c.operator) {
      case "equals": return String(val) === String(c.value);
      case "not_equals": return String(val) !== String(c.value);
      case "greater_than": return Number(val) > Number(c.value);
      case "less_than": return Number(val) < Number(c.value);
      case "greater_or_equal": return Number(val) >= Number(c.value);
      case "less_or_equal": return Number(val) <= Number(c.value);
      case "contains": return String(val || "").toLowerCase().includes(String(c.value).toLowerCase());
      case "is_empty": return !val || val === "";
      case "is_not_empty": return !!val && val !== "";
      case "days_until": { if (!val) return false; const d = (new Date(val) - new Date()) / 86400000; return d >= 0 && d <= Number(c.value); }
      case "days_since": { if (!val) return false; const d = (new Date() - new Date(val)) / 86400000; return d >= 0 && d <= Number(c.value); }
      default: return false;
    }
  });
}

async function executeAutomation(auto, record, user, entityType) {
  if (executing.has(auto.id)) return;
  executing.add(auto.id);
  let cfg; try { cfg = JSON.parse(auto.config || "{}"); } catch { executing.delete(auto.id); return; }
  const actions = cfg.actions || [];
  const ctx = { user, record, automation: auto, entityType };
  let success = true, error = null, executed = 0;
  for (const action of actions) {
    try { await executeAction(action, ctx); executed++; }
    catch (e) { success = false; error = e.message || String(e); break; }
  }
  try {
    await base44.entities.Automation.update(auto.id, {
      execution_count: (auto.execution_count || 0) + 1,
      last_executed: new Date().toISOString(),
      last_status: success ? "success" : "failed",
    });
  } catch {}
  try {
    await base44.entities.AutomationLog.create({
      automation_id: auto.id, automation_name: auto.name, trigger_entity: entityType,
      trigger_event: `Registo: ${record?.name || record?.title || record?.id || "—"}`,
      actions_executed: executed, total_actions: actions.length,
      status: success ? "success" : "failed", error: error || "",
      details: success ? `Executou ${executed} de ${actions.length} acções` : `Falhou na acção ${executed + 1}: ${error}`,
      timestamp: new Date().toISOString(), executed_by: user?.full_name || "Sistema",
    });
  } catch {}
  executing.delete(auto.id);
}

async function executeAction(action, ctx) {
  const { type, config = {} } = action;
  const { user, record } = ctx;
  switch (type) {
    case "send_notification":
      await base44.entities.ChatMessage.create({
        content: config.message || "Notificação automática", message_type: "system",
        sender_name: "🤖 Automação", sender_id: user?.id || "", room: config.room || "geral",
      });
      break;
    case "send_email": {
      let recipients = [];
      if (config.to_role) {
        try { const users = await base44.entities.User.list("-created_date", 100); recipients = users.filter(u => u.role === config.to_role).map(u => u.email).filter(Boolean); } catch {}
      }
      for (const to of recipients) {
        try { await base44.integrations.Core.SendEmail({ to, from_name: 'SIGMA-MECTS, SA', subject: config.subject || "Notificação Automática", body: config.body || "" }); } catch {}
      }
      break;
    }
    case "create_task":
      await base44.entities.PreventiveMaintenance.create({
        title: config.title || "Tarefa automática", description: config.description || "",
        equipment_id: record?.id || "", cycle_type: "custom", cycle_days: 30,
        next_due_date: new Date(Date.now() + 30 * 86400000).toISOString().substring(0, 10),
        status: "active", priority: config.priority || "medium",
      });
      break;
    case "create_meeting": {
      const jitsi = `mects-auto-${Date.now().toString(36)}`;
      const meeting = await base44.entities.Meeting.create({
        title: config.title || "Reunião automática", host_id: user?.id || "",
        host_name: user?.full_name || "Sistema", type: config.type || "video",
        status: "scheduled", start_time: new Date().toISOString(), room: "geral", jitsi_room: jitsi,
      });
      await base44.entities.ChatMessage.create({
        content: `Reunião criada automaticamente: ${config.title || "Reunião"}`,
        message_type: "meeting_invite", sender_name: "🤖 Automação", sender_id: user?.id || "",
        room: "geral", meeting_id: meeting.id, meeting_title: config.title || "Reunião",
        meeting_type: config.type || "video", meeting_jitsi_room: jitsi,
      });
      break;
    }
    case "create_rfq":
      await base44.entities.RFQ.create({
        rfq_number: `RFQ-AUTO-${Date.now()}`, part_id: record?.id || "",
        part_name: config.part_name || record?.name || "", part_code: record?.code || "",
        supplier: config.supplier || record?.supplier || "", supplier_email: record?.supplier_email || "",
        quantity_requested: Number(config.quantity) || 1, current_stock: record?.current_stock || 0,
        min_stock: record?.min_stock || 0, type: "automatic", requested_by_id: user?.id || "",
        requested_by_name: user?.full_name || "Sistema", status: "enviada",
        sent_date: new Date().toISOString(), corridor: record?.corridor || "",
      });
      break;
    case "create_record": {
      const fields = JSON.parse(config.fields_json || "{}");
      if (config.entity && base44.entities[config.entity]) {
        await base44.entities[config.entity].create(fields);
      }
      break;
    }
    case "log_message":
      console.log(`[Automação] ${config.message || ""}`, ctx);
      break;
    default: break;
  }
}