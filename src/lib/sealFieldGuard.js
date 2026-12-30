/**
 * Guard centralizado para protecção de propriedades dos selos (Equipment).
 * Espelha base44/shared/sealFieldProtection.ts para uso no frontend.
 *
 * Apenas administradores podem alterar campos de identificação e características técnicas.
 * Todos os restantes perfis têm acesso exclusivamente de consulta a estas propriedades.
 */
import { useUserPermissions } from "@/lib/permissions";

export const PROTECTED_SEAL_FIELDS = [
  "equipment_number",
  "seal_type",
  "supplier",
  "model",
  "serial_number",
  "rr",
  "qr_code",
  "name",
];

export const SEAL_PERMISSION_MSG =
  "Permissão negada. Apenas o administrador pode alterar as propriedades de identificação e as características técnicas dos selos.";

export function canEditSealProperties(user) {
  return user?.role === "admin";
}

export function isSealFieldProtected(field) {
  return PROTECTED_SEAL_FIELDS.includes(field);
}

/**
 * Remove campos protegidos de um payload de actualização para utilizadores não-admin.
 */
export function stripProtectedSealFields(payload, user) {
  if (canEditSealProperties(user)) return payload;
  const cleaned = { ...payload };
  for (const f of PROTECTED_SEAL_FIELDS) {
    delete cleaned[f];
  }
  return cleaned;
}

/**
 * Hook que devolve o estado de permissão para edição de propriedades de selos.
 */
export function useSealFieldGuard() {
  const { user, isAdmin } = useUserPermissions();
  return {
    canEditProps: canEditSealProperties(user) || isAdmin,
    permissionMsg: SEAL_PERMISSION_MSG,
    isFieldProtected: isSealFieldProtected,
  };
}