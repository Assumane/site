import { base44 } from "@/api/base44Client";

// Período de alerta para tarefas paradas (configurável pelo admin no SupervisorMonitor)
export const DEFAULT_STALE_TASK_HOURS = 24;

/**
 * Cria uma transferência de manutenção entre técnicos.
 * - Regista a transferência (CabinMaintenanceTransfer)
 * - Actualiza a OM (transfer_status = pendente)
 * - Envia notificação ao novo técnico
 * - Regista no audit log
 */
export async function createTransfer({ om, newTechnician, reason, notes, currentUser }) {
  const now = new Date().toISOString();

  // 1. Registo de transferência
  const transfer = await base44.entities.CabinMaintenanceTransfer.create({
    work_order_id: om.id,
    order_number: om.order_number,
    cabin_id: om.cabin_id,
    cabin_name: om.cabin_name,
    cabin_code: om.cabin_code,
    from_technician_id: om.responsible_id || "",
    from_technician_name: om.responsible_name || "",
    to_technician_id: newTechnician.id,
    to_technician_name: newTechnician.name,
    transfer_reason: reason,
    transfer_notes: notes || "",
    transfer_date: now,
    transferred_by_id: currentUser?.id || "",
    transferred_by_name: currentUser?.full_name || "",
    status: "pendente",
    corridor: om.corridor || "",
  });

  // 2. Actualizar OM — transferência pendente, NÃO encerra
  await base44.entities.CabinWorkOrder.update(om.id, {
    transfer_status: "pendente",
    pending_technician_id: newTechnician.id,
    pending_technician_name: newTechnician.name,
    last_activity_date: now,
  });

  // 3. Notificação ao novo técnico (procura user por email corporativo)
  try {
    if (newTechnician.corporate_email) {
      const users = await base44.entities.User.filter({ email: newTechnician.corporate_email });
      if (users && users.length > 0) {
        await base44.entities.Notification.create({
          user_id: users[0].id,
          user_name: users[0].full_name || newTechnician.name,
          type: "task_assigned",
          title: `Manutenção atribuída: ${om.order_number}`,
          message: `Foi-lhe atribuída a manutenção da cabine ${om.cabin_name || om.cabin_code || ""}. Aceite ou recuse a tarefa.`,
          entity_type: "CabinWorkOrder",
          entity_id: om.id,
          priority: "high",
        });
      }
    }
  } catch {}

  // 4. Audit log
  try {
    await base44.entities.AuditLog.create({
      user_id: currentUser?.id || "",
      user_name: currentUser?.full_name || "",
      user_email: currentUser?.email || "",
      user_role: currentUser?.role || "",
      action: "update",
      entity_type: "CabinWorkOrder",
      record_id: om.id,
      record_name: om.order_number,
      module: "CabinManagement",
      timestamp: now,
      details: `Transferência de manutenção: ${om.responsible_name || "—"} → ${newTechnician.name}. Motivo: ${reason}`,
      new_values: JSON.stringify({ from: om.responsible_name, to: newTechnician.name, reason }),
    });
  } catch {}

  return transfer;
}

/**
 * Aceita a transferência — o novo técnico torna-se responsável.
 * A manutenção NÃO é encerrada; continua em Manutenção.
 */
export async function acceptTransfer({ om, transfer, currentUser }) {
  const now = new Date().toISOString();

  // 1. Actualizar transferência
  await base44.entities.CabinMaintenanceTransfer.update(transfer.id, {
    status: "aceita",
    accepted_at: now,
  });

  // 2. Actualizar OM — novo responsável, limpa pendente, mantém estado
  await base44.entities.CabinWorkOrder.update(om.id, {
    responsible_id: transfer.to_technician_id,
    responsible_name: transfer.to_technician_name,
    transfer_status: "aceita",
    pending_technician_id: "",
    pending_technician_name: "",
    accepted_at: now,
    last_activity_date: now,
    transfer_count: (om.transfer_count || 0) + 1,
    status: om.status === "aberta" ? "atribuida" : om.status,
  });

  // 3. Audit log
  try {
    await base44.entities.AuditLog.create({
      user_id: currentUser?.id || "",
      user_name: currentUser?.full_name || "",
      user_email: currentUser?.email || "",
      user_role: currentUser?.role || "",
      action: "update",
      entity_type: "CabinWorkOrder",
      record_id: om.id,
      record_name: om.order_number,
      module: "CabinManagement",
      timestamp: now,
      details: `Transferência aceita por ${transfer.to_technician_name}`,
    });
  } catch {}
}

/**
 * Recusa a transferência — a tarefa retorna ao técnico anterior / supervisor.
 */
