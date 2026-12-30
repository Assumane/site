import { useState, useEffect, useCallback } from "react";
import { base44 } from "@/api/base44Client";
import { buildStockAlert, stockAlertKey, stockAlertPriority } from "@/lib/stockAlert";
import { buildInstitutionalNotification } from "@/lib/notificationBuilder";

const CHECK_INTERVAL = 60000;

// ── Professional notification builders ──
// Each notification is written in formal Portuguese with a concise title and a
// self-contained message (what, where, by when / for how long).

function fmtDate(iso) {
  if (!iso) return "—";
  try { return new Date(iso).toLocaleDateString("pt-PT"); } catch { return "—"; }
}

function daysSince(iso) {
  if (!iso) return 0;
  const ms = Date.now() - new Date(iso).getTime();
  if (ms <= 0) return 0;
  return Math.floor(ms / 86400000);
}

const PT_T = (k) => k; // fallback de tradução antes do LanguageProvider estar disponível

function buildTaskOverdue(t) {
  const data = buildInstitutionalNotification("task_management", t, { t: PT_T, overdue: true });
  return {
    type: "task_overdue",
    title: data.title,
    message: data.summary,
    link: "/KanbanBoard",
    priority: "high",
    entity_type: "WorkOrder",
    entity_id: t.id,
  };
}

function buildTaskDueSoon(t) {
  const data = buildInstitutionalNotification("task_management", t, { t: PT_T, overdue: false });
  return {
    type: "task_due_soon",
    title: data.title,
    message: data.summary,
    link: "/KanbanBoard",
    priority: "normal",
    entity_type: "WorkOrder",
    entity_id: t.id,
  };
}

function buildMeetingStarting(m, diffMs) {
  const mins = Math.max(1, Math.round(diffMs / 60000));
  return {
    type: "meeting_starting",
    title: "Reunião prestes a iniciar",
    message: `A reunião "${m.title}" está agendada para daqui a ${mins} minuto(s). Tipo: ${m.type || "—"}.`,
    link: "/Dashboard",
    priority: "high",
    entity_type: "Meeting",
    entity_id: m.id,
  };
}

function buildLowStock(p) {
  const alert = buildStockAlert(p);
  if (!alert) return null;
  const critical = alert.level === "critica";
  const data = buildInstitutionalNotification(critical ? "stock_critical" : "stock_min", p, { t: PT_T, critical });
  return {
    type: "stock_alert",
    title: data.title,
    message: data.summary,
    link: "/Parts",
    priority: stockAlertPriority(alert.level),
    entity_type: "Part",
    entity_id: p.id,
    _level: alert.level,
  };
}

function buildSealRepairDelay(e) {
  const data = buildInstitutionalNotification("seal_repair", e, { t: PT_T });
  return {
    type: "task_overdue",
    title: data.title,
    message: data.summary,
    link: "/Equipment",
    priority: "high",
    entity_type: "Equipment",
    entity_id: e.id,
  };
}

const REPAIR_DELAY_STATUSES = ["por-reparar", "sob-manutencao", "em_manutencao"];

function isSealRepairDelayed(e) {
  if (!e || !REPAIR_DELAY_STATUSES.includes(e.status)) return false;
  const ref = e.repair_date || e.entry_date;
  if (!ref) return false;
  // Overdue if reference date is in the past beyond the estimated repair time.
  const refDate = new Date(ref);
  const deadline = e.estimated_repair_time
    ? new Date(refDate.getTime() + (e.estimated_repair_time * 86400000))
    : refDate;
  return new Date(deadline) < new Date();
}

