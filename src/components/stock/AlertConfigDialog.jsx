import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AlertTriangle, Bell, Loader2, Package } from "lucide-react";
import { cn } from "@/lib/utils";

export default function AlertConfigDialog({ open, onClose, part, onSave, isSaving }) {
  const [minStock, setMinStock] = useState(0);

  useEffect(() => {
    if (part) setMinStock(part.min_stock ?? 0);
  }, [part, open]);

  if (!part) return null;

  const stock = part.current_stock ?? 0;
  const willAlert = stock <= minStock && minStock > 0;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Bell className="w-5 h-5 text-amber-500" />
            Alerta de Stock Mínimo
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-5 mt-2">
          {/* Part info */}
          <div className="bg-slate-50 rounded-xl p-4 flex items-center gap-3 border border-slate-100">
            <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center">
              <Package className="w-5 h-5 text-blue-500" />
            </div>
            <div>
              <p className="font-semibold text-slate-800 text-sm">{part.name}</p>
              <p className="text-xs text-slate-400 font-mono">{part.code}</p>
              <p className="text-xs text-slate-500 mt-0.5">Stock actual: <strong className="text-slate-700">{stock}</strong> un.</p>
            </div>
          </div>

          {/* Min stock input */}
          <div className="space-y-2">
            <Label className="flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-orange-500" />
              Nível mínimo de stock
            </Label>
            <Input
              type="number"
              min={0}
              value={minStock}
              onChange={e => setMinStock(parseInt(e.target.value) || 0)}
              className="text-lg font-bold text-center"
            />
            <p className="text-xs text-slate-400 text-center">
              Será emitido alerta quando o stock atingir ou descer abaixo deste valor.
            </p>
          </div>

          {/* Preview */}
          {minStock > 0 && (
            <div className={cn("rounded-xl p-3 text-xs flex items-center gap-2",
              willAlert ? "bg-red-50 border border-red-200 text-red-700" : "bg-emerald-50 border border-emerald-200 text-emerald-700"
            )}>
              <AlertTriangle className="w-4 h-4 flex-shrink-0" />
              {willAlert
                ? `⚠️ Este item já está abaixo do mínimo! (${stock} ≤ ${minStock})`
                : `✓ Stock actual (${stock}) está acima do mínimo configurado (${minStock}).`
              }
            </div>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
            <Button
              onClick={() => onSave(part.id, minStock)}
              disabled={isSaving}
              className="bg-amber-500 hover:bg-amber-600 text-white"
            >
              {isSaving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Guardar Alerta
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}