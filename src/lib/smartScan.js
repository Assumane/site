import { base44 } from "@/api/base44Client";
import { findSealByQRAsync } from "@/lib/qrValidation";
import { logAction } from "@/lib/auditTracker";

const norm = (v) => String(v ?? "").trim();

/**
 * Identifica o tipo de registo associado a um código lido.
 * Consulta Equipment (selos), Cabin (cabines) e Part (peças) em paralelo.
 * Devolve { type, record } ou { type: "unknown" }.
 */
export async function identifyScannedCode(raw) {
  const code = norm(raw);
  if (!code) return { type: "unknown", code };

  // Consulta paralela às três entidades
  const [seal, cabin, part] = await Promise.allSettled([
    findSealByQRAsync(code),
    findCabinByCode(code),
    findPartByCode(code),
  ]);

  const sealRecord = seal.status === "fulfilled" ? seal.value : null;
  if (sealRecord) {
    return { type: "seal", record: sealRecord, code };
  }

  const cabinRecord = cabin.status === "fulfilled" ? cabin.value : null;
  if (cabinRecord) {
    return { type: "cabin", record: cabinRecord, code };
  }

  const partRecord = part.status === "fulfilled" ? part.value : null;
  if (partRecord) {
    return { type: "part", record: partRecord, code };
  }

  return { type: "unknown", code };
}

async function findCabinByCode(code) {
  // Tentar por qr_code e por code
  for (const field of ["qr_code", "code"]) {
    try {
      const results = await base44.entities.Cabin.filter({ [field]: code });
      if (results && results.length > 0) return results[0];
    } catch {}
  }
  return null;
}

async function findPartByCode(code) {
  for (const field of ["code", "manufacturer_code"]) {
    try {
      const results = await base44.entities.Part.filter({ [field]: code });
      if (results && results.length > 0) return results[0];
    } catch {}
  }
  return null;
}

/**
 * Regista a leitura no log de auditoria.
 */
export async function logScanAudit(user, result, operation = "scan") {
  if (!user) return;
  try {
    const record = result.record;
    await logAction("search", "SmartScan", record?.id || "", record?.name || record?.equipment_number || record?.code || result.code, null, { scanned_code: result.code, identified_type: result.type }, 0);
  } catch {
    // o log nunca deve interromper a operação
  }
}