export async function refuseTransfer({ om, transfer, refusalReason, currentUser }) {
  const now = new Date().toISOString();

  // 1. Actualizar transferência
  await base44.entities.CabinMaintenanceTransfer.update(transfer.id, {
    status: "recusada",
    refused_at: now,
    refusal_reason: refusalReason,
  });

  // 2. Actualizar OM — limpa pendente, mantém responsável anterior
  await base44.entities.CabinWorkOrder.update(om.id, {
    transfer_status: "recusada",
    pending_technician_id: "",
    pending_technician_name: "",
    last_activity_date: now,
  });

  // 3. Notificar admins/gestores
  try {
    const admins = await base44.entities.User.filter({ role: "admin" });
    for (const admin of (admins || []).slice(0, 5)) {
      await base44.entities.Notification.create({
        user_id: admin.id,
        user_name: admin.full_name,
        type: "system",
        title: `Transferência recusada: ${om.order_number}`,
        message: `${transfer.to_technician_name} recusou a manutenção da cabine ${om.cabin_name || om.cabin_code}. Motivo: ${refusalReason}. Reatribuir necessário.`,
        entity_type: "CabinWorkOrder",
        entity_id: om.id,
        priority: "high",
      });
    }
  } catch {}

  // 4. Audit log
  try {
    await base44.entities.AuditLog.create({
      user_id: currentUser?.id || "",
      user_name: currentUser?.full_name || "",
      user_email: currentUser?.email || "",
      user_role: currentUser?.role || "",
      action: "update",
      entity_type: "CabinWorkOrder",
      record_id: om.id,
      record_name: om.order_number,
      module: "CabinManagement",
      timestamp: now,
      details: `Transferência recusada por ${transfer.to_technician_name}. Motivo: ${refusalReason}`,
    });
  } catch {}
}

/**
 * Finaliza a manutenção — apenas o técnico actual ou admin/gestor.
 */
export async function finalizeMaintenance({ om, summary, currentUser }) {
  const now = new Date().toISOString();

  await base44.entities.CabinWorkOrder.update(om.id, {
    status: "concluida",
    completed_at: now,
    validated_by: currentUser?.full_name || "",
    validated_at: now,
    last_activity_date: now,
    finalization_summary: JSON.stringify(summary),
    notes: summary.observations ? `${om.notes || ""}\n\n[Finalização] ${summary.observations}`.trim() : om.notes,
  });

  // Actualizar estado da cabine se fornecido
  if (summary.final_cabin_status && om.cabin_id) {
    try {
      await base44.entities.Cabin.update(om.cabin_id, {
        status: summary.final_cabin_status,
        last_maintenance: new Date().toISOString().split("T")[0],
        next_maintenance: summary.next_maintenance || undefined,
      });
    } catch {}
  }

  // Audit log
  try {
    await base44.entities.AuditLog.create({
      user_id: currentUser?.id || "",
      user_name: currentUser?.full_name || "",
      user_email: currentUser?.email || "",
      user_role: currentUser?.role || "",
      action: "update",
      entity_type: "CabinWorkOrder",
      record_id: om.id,
      record_name: om.order_number,
      module: "CabinManagement",
      timestamp: now,
      details: `Manutenção finalizada por ${currentUser?.full_name || ""}. Serviços: ${summary.services || "—"}`,
    });
  } catch {}
}

/**
 * Identifica tarefas sem actualização há mais de X horas.
 */
export function getStaleTasks(workOrders, hours = DEFAULT_STALE_TASK_HOURS) {
  const now = Date.now();
  const threshold = hours * 60 * 60 * 1000;
  return workOrders.filter(om => {
    if (om.status === "concluida" || om.status === "cancelada") return false;
    const lastActivity = om.last_activity_date || om.opened_at;
    if (!lastActivity) return false;
    return (now - new Date(lastActivity).getTime()) > threshold;
  });
}

/**
 * Tarefas atrasadas (prazo ultrapassado e não concluídas).
 */
export function getOverdueTasks(workOrders) {
  const today = new Date().toISOString().split("T")[0];
  return workOrders.filter(om =>
    om.deadline &&
    om.deadline < today &&
    om.status !== "concluida" &&
    om.status !== "cancelada"
  );
}

/**
 * Tarefas sem responsável atribuído.
 */
export function getUnassignedTasks(workOrders) {
  return workOrders.filter(om =>
    !om.responsible_id &&
    om.status !== "concluida" &&
    om.status !== "cancelada"
  );
}

/**
 * Formata tempo decorrido desde uma data.
 */
export function formatElapsed(isoDate) {
  if (!isoDate) return "—";
  const diff = Date.now() - new Date(isoDate).getTime();
  if (diff < 0) return "agora";
  const hours = Math.floor(diff / (1000 * 60 * 60));
  const days = Math.floor(hours / 24);
  if (days > 0) return `${days}d ${hours % 24}h`;
  if (hours > 0) return `${hours}h ${Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60))}min`;
  return `${Math.floor(diff / (1000 * 60))}min`;
}