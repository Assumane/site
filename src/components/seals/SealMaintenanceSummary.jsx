import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Loader2 } from "lucide-react";
import { computeReliability, totalRepairCost } from "@/lib/sealReliability";

// Hook partilhado: agrega o histórico de manutenção por selo.
export function useSealMaintenanceStats(equipmentIds) {
  const ids = equipmentIds || [];
  const enabled = ids.length > 0;
  const { data: entries = [], isLoading } = useQuery({
    queryKey: ["seal-maintenance-stats", ids.join(",")],
    queryFn: async () => {
      if (!ids.length) return [];
      const res = await base44.entities.SealMaintenanceEntry.filter(
        { equipment_id: { $in: ids } },
        { sort: "-entry_date", limit: 2000 }
      );
      return res.items || [];
    },
    enabled,
    staleTime: 15000,
  });

  const bySeal = useMemo(() => {
    const map = {};
    ids.forEach((id) => { map[id] = []; });
    entries.forEach((e) => {
      if (!map[e.equipment_id]) map[e.equipment_id] = [];
      map[e.equipment_id].push(e);
    });
    return map;
  }, [entries, ids]);

  const statsBySeal = useMemo(() => {
    const out = {};
    Object.keys(bySeal).forEach((id) => {
      out[id] = computeReliability(bySeal[id], null);
    });
    return out;
  }, [bySeal]);

  return { statsBySeal, isLoading };
}

// Badge compacto de contagem para a tabela.
export function MaintenanceCountBadge({ stats }) {
  if (!stats) return <span className="text-xs text-slate-400">—</span>;
  const entries = stats.totalEntries || 0;
  const repairs = stats.concludedCount || 0;
  const cost = stats.accumulatedCost || 0;
  return (
    <div className="flex flex-col gap-0.5 leading-tight">
      <span className="text-xs">
        <span className="font-semibold text-blue-700">{entries}</span>
        <span className="text-slate-400"> entradas</span>
      </span>
      <span className="text-xs">
        <span className="font-semibold text-emerald-700">{repairs}</span>
        <span className="text-slate-400"> repar.</span>
      </span>
      {cost > 0 && (
        <span className="text-xs">
          <span className="font-semibold text-amber-700">{cost.toFixed(0)}</span>
          <span className="text-slate-400"> MZN</span>
        </span>
      )}
    </div>
  );
}