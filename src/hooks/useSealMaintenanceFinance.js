import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
// O relatório resolve os preços e agrega os custos no servidor, sob as permissões do utilizador.
export function useSealMaintenanceFinance(filters = {}) {
  const { corridor, sealType, startDate, endDate, technician, terminal, maintenanceType } = filters;
  return useQuery({
    queryKey: ["seal-maintenance-finance", "current-catalog-only-v3", corridor, sealType, startDate, endDate, technician, terminal, maintenanceType],
    queryFn: async () => {
      const { data } = await base44.functions.invoke("getSealMaintenanceFinance", {
        corridor, sealType, startDate, endDate, technician, terminal, maintenanceType,
      });
      if (data.error) throw new Error(data.error);
      return data;
    },
    staleTime: 15000,
  });
}