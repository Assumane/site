import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card } from "@/components/ui/card";
import { ArrowRight, TrendingUp, TrendingDown, Minus, Plus, XCircle, ArrowLeftRight, CheckCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { fetchSnapshots, fetchSnapshotItems, formatSnapshotDate } from "@/lib/inventorySnapshot";

export default function SnapshotCompareDialog({ open, onOpenChange, inventoryType: initialType }) {
  const [type, setType] = useState(initialType || "geral");
  const [snapAId, setSnapAId] = useState("");
  const [snapBId, setSnapBId] = useState("");

  const { data: snapshots = [] } = useQuery({
    queryKey: ["inventorySnapshots", type],
    queryFn: () => fetchSnapshots({ inventoryType: type }),
  });

  const snapA = snapshots.find(s => s.id === snapAId);
  const snapB = snapshots.find(s => s.id === snapBId);

  const { data: itemsA = [] } = useQuery({
    queryKey: ["inventorySnapshotItems", snapAId],
    queryFn: () => fetchSnapshotItems(snapAId),
    enabled: !!snapAId,
  });
  const { data: itemsB = [] } = useQuery({
    queryKey: ["inventorySnapshotItems", snapBId],
    queryFn: () => fetchSnapshotItems(snapBId),
    enabled: !!snapBId,
  });

  const comparison = useMemo(() => {
    if (!snapA || !snapB) return null;
    const mapA = new Map(itemsA.filter(i => i.seal_id).map(i => [i.seal_id, i]));
    const mapB = new Map(itemsB.filter(i => i.seal_id).map(i => [i.seal_id, i]));
    const allIds = new Set([...mapA.keys(), ...mapB.keys()]);

    const newSeals = [], disappeared = [], statusChanged = [], transferred = [], confirmedNow = [], unconfirmedNow = [];
    for (const id of allIds) {
      const a = mapA.get(id), b = mapB.get(id);
      if (!a && b) newSeals.push(b);
      else if (a && !b) disappeared.push(a);
      else if (a && b) {
        if (a.status !== b.status) statusChanged.push({ a, b });
        if ((a.location || "") !== (b.location || "") || (a.corridor || "") !== (b.corridor || "")) transferred.push({ a, b });
        if (!a.validated && b.validated) confirmedNow.push({ a, b });
        if (a.validated && !b.validated) unconfirmedNow.push({ a, b });
      }
    }

    const totalDiff = (snapB.total_seals || 0) - (snapA.total_seals || 0);
    const totalPct = (snapA.total_seals || 0) > 0 ? (totalDiff / snapA.total_seals) * 100 : 0;

    return {
      totalDiff, totalPct,
      confirmedDiff: (snapB.confirmed || 0) - (snapA.confirmed || 0),
      newSeals, disappeared, statusChanged, transferred, confirmedNow, unconfirmedNow,
    };
  }, [snapA, snapB, itemsA, itemsB]);

  const metrics = comparison ? [
    { label: "Total de Selos", a: snapA.total_seals, b: snapB.total_seals, diff: comparison.totalDiff, pct: comparison.totalPct },
    { label: "Confirmados", a: snapA.confirmed, b: snapB.confirmed, diff: comparison.confirmedDiff },
    { label: "Não Encontrados", a: snapA.not_found, b: snapB.not_found, diff: (snapB.not_found || 0) - (snapA.not_found || 0) },
    { label: "Danificados", a: snapA.damaged, b: snapB.damaged, diff: (snapB.damaged || 0) - (snapA.damaged || 0) },
    { label: "Perdidos", a: snapA.lost, b: snapB.lost, diff: (snapB.lost || 0) - (snapA.lost || 0) },
    { label: "Em Trânsito", a: snapA.in_transit, b: snapB.in_transit, diff: (snapB.in_transit || 0) - (snapA.in_transit || 0) },
    { label: "Em Manutenção", a: snapA.in_maintenance, b: snapB.in_maintenance, diff: (snapB.in_maintenance || 0) - (snapA.in_maintenance || 0) },
    { label: "Disponíveis", a: snapA.available, b: snapB.available, diff: (snapB.available || 0) - (snapA.available || 0) },
    { label: "Novos", a: snapA.new_seals, b: snapB.new_seals, diff: (snapB.new_seals || 0) - (snapA.new_seals || 0) },
    { label: "Reparados", a: snapA.repaired, b: snapB.repaired, diff: (snapB.repaired || 0) - (snapA.repaired || 0) },
    { label: "Pendentes", a: snapA.pending, b: snapB.pending, diff: (snapB.pending || 0) - (snapA.pending || 0) },
  ] : [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ArrowLeftRight className="w-5 h-5 text-blue-600" />
            Comparação Histórica de Inventários
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Selectors */}
          <div className="flex flex-wrap gap-3 items-end">
            <div>
              <label className="text-xs text-slate-500 font-medium">Tipo</label>
              <Select value={type} onValueChange={(v) => { setType(v); setSnapAId(""); setSnapBId(""); }}>
                <SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="geral">Inventário Geral</SelectItem>
                  <SelectItem value="diario">Inventário Diário</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex-1 min-w-[180px]">
              <label className="text-xs text-slate-500 font-medium">Snapshot A (inicial)</label>
              <Select value={snapAId} onValueChange={setSnapAId}>
                <SelectTrigger><SelectValue placeholder="Seleccionar..." /></SelectTrigger>
                <SelectContent>
                  {snapshots.map(s => (
                    <SelectItem key={s.id} value={s.id}>
                      {formatSnapshotDate(s.snapshot_date)} · {s.snapshot_time} {s.corridor ? `· ${s.corridor}` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <ArrowRight className="w-5 h-5 text-slate-400 mb-2.5" />
            <div className="flex-1 min-w-[180px]">
              <label className="text-xs text-slate-500 font-medium">Snapshot B (final)</label>
              <Select value={snapBId} onValueChange={setSnapBId}>
                <SelectTrigger><SelectValue placeholder="Seleccionar..." /></SelectTrigger>
                <SelectContent>
                  {snapshots.map(s => (
                    <SelectItem key={s.id} value={s.id}>
                      {formatSnapshotDate(s.snapshot_date)} · {s.snapshot_time} {s.corridor ? `· ${s.corridor}` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {!comparison ? (
            <Card className="p-8 text-center text-slate-400 text-sm">
              Seleccione dois snapshots para comparar.
            </Card>
          ) : (
            <>
              {/* Tabela de métricas */}
              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <table className="w-full">
                  <thead>
                    <tr>
                      <th className="text-left">Indicador</th>
                      <th className="text-center">Snapshot A</th>
                      <th className="text-center">Snapshot B</th>
                      <th className="text-center">Diferença</th>
                      <th className="text-center">Variação</th>
                    </tr>
                  </thead>
                  <tbody>
                    {metrics.map((m, i) => {
                      const pct = m.a > 0 ? (m.diff / m.a) * 100 : 0;
                      return (
                        <tr key={i}>
                          <td className="font-medium text-slate-700">{m.label}</td>
                          <td className="text-center font-bold text-slate-600">{m.a}</td>
                          <td className="text-center font-bold text-slate-800">{m.b}</td>
                          <td className={cn("text-center font-bold", m.diff > 0 ? "text-emerald-600" : m.diff < 0 ? "text-red-600" : "text-slate-400")}>
                            {m.diff > 0 ? "+" : ""}{m.diff}
                          </td>
                          <td className="text-center">
                            <span className={cn("inline-flex items-center gap-1 text-xs font-medium",
                              pct > 0 ? "text-emerald-600" : pct < 0 ? "text-red-600" : "text-slate-400")}>
                              {pct > 0 ? <TrendingUp className="w-3 h-3" /> : pct < 0 ? <TrendingDown className="w-3 h-3" /> : <Minus className="w-3 h-3" />}
                              {pct > 0 ? "+" : ""}{pct.toFixed(1)}%
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Análise de selos */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <Card className="p-3 bg-emerald-50 border-emerald-200">
                  <h4 className="font-semibold text-emerald-800 text-sm flex items-center gap-2 mb-2">
                    <Plus className="w-4 h-4" />Novos Selos ({comparison.newSeals.length})
                  </h4>
                  <div className="max-h-32 overflow-y-auto space-y-1">
                    {comparison.newSeals.length === 0
                      ? <p className="text-xs text-slate-400">Nenhum selo novo.</p>
                      : comparison.newSeals.map((s, i) => (
                        <div key={i} className="text-xs flex justify-between">
                          <span className="font-mono font-bold text-slate-700">{s.seal_number}</span>
                          <span className="text-slate-500">{s.seal_type} · {s.status}</span>
                        </div>
                      ))}
                  </div>
                </Card>

                <Card className="p-3 bg-red-50 border-red-200">
                  <h4 className="font-semibold text-red-800 text-sm flex items-center gap-2 mb-2">
                    <XCircle className="w-4 h-4" />Selos Desaparecidos ({comparison.disappeared.length})
                  </h4>
                  <div className="max-h-32 overflow-y-auto space-y-1">
                    {comparison.disappeared.length === 0
                      ? <p className="text-xs text-slate-400">Nenhum selo desaparecido.</p>
                      : comparison.disappeared.map((s, i) => (
                        <div key={i} className="text-xs flex justify-between">
                          <span className="font-mono font-bold text-slate-700">{s.seal_number}</span>
                          <span className="text-slate-500">{s.seal_type} · {s.status}</span>
                        </div>
                      ))}
                  </div>
                </Card>

                <Card className="p-3 bg-amber-50 border-amber-200">
                  <h4 className="font-semibold text-amber-800 text-sm flex items-center gap-2 mb-2">
                    <ArrowLeftRight className="w-4 h-4" />Transferidos ({comparison.transferred.length})
                  </h4>
                  <div className="max-h-32 overflow-y-auto space-y-1">
                    {comparison.transferred.length === 0
                      ? <p className="text-xs text-slate-400">Nenhuma transferência.</p>
                      : comparison.transferred.map(({ a, b }, i) => (
                        <div key={i} className="text-xs">
                          <span className="font-mono font-bold text-slate-700">{a.seal_number}</span>
                          <span className="text-slate-500">: {a.location || "—"} → {b.location || "—"}</span>
                        </div>
                      ))}
                  </div>
                </Card>

                <Card className="p-3 bg-blue-50 border-blue-200">
                  <h4 className="font-semibold text-blue-800 text-sm flex items-center gap-2 mb-2">
                    <CheckCircle className="w-4 h-4" />Novamente Confirmados ({comparison.confirmedNow.length})
                  </h4>
                  <div className="max-h-32 overflow-y-auto space-y-1">
                    {comparison.confirmedNow.length === 0
                      ? <p className="text-xs text-slate-400">Nenhum selo recém-confirmado.</p>
                      : comparison.confirmedNow.map(({ b }, i) => (
                        <div key={i} className="text-xs">
                          <span className="font-mono font-bold text-slate-700">{b.seal_number}</span>
                          <span className="text-slate-500"> · {b.status}</span>
                        </div>
                      ))}
                  </div>
                </Card>
              </div>

              {/* Mudanças de estado */}
              {comparison.statusChanged.length > 0 && (
                <Card className="p-3 bg-purple-50 border-purple-200">
                  <h4 className="font-semibold text-purple-800 text-sm mb-2">
                    Mudanças de Estado ({comparison.statusChanged.length})
                  </h4>
                  <div className="max-h-40 overflow-y-auto space-y-1">
                    {comparison.statusChanged.map(({ a, b }, i) => (
                      <div key={i} className="text-xs flex items-center gap-2">
                        <span className="font-mono font-bold text-slate-700">{a.seal_number}</span>
                        <Badge variant="outline" className="text-xs">{a.status}</Badge>
                        <ArrowRight className="w-3 h-3 text-slate-400" />
                        <Badge variant="outline" className="text-xs">{b.status}</Badge>
                      </div>
                    ))}
                  </div>
                </Card>
              )}
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}