// Regista um evento no centro de auditoria (AuditLog) via service role.
// Não lança — falhas de registo não devem quebrar a operação principal.
export async function writeAudit(svc, entry) {
  try {
    await svc.entities.AuditLog.create({
      user_id: entry.user_id,
      user_name: entry.user_name || '',
      user_email: entry.user_email,
      user_role: entry.user_role,
      action: entry.action || 'update',
      entity_type: entry.entity_type || '',
      record_id: entry.record_id || '',
      record_name: entry.record_name || '',
      timestamp: entry.timestamp || new Date().toISOString(),
      details: entry.details || '',
      old_values: entry.old_values,
      new_values: entry.new_values,
    });
  } catch (e) {
    // silencioso — o registo de auditoria não pode bloquear a operação
  }
}