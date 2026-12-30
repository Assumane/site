import { useEffect } from "react";
import { registerDirtyForm, unregisterDirtyForm } from "@/lib/realtimeSyncContext";

/**
 * useDirtyForm — regista um formulário com alterações não submetidas no
 * registo global do Auto Refresh. Enquanto existir pelo menos um formulário
 * sujo registado, o Auto Refresh suspende todas as actualizações de dados
 * para garantir que nenhum texto/selecção/edição em curso seja perdida.
 *
 * @param {string} token  Identificador estável do formulário (ex: "EquipmentForm-<id>").
 * @param {boolean} isDirty  true enquanto existirem alterações locais por guardar.
 */
export function useDirtyForm(token, isDirty) {
  useEffect(() => {
    if (!isDirty || !token) return;
    registerDirtyForm(token);
    return () => unregisterDirtyForm(token);
  }, [token, isDirty]);
}

export default useDirtyForm;