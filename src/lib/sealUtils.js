/**
 * Auto-infer seal supplier and type from equipment_number prefix.
 * All numbers are uppercased automatically.
 */

export function normalizeSealNumber(num) {
  return (num || "").toUpperCase().trim();
}

export function inferSealSupplier(num) {
  const n = normalizeSealNumber(num);
  if (n.startsWith("CNNT")) return "NUCTECH";
  if (n.startsWith("JNT")) return "JOINTECH";
  return null;
}

export function inferSealType(num) {
  const n = normalizeSealNumber(num);
  // NUCTECH
  if (n.startsWith("CNNT0048") || n.startsWith("CNNT0049")) return "Granel";
  if (n.startsWith("CNNT0000")) return "Contentor";
  if (n.startsWith("CNNT0050")) return "Combustivel";
  return null;
}

/**
 * Given a number string, return { supplier, seal_type } inferred values (null if not detected).
 */
export function inferSealAttributes(num) {
  return {
    supplier: inferSealSupplier(num),
    seal_type: inferSealType(num),
  };
}