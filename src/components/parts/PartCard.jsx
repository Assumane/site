import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { MoreVertical, Package, Edit, Trash2, AlertTriangle, ArrowUpCircle, ArrowDownCircle, MapPin, FileText } from "lucide-react";
import { cn } from "@/lib/utils";

const CORRIDOR_COLORS = { Norte: "bg-blue-100 text-blue-700", Centro: "bg-purple-100 text-purple-700", Sul: "bg-orange-100 text-orange-700" };

export default function PartCard({ part, onEdit, onDelete, onMovement, onRFQ }) {
  const stock = part.current_stock ?? 0;
  const min = part.min_stock ?? 0;
  const isLow = stock <= min && min > 0;
  const isEmpty = stock === 0;
  const pct = min > 0 ? Math.min(100, (stock / (min * 2)) * 100) : (stock > 0 ? 100 : 0);
  const barColor = isEmpty ? "bg-red-500" : isLow ? "bg-orange-400" : "bg-emerald-500";

  return (
    <div className={cn(
      "bg-white rounded-2xl shadow-sm hover:shadow-md transition-all border",
      isLow ? "border-orange-200" : "border-slate-100"
    )}>
      <div className="p-4">
        {/* Top row */}
        <div className="flex items-start justify-between mb-3">
          <div className="flex items-start gap-3 flex-1 min-w-0">
            <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0", isLow ? "bg-orange-50" : "bg-slate-50")}>
              <Package className={cn("w-5 h-5", isLow ? "text-orange-500" : "text-slate-400")} />
            </div>
            <div className="min-w-0">
              <p className="font-semibold text-slate-900 truncate">{part.name}</p>
              <p className="text-xs text-slate-400 font-mono">{part.code}</p>
            </div>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-7 w-7 flex-shrink-0">
                <MoreVertical className="w-3.5 h-3.5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => onEdit(part)}><Edit className="w-3.5 h-3.5 mr-2" />Editar</DropdownMenuItem>
              <DropdownMenuItem onClick={() => onRFQ(part)}><FileText className="w-3.5 h-3.5 mr-2" />Solicitar Cotação</DropdownMenuItem>
              <DropdownMenuItem onClick={() => onDelete(part.id)} className="text-red-600"><Trash2 className="w-3.5 h-3.5 mr-2" />Excluir</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Badges */}
        <div className="flex flex-wrap gap-1.5 mb-3">
          <Badge className={part.material_type === "consumivel" ? "bg-amber-100 text-amber-700 text-xs" : "bg-blue-100 text-blue-700 text-xs"}>
            {part.material_type === "consumivel" ? "Consumível" : "Peça"}
          </Badge>
          {part.corridor && (
            <Badge className={cn("text-xs", CORRIDOR_COLORS[part.corridor] || "bg-slate-100 text-slate-600")}>
              <MapPin className="w-2.5 h-2.5 mr-1" />{part.corridor}
            </Badge>
          )}
          {isLow && (
            <Badge className="bg-red-100 text-red-600 text-xs flex items-center gap-1">
              <AlertTriangle className="w-2.5 h-2.5" />Stock Baixo
            </Badge>
          )}
        </div>

        {/* Stock bar */}
        <div className="mb-3">
          <div className="flex justify-between items-center mb-1">
            <span className="text-xs text-slate-500">Stock actual</span>
            <span className={cn("text-sm font-bold tabular-nums", isEmpty ? "text-red-600" : isLow ? "text-orange-600" : "text-slate-800")}>
              {stock} <span className="text-xs font-normal text-slate-400">/ mín. {min}</span>
            </span>
          </div>
          <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
            <div className={cn("h-full rounded-full transition-all", barColor)} style={{ width: `${pct}%` }} />
          </div>
        </div>

        {/* Supplier + cost */}
        {(part.supplier || part.cost > 0) && (
          <div className="flex items-center justify-between text-xs text-slate-400 mb-3">
            {part.supplier && <span>{part.supplier}</span>}
            {part.cost > 0 && <span className="font-semibold text-emerald-600">{Number(part.cost).toFixed(2)} MZN</span>}
          </div>
        )}

        {/* Action buttons */}
        <div className="flex gap-2 pt-2 border-t border-slate-100">
          <Button size="sm" variant="outline" className="flex-1 h-7 text-xs text-emerald-700 border-emerald-200 hover:bg-emerald-50"
            onClick={() => onMovement(part, "entrada")}>
            <ArrowUpCircle className="w-3 h-3 mr-1" />Entrada
          </Button>
          <Button size="sm" variant="outline" className="flex-1 h-7 text-xs text-orange-700 border-orange-200 hover:bg-orange-50"
            onClick={() => onMovement(part, "saida")}
            disabled={isEmpty}>
            <ArrowDownCircle className="w-3 h-3 mr-1" />Saída
          </Button>
        </div>
      </div>
    </div>
  );
}