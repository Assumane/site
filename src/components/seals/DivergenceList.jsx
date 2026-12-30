import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, AlertTriangle, Eye, CheckCircle, Clock } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { DIVERGENCE_TYPES } from "@/lib/sealReconciliation";

const STATUS_COLORS = {
  pendente: "bg-red-100 text-red-700",
  investigando: "bg-amber-100 text-amber-700",
  resolvido: "bg-emerald-100 text-emerald-700",
};

export default function DivergenceList() {
  const [statusFilter, setStatusFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [resolveTarget, setResolveTarget] = useState(null);
  const queryClient = useQueryClient();

  const { data: divergences = [], isLoading } = useQuery({
    queryKey: ["sealDivergences"],
    queryFn: () => base44.entities.SealDivergence.list("-created_date"),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.SealDivergence.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["sealDivergences"] });
      setResolveTarget(null);
      toast.success("Divergência actualizada!");
    },
  });

  const filtered = divergences.filter(d => {
    if (statusFilter !== "all" && d.status !== statusFilter) return false;
    if (typeFilter !== "all" && d.divergence_type !== typeFilter) return false;
    return true;
  });

  const stats = {
    total: divergences.length,
    pendente: divergences.filter(d => d.status === "pendente").length,
    investigando: divergences.filter(d => d.status === "investigando").length,
    resolvido: divergences.filter(d => d.status === "resolvido").length,
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-4 gap-3">
        <div className="bg-white/90 rounded-xl p-3 border border-slate-100">
          <p className="text-xl font-bold text-slate-700">{stats.total}</p>
          <p className="text-xs text-slate-500">Total</p>
        </div>
        <div className="bg-red-50 rounded-xl p-3 border border-red-100">
          <p className="text-xl font-bold text-red-600">{stats.pendente}</p>
          <p className="text-xs text-slate-500">Pendentes</p>
        </div>
        <div className="bg-amber-50 rounded-xl p-3 border border-amber-100">
          <p className="text-xl font-bold text-amber-600">{stats.investigando}</p>
          <p className="text-xs text-slate-500">Investigando</p>
        </div>
        <div className="bg-emerald-50 rounded-xl p-3 border border-emerald-100">
          <p className="text-xl font-bold text-emerald-600">{stats.resolvido}</p>
          <p className="text-xs text-slate-500">Resolvidas</p>
        </div>
      </div>

      <div className="flex gap-3">
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="w-48"><SelectValue placeholder="Tipo" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos Tipos</SelectItem>
            {DIVERGENCE_TYPES.map(t => <SelectItem key={t.key} value={t.key}>{t.label}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-40"><SelectValue placeholder="Estado" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos Estados</SelectItem>
            <SelectItem value="pendente">Pendentes</SelectItem>
            <SelectItem value="investigando">Investigando</SelectItem>
            <SelectItem value="resolvido">Resolvidas</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12"><Loader2 className="w-8 h-8 animate-spin text-blue-400" /></div>
      ) : filtered.length === 0 ? (
        <div className="bg-white/90 rounded-xl p-12 text-center">
          <AlertTriangle className="w-12 h-12 mx-auto text-slate-300 mb-3" />
          <p className="text-slate-500">Nenhuma divergência encontrada</p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map(d => {
            const typeLabel = DIVERGENCE_TYPES.find(t => t.key === d.divergence_type)?.label || d.divergence_type;
            return (
              <div key={d.id} className="bg-white/90 rounded-xl p-4 shadow-sm border border-slate-100 flex items-center gap-4">
                <div className={cn("w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0",
                  d.status === "pendente" ? "bg-red-50" : d.status === "investigando" ? "bg-amber-50" : "bg-emerald-50")}>
                  <AlertTriangle className={cn("w-5 h-5", d.status === "pendente" ? "text-red-500" : d.status === "investigando" ? "text-amber-500" : "text-emerald-500")} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    {d.seal_number && <span className="font-mono font-bold text-slate-800 text-sm">{d.seal_number}</span>}
                    <Badge className={cn("text-xs", STATUS_COLORS[d.status])}>{d.status}</Badge>
                  </div>
                  <p className="text-sm text-slate-600">{typeLabel}</p>
                  <p className="text-xs text-slate-400 truncate">{d.description}</p>
                  {d.expected_location && <p className="text-xs text-slate-400">Esperado em: {d.expected_location}</p>}
                  {d.deadline && <p className="text-xs text-amber-600 flex items-center gap-1"><Clock className="w-3 h-3" />Prazo: {new Date(d.deadline).toLocaleDateString("pt-PT")}</p>}
                </div>
                <Button size="sm" variant="outline" onClick={() => setResolveTarget(d)}>
                  <Eye className="w-3.5 h-3.5 mr-1" />Resolver
                </Button>
              </div>
            );
          })}
        </div>
      )}

      {resolveTarget && (
        <ResolveDivergenceDialog
          divergence={resolveTarget}
          onClose={() => setResolveTarget(null)}
          onSave={(data) => updateMutation.mutate({ id: resolveTarget.id, data })}
          isSaving={updateMutation.isPending}
        />
      )}
    </div>
  );
}

function ResolveDivergenceDialog({ divergence, onClose, onSave, isSaving }) {
  const [status, setStatus] = useState(divergence.status);
  const [resolution, setResolution] = useState(divergence.resolution || "");

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><AlertTriangle className="w-5 h-5 text-amber-600" />Resolver Divergência</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="bg-slate-50 rounded-lg p-3 text-sm">
            <p><strong>Selo:</strong> {divergence.seal_number || "—"}</p>
            <p><strong>Tipo:</strong> {DIVERGENCE_TYPES.find(t => t.key === divergence.divergence_type)?.label}</p>
            <p><strong>Descrição:</strong> {divergence.description}</p>
          </div>
          <div>
            <Label>Estado</Label>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="pendente">Pendente</SelectItem>
                <SelectItem value="investigando">Investigando</SelectItem>
                <SelectItem value="resolvido">Resolvido</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Resolução</Label>
            <Input value={resolution} onChange={e => setResolution(e.target.value)} placeholder="Descreva a resolução aplicada" />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={onClose}>Cancelar</Button>
            <Button onClick={() => onSave({ status, resolution, resolved_at: status === "resolvido" ? new Date().toISOString() : "" })} disabled={isSaving} className="bg-blue-600 hover:bg-blue-700">
              {isSaving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              <CheckCircle className="w-4 h-4 mr-2" />Guardar
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}