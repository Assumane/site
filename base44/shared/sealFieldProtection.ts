/**
 * Lista centralizada de campos protegidos da entidade Equipment (selos).
 * Apenas administradores podem alterar estes campos.
 *
 * Usado pelo hook entity.before_write (ProtectSealFields) para validação server-side,
 * e pelo guard frontend (src/lib/sealFieldGuard.js) para desactivar a edição na UI.
 */
export const PROTECTED_SEAL_FIELDS = [
  "equipment_number", // ID do selo
  "seal_type",        // Tipo de selo
  "supplier",         // Fabricante
  "model",            // Modelo / referência
  "serial_number",    // Número de série
  "rr",               // Referência de Reparação
  "qr_code",          // QR Code de identificação
  "name",             // Nome / designação de identificação
];

export const SEAL_PERMISSION_MSG =
  "Permissão negada. Apenas o administrador pode alterar as propriedades de identificação e as características técnicas dos selos.";

/**
 * Remove campos protegidos de um payload de actualização para utilizadores não-admin.
 * Usado por funções backend que actualizam Equipment para garantir que campos de
 * identificação nunca são alterados acidentalmente por operações operacionais.
 */
export function stripProtectedSealFields(payload, isAdmin) {
  if (isAdmin) return payload;
  const cleaned = { ...payload };
  for (const f of PROTECTED_SEAL_FIELDS) {
    delete cleaned[f];
  }
  return cleaned;
}