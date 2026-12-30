import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Plus, ClipboardCheck, Eye, Play, CheckCircle, Lock, Star, FileDown } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useUserPermissions } from "@/lib/permissions";
import { generateSessionNumber } from "@/lib/sealReconciliation";
import CountingPanel from "@/components/seals/CountingPanel";
import { isInventoryFinalized, isInventoryLocked, INVENTORY_LOCKED_MSG } from "@/lib/sealInventory";

const SESSION_STATUS = {
  aberto: { label: "Aberto", color: "bg-blue-100 text-blue-700" },
  em_contagem: { label: "Em Contagem", color: "bg-amber-100 text-amber-700" },
  em_revisao: { label: "Em Revisão", color: "bg-purple-100 text-purple-700" },
  fechado: { label: "Fechado", color: "bg-slate-200 text-slate-700" },
  finalizado: { label: "Finalizado", color: "bg-emerald-100 text-emerald-700" },
};

export default function InventorySessionsTab() {
  const [createOpen, setCreateOpen] = useState(false);
  const [countingSession, setCountingSession] = useState(null);
  const [viewReadOnly, setViewReadOnly] = useState(false);
  const queryClient = useQueryClient();
  const { user } = useUserPermissions();

  const { data: sessions = [], isLoading } = useQuery({
    queryKey: ["sealInventorySessions"],
    queryFn: () => base44.entities.SealInventorySession.list("-date"),
  });
  const { data: locations = [] } = useQuery({
    queryKey: ["sealLocations"],
    queryFn: () => base44.entities.SealLocation.list(),
  });
  const { data: equipment = [] } = useQuery({
    queryKey: ["equipment"],
    queryFn: () => base44.entities.Equipment.list(),
  });

  const createMutation = useMutation({
    mutationFn: (d) => base44.entities.SealInventorySession.create(d),
    onSuccess: (newSession) => {
      queryClient.invalidateQueries({ queryKey: ["sealInventorySessions"] });
      setCreateOpen(false);
      toast.success("Inventário criado! Pode iniciar a contagem.");
      setCountingSession(newSession);
    },
    onError: () => toast.error("Erro ao criar inventário"),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.SealInventorySession.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["sealInventorySessions"] });
      queryClient.invalidateQueries({ queryKey: ["equipment"] });
    },
  });

  const handleCreate = (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const location = formData.get("location");
    const team = formData.get("team");
    const notes = formData.get("notes");

    const sealsAtLocation = location ? equipment.filter(eq => (eq.current_location || eq.location) === location) : equipment;

    createMutation.mutate({
      session_number: generateSessionNumber(sessions),
      title: `Inventário de Reconciliação — ${new Date().toLocaleDateString("pt-PT")}`,
      date: new Date().toISOString().split("T")[0],
      location: location || "Geral",
      responsible_id: user?.id,
      responsible_name: user?.full_name,
      team: team || "",
      status: "em_contagem",
      seals_expected: sealsAtLocation.length,
      corridor: user?.data?.corridor || "Norte",
      notes: notes || "",
    });
  };

  const handleStartCounting = (session) => {
    setViewReadOnly(false);
    setCountingSession(session);
  };

  const handleViewSession = (session) => {
    setViewReadOnly(true);
    setCountingSession(session);
  };

  const handleCloseSession = (session) => {
    updateMutation.mutate({
      id: session.id,
      data: { status: "fechado", closed_at: new Date().toISOString(), closed_by: user?.full_name },
    }, {
      onSuccess: () => {
        toast.success("Inventário fechado!");
        setCountingSession(null);
      },
    });
  };

  const handleSetReference = (session) => {
    updateMutation.mutate({
      id: session.id,
      data: {
        is_reference_point: true,
        reference_set_at: new Date().toISOString(),
        reference_set_by: user?.full_name,
        previous_balance: session.seals_expected,
        confirmed_balance: session.seals_found,
      },
    }, {
      onSuccess: () => toast.success("Novo saldo de referência estabelecido!"),
    });
  };

  if (countingSession) {
    return <CountingPanel session={countingSession} onClose={() => { setCountingSession(null); setViewReadOnly(false); }} onCloseSession={handleCloseSession} readOnly={viewReadOnly} />;
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-lg font-semibold text-white">Sessões de Inventário</h2>
        <Button onClick={() => setCreateOpen(true)} className="bg-blue-600 hover:bg-blue-700">
          <Plus className="w-4 h-4 mr-1.5" />Novo Inventário
        </Button>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12"><Loader2 className="w-8 h-8 animate-spin text-blue-400" /></div>
      ) : sessions.length === 0 ? (
        <div className="bg-white/90 rounded-xl p-12 text-center">
          <ClipboardCheck className="w-12 h-12 mx-auto text-slate-300 mb-3" />
          <p className="text-slate-500">Nenhuma sessão de inventário criada</p>
          <p className="text-xs text-slate-400 mt-1">Crie um novo inventário para iniciar a reconciliação</p>
        </div>
      ) : (
        <div className="space-y-2">
          {sessions.map(s => (
            <div key={s.id} className="bg-white/90 rounded-xl p-4 shadow-sm border border-slate-100 flex items-center gap-4">
              <div className="flex-shrink-0">
                <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center">
                  <ClipboardCheck className="w-5 h-5 text-blue-600" />
                </div>
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="font-mono font-bold text-slate-800 text-sm">{s.session_number}</p>
                  <Badge className={cn("text-xs", SESSION_STATUS[s.status]?.color)}>{SESSION_STATUS[s.status]?.label}</Badge>
                  {isInventoryFinalized(s) && <Badge className="text-xs bg-emerald-100 text-emerald-700"><Lock className="w-3 h-3 mr-1" />Bloqueado</Badge>}
                  {s.is_reference_point && <Badge className="text-xs bg-amber-100 text-amber-700"><Star className="w-3 h-3 mr-1" />Referência</Badge>}
                </div>
                <p className="text-sm text-slate-600 truncate">{s.title}</p>
                <p className="text-xs text-slate-400">
                  {s.location} · {s.responsible_name} · {new Date(s.date).toLocaleDateString("pt-PT")}
                  {isInventoryFinalized(s) && s.finalized_at && (
                    <span className="text-emerald-600"> · Finalizado em {new Date(s.finalized_at).toLocaleDateString("pt-PT")}</span>
                  )}
                </p>
              </div>
              <div className="flex items-center gap-4 text-sm">
                <div className="text-center"><p className="font-bold text-blue-700">{s.seals_expected}</p><p className="text-xs text-slate-400">Esperados</p></div>
                <div className="text-center"><p className="font-bold text-emerald-700">{s.seals_found}</p><p className="text-xs text-slate-400">Encontrados</p></div>
                <div className="text-center"><p className="font-bold text-red-600">{s.seals_not_found}</p><p className="text-xs text-slate-400">Não encontrados</p></div>
                <div className="text-center"><p className="font-bold text-amber-600">{s.divergence_count}</p><p className="text-xs text-slate-400">Divergências</p></div>
              </div>
              <div className="flex gap-1">
                {isInventoryFinalized(s) && (
                  <Button size="sm" variant="outline" onClick={() => handleViewSession(s)} className="border-blue-400 text-blue-700 hover:bg-blue-50">
                    <Eye className="w-3.5 h-3.5 mr-1" />Consultar
                  </Button>
                )}
                {!isInventoryLocked(s) && (
                  <Button size="sm" onClick={() => handleStartCounting(s)} className="bg-blue-600 hover:bg-blue-700">
                    <Play className="w-3.5 h-3.5 mr-1" />Contar
                  </Button>
                )}
                {s.status === "fechado" && !s.is_reference_point && (
                  <Button size="sm" variant="outline" onClick={() => handleSetReference(s)} className="border-amber-400 text-amber-700 hover:bg-amber-50">
                    <Star className="w-3.5 h-3.5 mr-1" />Referência
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create dialog */}
      <Dialog open={createOpen} onOpenChange={() => setCreateOpen(false)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Plus className="w-5 h-5 text-blue-600" />Novo Inventário de Reconciliação</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-3">
            <div>
              <Label>Localização</Label>
              <Select name="location">
                <SelectTrigger><SelectValue placeholder="Seleccionar localização" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={null}>Geral (todas as localizações)</SelectItem>
                  {locations.map(l => <SelectItem key={l.id} value={l.name}>{l.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Equipa de Contagem</Label>
              <Input name="team" placeholder="Nomes dos elementos da equipa" />
            </div>
            <div>
              <Label>Observações</Label>
              <Input name="notes" placeholder="Opcional" />
            </div>
            <div className="bg-blue-50 rounded-lg p-3 text-xs text-blue-700">
              <p><strong>Responsável:</strong> {user?.full_name}</p>
              <p><strong>Data:</strong> {new Date().toLocaleDateString("pt-PT")}</p>
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Cancelar</Button>
              <Button type="submit" disabled={createMutation.isPending} className="bg-blue-600 hover:bg-blue-700">
                {createMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}Criar e Iniciar
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}