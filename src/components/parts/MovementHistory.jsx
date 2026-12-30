import { useMemo } from "react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { ArrowUpCircle, ArrowDownCircle, Package } from "lucide-react";
import { cn } from "@/lib/utils";

export default function MovementHistory({ movements, parts, equipment }) {
  const partMap = useMemo(() => Object.fromEntries(parts.map(p => [p.id, p])), [parts]);
  const eqMap = useMemo(() => Object.fromEntries(equipment.map(e => [e.id, e])), [equipment]);

  const sorted = useMemo(() =>
    [...movements].sort((a, b) => (b.date || "").localeCompare(a.date || "")),
    [movements]
  );

  if (sorted.length === 0) {
    return (
      <div className="text-center py-16 text-slate-400">
        <Package className="w-10 h-10 mx-auto mb-3 opacity-40" />
        <p>Nenhuma movimentação registada</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {sorted.map(mv => {
        const part = partMap[mv.part_id];
        const eq = mv.equipment_id ? eqMap[mv.equipment_id] : null;
        const isEntrada = mv.movement_type === "entrada";
        return (
          <div key={mv.id} className="bg-white rounded-2xl shadow-sm border border-slate-100 px-4 py-3 flex items-center gap-4">
            <div className={cn("w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0",
              isEntrada ? "bg-emerald-50" : "bg-orange-50"
            )}>
              {isEntrada
                ? <ArrowUpCircle className="w-5 h-5 text-emerald-500" />
                : <ArrowDownCircle className="w-5 h-5 text-orange-500" />
              }
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-semibold text-slate-800 text-sm truncate">{part?.name || mv.part_id}</span>
                <span className={cn("text-xs font-bold px-2 py-0.5 rounded-full",
                  isEntrada ? "bg-emerald-100 text-emerald-700" : "bg-orange-100 text-orange-700"
                )}>
                  {isEntrada ? "+" : "−"}{mv.quantity} un.
                </span>
                {part?.corridor && (
                  <span className="text-xs text-slate-400">{part.corridor}</span>
                )}
              </div>
              {mv.reason && <p className="text-xs text-slate-400 mt-0.5 truncate">{mv.reason}</p>}
              {eq && <p className="text-xs text-blue-500 mt-0.5">Equipamento: {eq.name}</p>}
            </div>

            <div className="text-right flex-shrink-0">
              <p className="text-xs text-slate-500 font-medium">
                {mv.date ? format(new Date(mv.date), "dd MMM yyyy", { locale: ptBR }) : "—"}
              </p>
              {mv.cost > 0 && <p className="text-xs text-emerald-600 font-semibold">{Number(mv.cost).toFixed(0)} MZN</p>}
            </div>
          </div>
        );
      })}
    </div>
  );
}