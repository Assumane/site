import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";

const STATUS_LABELS = {
  backlog: "Backlog",
  entrada: "Entrada",
  reparado: "Reparados",
  "danificados-totalidade": "Danificados",
};

const STATUS_COLORS = {
  backlog: "bg-amber-500/20 text-amber-300 border-amber-400/30",
  entrada: "bg-blue-500/20 text-blue-300 border-blue-400/30",
  reparado: "bg-emerald-500/20 text-emerald-300 border-emerald-400/30",
  "danificados-totalidade": "bg-red-500/20 text-red-300 border-red-400/30",
};

export default function SealListDialog({ open, onClose, status, seals }) {
  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto bg-slate-900 border-slate-700">
        <DialogHeader>
          <DialogTitle className="text-white flex items-center gap-2">
            Selos — {STATUS_LABELS[status] || status}
            <Badge variant="outline" className={STATUS_COLORS[status] || ""}>{seals.length} selo(s)</Badge>
          </DialogTitle>
          <DialogDescription className="text-slate-400">Lista de selos filtrados por este estado</DialogDescription>
        </DialogHeader>
        <div className="space-y-2 mt-2">
          {seals.length === 0 ? (
            <p className="text-slate-400 text-sm text-center py-8">Nenhum selo encontrado para este estado com os filtros aplicados.</p>
          ) : seals.map(s => (
            <div key={s.id} className="bg-slate-800/50 border border-slate-700/50 rounded-lg p-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm font-medium text-white truncate">{s.name}</p>
                <p className="text-xs text-slate-400">
                  {s.equipment_number || "—"} · {s.corridor || "—"} · {s.seal_type || "—"}
                  {s.supplier ? ` · ${s.supplier}` : ""}
                </p>
              </div>
              {s.damage_type && (
                <Badge variant="outline" className="bg-slate-700/50 text-slate-300 border-slate-600 whitespace-nowrap">
                  {s.damage_type}
                </Badge>
              )}
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}