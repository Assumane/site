/**
 * Standardized seal configuration for SGM MECTS.
 * Centralizes manufacturer→type mapping, validation, and field ordering.
 */

export const SEAL_MANUFACTURERS = ["NUCTECH", "JOINTECH"];

export const SEAL_TYPES_BY_MANUFACTURER = {
  NUCTECH: ["Granel", "Combustivel", "Contentor"],
  JOINTECH: ["Master", "Slave"],
};

export const ALL_SEAL_TYPES = ["Granel", "Combustivel", "Contentor", "Master", "Slave"];

export const CORRIDORS = ["Norte", "Centro", "Sul"];

// Standard column order for import/export: Modelo, Tipo, Fabricante, Número do Selo, Corredor, Observação
export const SEAL_STANDARD_COLUMNS = ["Modelo", "Tipo", "Fabricante", "Número do Selo", "Corredor", "Observação"];

export function getSealTypesForManufacturer(manufacturer) {
  return SEAL_TYPES_BY_MANUFACTURER[manufacturer] || [];
}

export function validateSealTypeManufacturer(sealType, manufacturer) {
  if (!manufacturer || !sealType) return true;
  return (SEAL_TYPES_BY_MANUFACTURER[manufacturer] || []).includes(sealType);
}

export function validateSealNumberUnique(number, existingEquipment, excludeId = null) {
  const num = (number || "").toUpperCase().trim();
  return !existingEquipment.some(e =>
    (e.equipment_number || "").toUpperCase().trim() === num && e.id !== excludeId
  );
}

// Normalize manufacturer name — case-insensitive.
// "Jointech", "JOINTECH", "jointech", "JoinTech", "jOiNtEcH" → "JOINTECH"
// "Nuctech", "NUCTECH", "nuctech" → "NUCTECH"
// Generic: uppercases any unknown manufacturer to prevent case-driven duplicates.
export function normalizeManufacturer(mfr) {
  if (!mfr) return "";
  const upper = mfr.toUpperCase().trim();
  if (upper === "JOINTECH") return "JOINTECH";
  if (upper === "NUCTECH") return "NUCTECH";
  return upper;
}

// Normalize a model string that may carry a manufacturer prefix.
// "Jointech Master" → "JOINTECH — Master"
// "JOINTECH Master" → "JOINTECH — Master"
// "jointech Master" → "JOINTECH — Master"
// "Master"          → "Master"  (no prefix, unchanged)
export function normalizeModelWithManufacturer(model, manufacturer) {
  if (!model) return "";
  let m = model.trim();
  const mfr = normalizeManufacturer(manufacturer);
  // Strip any leading manufacturer prefix (case-insensitive) from the model
  for (const known of ["JOINTECH", "NUCTECH"]) {
    const re = new RegExp(`^${known}\\s*[-—,:]?\\s*`, "i");
    if (re.test(m)) { m = m.replace(re, ""); break; }
  }
  // If a manufacturer is provided and the model doesn't already start with it, prefix it
  if (mfr && m && !m.toUpperCase().startsWith(mfr)) {
    return `${mfr} — ${m}`;
  }
  return mfr && m ? `${mfr} — ${m}` : m;
}

// Normalize seal type (handle case variations and accented chars)
export function normalizeSealType(type) {
  if (!type) return "";
  const lower = type.toLowerCase().trim();
  const mapping = {
    "granel": "Granel",
    "combustivel": "Combustivel",
    "combustível": "Combustivel",
    "contentor": "Contentor",
    "master": "Master",
    "slave": "Slave",
  };
  return mapping[lower] || type.trim();
}