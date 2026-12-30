import { useState, useEffect, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Search, FileText, Send, Eye, Mail, Clock, CheckCircle, XCircle, Package, Trophy } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useRealtimeSync } from "@/hooks/useRealtimeSync";
import { RFQ_STATUS_CONFIG, RFQ_TYPE_CONFIG, computeGrandTotal } from "@/lib/rfqUtils";
import RFQMultiItemDialog from "@/components/rfq/RFQMultiItemDialog";
import RFQDetailDialog from "@/components/rfq/RFQDetailDialog";

export default function RFQList() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [detailRfq, setDetailRfq] = useState(null);
  const [editRfq, setEditRfq] = useState(null);
  const [multiDialogOpen, setMultiDialogOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);

  useRealtimeSync("RFQ", ["rfqs"]);

  const { data: rfqs = [], isLoading } = useQuery({
    queryKey: ["rfqs"],
    queryFn: () => base44.entities.RFQ.list("-created_date", 500),
  });

  useEffect(() => {
    base44.auth.me().then(setCurrentUser).catch(() => {});
  }, []);

  const statusMutation = useMutation({
    mutationFn: ({ id, status }) => base44.entities.RFQ.update(id, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["rfqs"] });
      toast.success("Status actualizado.");
    },
  });

  const filtered = useMemo(() => rfqs.filter(r => {
    const matchSearch = !search ||
      r.rfq_number?.toLowerCase().includes(search.toLowerCase()) ||
      r.title?.toLowerCase().includes(search.toLowerCase()) ||
      r.part_name?.toLowerCase().includes(search.toLowerCase()) ||
      r.supplier?.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === "all" || r.status === statusFilter;
    const matchType = typeFilter === "all" || r.type === typeFilter;
    return matchSearch && matchStatus && matchType;
  }), [rfqs, search, statusFilter, typeFilter]);

  const stats = useMemo(() => ({
    total: rfqs.length,
    rascunho: rfqs.filter(r => r.status === "rascunho").length,
    enviadas: rfqs.filter(r => r.status === "enviada").length,
    recebidas: rfqs.filter(r => r.status === "cotacao-recebida").length,
    aprovadas: rfqs.filter(r => r.status === "aprovada").length,
  }), [rfqs]);

  const statCards = [
    { label: "Total", value: stats.total, icon: FileText, color: "text-blue-300", bg: "bg-blue-500/15" },
    { label: "Rascunhos", value: stats.rascunho, icon: Clock, color: "text-slate-300", bg: "bg-slate-500/15" },
    { label: "Enviadas", value: stats.enviadas, icon: Send, color: "text-cyan-300", bg: "bg-cyan-500/15" },
    { label: "Recebidas", value: stats.recebidas, icon: CheckCircle, color: "text-emerald-300", bg: "bg-emerald-500/15" },
    { label: "Aprovadas", value: stats.aprovadas, icon: Trophy, color: "text-green-300", bg: "bg-green-500/15" },
  ];

  // Helper: parse items count
  const getItemCount = (rfq) => {
    try {
      const items = JSON.parse(rfq.items || "[]");
      return items.length;
    } catch { return 0; }
  };

  return (
    <div className="min-h-screen bg-transparent">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white drop-shadow">Cotações</h1>
            <p className="text-slate-300 text-sm mt-1">Cotações multi-item enviadas aos fornecedores</p>
          </div>
          <Button onClick={() => { setEditRfq(null); setMultiDialogOpen(true); }} className="bg-blue-600 hover:bg-blue-700 text-sm">
            <Mail className="w-4 h-4 mr-2" />Nova Cotação
          </Button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {statCards.map(({ label, value, icon: Icon, color, bg }) => (
            <div key={label} className={cn("rounded-2xl border border-white/10 p-4 flex items-center gap-3", bg)}>
              <Icon className={cn("w-5 h-5 flex-shrink-0", color)} />
              <div>
                <p className="text-white font-bold text-lg leading-none">{value}</p>
                <p className="text-slate-400 text-xs mt-0.5">{label}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Filters */}
        <div className="bg-white/10 backdrop-blur-sm rounded-2xl border border-white/10 p-4 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <Input placeholder="Buscar por nº, título, peça ou fornecedor..." value={search} onChange={e => setSearch(e.target.value)} className="pl-10 bg-white/80" />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-full sm:w-44 bg-white/80"><SelectValue placeholder="Status" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os status</SelectItem>
              <SelectItem value="rascunho">Rascunho</SelectItem>
              <SelectItem value="enviada">Enviada</SelectItem>
              <SelectItem value="cotacao-recebida">Cotação Recebida</SelectItem>
              <SelectItem value="aprovada">Aprovada</SelectItem>
              <SelectItem value="cancelada">Cancelada</SelectItem>
              <SelectItem value="encerrada">Encerrada</SelectItem>
            </SelectContent>
          </Select>
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="w-full sm:w-40 bg-white/80"><SelectValue placeholder="Tipo" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os tipos</SelectItem>
              <SelectItem value="automatic">Automática</SelectItem>
              <SelectItem value="manual">Manual</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Table */}
        {isLoading ? (
          <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-blue-400" /></div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-20">
            <FileText className="w-12 h-12 text-slate-500 mx-auto mb-3" />
            <p className="text-slate-400">Nenhuma cotação encontrada</p>
          </div>
        ) : (
          <div className="bg-white/10 backdrop-blur-sm rounded-2xl border border-white/10 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="bg-white/5">
                    <th className="text-left text-slate-300">Nº</th>
                    <th className="text-left text-slate-300">Título / Peça</th>
                    <th className="text-left text-slate-300">Itens</th>
                    <th className="text-left text-slate-300">Fornecedor</th>
                    <th className="text-right text-slate-300">Total</th>
                    <th className="text-left text-slate-300">Tipo</th>
                    <th className="text-left text-slate-300">Status</th>
                    <th className="text-left text-slate-300">Data</th>
                    <th className="text-right text-slate-300">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(rfq => {
                    const sCfg = RFQ_STATUS_CONFIG[rfq.status] || {};
                    const tCfg = RFQ_TYPE_CONFIG[rfq.type] || {};
                    const itemCount = getItemCount(rfq);
                    const isMulti = itemCount > 0;
                    const total = isMulti ? (rfq.total_value || 0) : 0;
                    return (
                      <tr key={rfq.id} className="border-t border-white/5 hover:bg-white/5">
                        <td className="font-mono text-sm text-white">{rfq.rfq_number}</td>
                        <td className="text-sm text-white">
                          {isMulti ? (rfq.title || `Cotação ${rfq.rfq_number}`) : rfq.part_name}
                          {!isMulti && <><br /><span className="text-xs text-slate-400 font-mono">{rfq.part_code}</span></>}
                        </td>
                        <td className="text-sm">
                          {isMulti ? (
                            <Badge className="bg-blue-100 text-blue-700"><Package className="w-3 h-3 mr-1" />{itemCount}</Badge>
                          ) : (
                            <span className="text-slate-400 text-xs">1 item</span>
                          )}
                        </td>
                        <td className="text-sm text-slate-300">{rfq.supplier || "—"}</td>
                        <td className="text-sm text-right text-white font-semibold">
                          {isMulti ? new Intl.NumberFormat("pt-PT", { minimumFractionDigits: 2 }).format(total) : "—"}
                        </td>
                        <td><Badge className={cn("text-xs", tCfg.color)}>{tCfg.label}</Badge></td>
                        <td><Badge className={cn("text-xs", sCfg.color)}>{sCfg.label}</Badge></td>
                        <td className="text-sm text-slate-300">{rfq.sent_date ? new Date(rfq.sent_date).toLocaleDateString("pt-PT") : "—"}</td>
                        <td className="text-right">
                          <div className="flex justify-end gap-1">
                            {rfq.status === "rascunho" && (
                              <Button size="icon" variant="ghost" className="h-7 w-7 text-blue-300 hover:bg-blue-500/20"
                                onClick={() => { setEditRfq(rfq); setMultiDialogOpen(true); }} title="Editar">
                                <FileText className="w-3.5 h-3.5" />
                              </Button>
                            )}
                            <Button size="icon" variant="ghost" className="h-7 w-7 text-slate-300 hover:bg-white/10"
                              onClick={() => setDetailRfq(rfq)} title="Ver detalhes">
                              <Eye className="w-3.5 h-3.5" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Dialogs */}
        <RFQMultiItemDialog
          open={multiDialogOpen}
          onClose={() => setMultiDialogOpen(false)}
          rfq={editRfq}
          currentUser={currentUser}
          onSaved={() => queryClient.invalidateQueries({ queryKey: ["rfqs"] })}
        />
        <RFQDetailDialog
          rfq={detailRfq}
          open={!!detailRfq}
          onClose={() => setDetailRfq(null)}
          currentUser={currentUser}
          onStatusChange={(id, status) => { statusMutation.mutate({ id, status }); setDetailRfq(null); }}
          onUpdated={() => queryClient.invalidateQueries({ queryKey: ["rfqs"] })}
        />
      </div>
    </div>
  );
}