export function useNotifications(user) {
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState([]);

  const loadNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const data = await base44.entities.Notification.list("-created_date", 50);
      setNotifications(data);
      setUnreadCount(data.filter(n => !n.read).length);
    } catch {}
  }, [user]);

  useEffect(() => {
    loadNotifications();
    if (!user) return;
    const unsub = base44.entities.Notification.subscribe(e => {
      if (e.type === "create") { setNotifications(prev => [e.data, ...prev].slice(0, 50)); setUnreadCount(c => c + 1); }
      if (e.type === "update") { setNotifications(prev => prev.map(n => n.id === e.data.id ? e.data : n)); setUnreadCount(c => Math.max(0, c - (e.data.read ? 1 : 0))); }
      if (e.type === "delete") { setNotifications(prev => prev.filter(n => n.id !== e.data.id)); }
    });
    return unsub;
  }, [user, loadNotifications]);

  // Auto-generate professional notifications for tasks, meetings, low stock
  // and delayed seal repairs.
  useEffect(() => {
    if (!user) return;

    const checkAndNotify = async () => {
      try {
        const [tasks, meetings, parts, equipment, existingNotifs] = await Promise.all([
          base44.entities.WorkOrder.list("-created_date", 200),
          base44.entities.Meeting.list("-created_date", 200),
          base44.entities.Part.list("-updated_date", 200),
          base44.entities.Equipment.list("-created_date", 200),
          base44.entities.Notification.list("-created_date", 200),
        ]);

        const now = new Date();
        const existingKeys = new Set(existingNotifs.map(n => `${n.type}_${n.entity_id || ""}`));
        const newNotifs = [];

        // ── Overdue / due-soon work orders ──
        for (const t of tasks) {
          if (!t.due_date || t.status === "concluida" || t.status === "cancelada") continue;
          const due = new Date(t.due_date);
          if (due < now) {
            const key = `task_overdue_${t.id}`;
            if (!existingKeys.has(key)) newNotifs.push(buildTaskOverdue(t));
          }
          const diff = due - now;
          if (diff > 0 && diff < 86400000) {
            const key = `task_due_soon_${t.id}`;
            if (!existingKeys.has(key)) newNotifs.push(buildTaskDueSoon(t));
          }
        }

        // ── Meetings starting soon (within 15 min) ──
        for (const m of meetings) {
          if (!m.start_time || m.status === "completed" || m.status === "cancelled") continue;
          const diff = new Date(m.start_time) - now;
          if (diff > 0 && diff < 900000) {
            const key = `meeting_starting_${m.id}`;
            if (!existingKeys.has(key)) newNotifs.push(buildMeetingStarting(m, diff));
          }
        }

        // ── Low stock alerts (professional format, dedupe por nível de gravidade) ──
        for (const p of parts) {
          const alert = buildStockAlert(p);
          if (!alert) continue;
          const key = stockAlertKey(p.id, alert.level);
          if (!existingKeys.has(key)) {
            const n = buildLowStock(p);
            if (n) newNotifs.push(n);
          }
        }

        // ── Delayed seal repairs ──
        for (const e of equipment) {
          if (isSealRepairDelayed(e)) {
            const key = `task_overdue_${e.id}`;
            if (!existingKeys.has(key)) newNotifs.push(buildSealRepairDelay(e));
          }
        }

        for (const n of newNotifs) {
          const { _level, ...payload } = n; // eslint-disable-line no-unused-vars
          await base44.entities.Notification.create({ ...payload, user_id: user.id, user_name: user.full_name || "" });
        }
        if (newNotifs.length > 0) loadNotifications();
      } catch {}
    };

    checkAndNotify();
    const timer = setInterval(checkAndNotify, CHECK_INTERVAL);
    return () => clearInterval(timer);
  }, [user, loadNotifications]);

  const markAsRead = useCallback(async (id) => {
    await base44.entities.Notification.update(id, { read: true });
    loadNotifications();
  }, [loadNotifications]);

  const markAllRead = useCallback(async () => {
    const unread = notifications.filter(n => !n.read);
    for (const n of unread) await base44.entities.Notification.update(n.id, { read: true });
    loadNotifications();
  }, [notifications, loadNotifications]);

  return { notifications, unreadCount, markAsRead, markAllRead, refresh: loadNotifications };
}