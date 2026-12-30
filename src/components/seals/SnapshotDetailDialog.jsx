import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card } from "@/components/ui/card";
import { Package, CheckCircle, XCircle, AlertTriangle, Clock, Wrench, Truck, Plus, RotateCcw, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { fetchSnapshotItems, formatSnapshotDateTime, SNAPSHOT_STATUS_META, INVENTORY_TYPE_META } from "@/lib/inventorySnapshot";

export default function SnapshotDetailDialog({ snapshot, open, onOpenChange }) {
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterValidated, setFilterValidated] = useState("all");

  const { data: items = [], isLoading } = useQuery({
    queryKey: ["inventorySnapshotItems", snapshot?.id],
    queryFn: () => fetchSnapshotItems(snapshot.id),
    enabled: !!snapshot?.id,
  });

  const filteredItems = useMemo(() => {
    return items.filter(it => {
      if (search && !it.seal_number?.toLowerCase().includes(search.toLowerCase()) &&
          !it.qr_code?.toLowerCase().includes(search.toLowerCase())) return false;
      if (filterStatus !== "all" && it.status !== filterStatus) return false;
      if (filterValidated === "validated" && !it.validated) return false;
      if (filterValidated === "pending" && it.validated) return false;
      return true;
    });
  }, [items, search, filterStatus, filterValidated]);

  if (!snapshot) return null;

  const userNames = (() => { try { return JSON.parse(snapshot.user_names || "[]"); } catch { return []; } })();
  const corrections = (() => { try { return JSON.parse(snapshot.correction_history || "[]"); } catch { return []; } })();

  const kpis = [
    { label: "Total", value: snapshot.total_seals, icon: Package, color: "text-blue-700 bg-blue-50" },
    { label: "Confirmados", value: snapshot.confirmed, icon: CheckCircle, color: "text-emerald-700 bg-emerald-50" },
    { label: "Não Encontrados", value: snapshot.not_found, icon: XCircle, color: "text-yellow-700 bg-yellow-50" },
    { label: "Danificados", value: snapshot.damaged, icon: AlertTriangle, color: "text-red-700 bg-red-50" },
    { label: "Perdidos", value: snapshot.lost, icon: XCircle, color: "text-rose-700 bg-rose-50" },
    { label: "Em Trânsito", value: snapshot.in_transit, icon: Truck, color: "text-cyan-700 bg-cyan-50" },
    { label: "Em Manutenção", value: snapshot.in_maintenance, icon: Wrench, color: "text-orange-700 bg-orange-50" },
    { label: "Disponíveis", value: snapshot.available, icon: CheckCircle, color: "text-green-700 bg-green-50" },
    { label: "Novos", value: snapshot.new_seals, icon: Plus, color: "text-indigo-700 bg-indigo-50" },
    { label: "Reparados", value: snapshot.repaired, icon: RotateCcw, color: "text-teal-700 bg-teal-50" },
    { label: "Pendentes", value: snapshot.pending, icon: Clock, color: "text-amber-700 bg-amber-50" },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 flex-wrap">
            <Badge className={INVENTORY_TYPE_META[snapshot.inventory_type]?.color}>
              {INVENTORY_TYPE_META[snapshot.inventory_type]?.label}
            </Badge>
            <span className="text-slate-800">Snapshot — {new Date(snapshot.snapshot_date).toLocaleDateString("pt-PT")}</span>
            <Badge className={SNAPSHOT_STATUS_META[snapshot.status]?.color}>
              {SNAPSHOT_STATUS_META[snapshot.status]?.label}
            </Badge>
            {snapshot.is_protected && <Badge className="bg-slate-800 text-white">🔒 Protegido</Badge>}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Metadados */}
          <Card className="p-3 bg-slate-50 border-slate-200">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-sm">
              <div><span className="text-slate-500 text-xs">Data:</span> <strong>{new Date(snapshot.snapshot_date).toLocaleDateString("pt-PT")}</strong></div>
              <div><span className="text-slate-500 text-xs">Hora:</span> <strong>{snapshot.snapshot_time}</strong></div>
              <div><span className="text-slate-500 text-xs">Corredor:</span> <strong>{snapshot.corridor || "Todos"}</strong></div>
              <div><span className="text-slate-500 text-xs">Terminal:</span> <strong>{snapshot.terminal || "—"}</strong></div>
              <div><span className="text-slate-500 text-xs">Utilizador(es):</span> <strong>{userNames.join(", ") || "—"}</strong></div>
              <div><span className="text-slate-500 text-xs">Criado por:</span> <strong>{snapshot.created_by_name || "—"}</strong></div>
              <div><span className="text-slate-500 text-xs">Fechado em:</span> <strong>{formatSnapshotDateTime(snapshot.closed_at)}</strong></div>
              {snapshot.session_number && <div><span className="text-slate-500 text-xs">Sessão:</span> <strong className="font-mono">{snapshot.session_number}</strong></div>}
            </div>
            {snapshot.observations && (
              <div className="mt-2 pt-2 border-t border-slate-200">
                <span className="text-slate-500 text-xs">Observações: </span>
                <span className="text-slate-700">{snapshot.observations}</span>
              </div>
            )}
          </Card>

          {/* KPIs */}
          <div className="grid grid-cols-3 md:grid-cols-6 gap-2">
            {kpis.map((kpi, i) => (
              <div key={i} className={cn("rounded-lg p-2.5 border border-slate-100", kpi.color)}>
                <div className="flex items-center gap-1.5">
                  <kpi.icon className="w-3.5 h-3.5" />
                  <p className="text-[10px] font-medium opacity-80">{kpi.label}</p>
                </div>
                <p className="text-lg font-bold mt-0.5">{kpi.value}</p>
              </div>
            ))}
          </div>

          {/* Filtros da lista de selos */}
          <div className="flex flex-wrap gap-2 items-center">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <Input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Pesquisar selo..."
                className="pl-8"
              />
            </div>
            <Select value={filterValidated} onValueChange={setFilterValidated}>
              <SelectTrigger className="w-[140px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                <SelectItem value="validated">Validados</SelectItem>
                <SelectItem value="pending">Pendentes</SelectItem>
              </SelectContent>
            </Select>
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos estados</SelectItem>
                <SelectItem value="disponivel">Disponível</SelectItem>
                <SelectItem value="em_uso">Em uso</SelectItem>
                <SelectItem value="em_transito">Em trânsito</SelectItem>
                <SelectItem value="em_manutencao">Em manutenção</SelectItem>
                <SelectItem value="danificado">Danificado</SelectItem>
                <SelectItem value="perdido">Perdido</SelectItem>
                <SelectItem value="reparado">Reparado</SelectItem>
              </SelectContent>
            </Select>
            <Badge className="bg-slate-100 text-slate-600">{filteredItems.length} selo(s)</Badge>
          </div>

          {/* Tabela de selos */}
          <div className="border border-slate-200 rounded-lg overflow-hidden max-h-[400px] overflow-y-auto">
            {isLoading ? (
              <p className="text-center py-8 text-slate-400 text-sm">A carregar selos...</p>
            ) : filteredItems.length === 0 ? (
              <p className="text-center py-8 text-slate-400 text-sm">Nenhum selo encontrado.</p>
            ) : (
              <table className="w-full">
                <thead className="sticky top-0 bg-slate-50">
                  <tr>
                    <th className="text-left">Número</th>
                    <th className="text-left">Tipo</th>
                    <th className="text-left">Fabricante</th>
                    <th className="text-left">Corredor</th>
                    <th className="text-left">Estado</th>
                    <th className="text-left">Validado</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredItems.map((it, i) => (
                    <tr key={i}>
                      <td className="font-mono font-bold text-slate-800">{it.seal_number}</td>
                      <td>{it.seal_type || "—"}</td>
                      <td>{it.supplier || "—"}</td>
                      <td>{it.corridor || "—"}</td>
                      <td><Badge variant="outline" className="text-xs">{it.status || "—"}</Badge></td>
                      <td>
                        {it.validated
                          ? <Badge className="bg-emerald-100 text-emerald-700 text-xs">Validado</Badge>
                          : <Badge className="bg-amber-100 text-amber-700 text-xs">Pendente</Badge>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {/* Histórico de correções */}
          {corrections.length > 0 && (
            <Card className="p-3 bg-amber-50 border-amber-200">
              <h4 className="font-semibold text-amber-800 text-sm mb-2 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4" />Histórico de Correções ({corrections.length})
              </h4>
              <div className="space-y-2">
                {corrections.map((c, i) => (
                  <div key={i} className="text-xs bg-white rounded-lg p-2 border border-amber-100">
                    <div className="flex justify-between">
                      <span className="font-medium text-slate-700">{c.field}</span>
                      <span className="text-slate-400">{formatSnapshotDateTime(c.corrected_at)}</span>
                    </div>
                    <div className="mt-1 text-slate-600">
                      <span className="line-through text-red-500">{String(c.old_value)}</span>
                      {" → "}
                      <span className="font-bold text-emerald-700">{String(c.new_value)}</span>
                    </div>
                    <div className="mt-1 text-slate-500">Motivo: {c.reason} · Por: {c.user_name}</div>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}