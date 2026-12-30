import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Plus, Hash, Trash2, Loader2 } from "lucide-react";
import { toast } from "sonner";

const CHANNEL_TYPES = [
  { value: "general", label: "Geral" }, { value: "corridor", label: "Corredor" },
  { value: "incidents", label: "Incidentes" }, { value: "equipment", label: "Equipamentos" },
  { value: "preventive", label: "Manutenção Preventiva" }, { value: "purchases", label: "Pedidos" },
  { value: "approvals", label: "Aprovações" }, { value: "suppliers", label: "Fornecedores" },
  { value: "custom", label: "Personalizado" },
];

export default function ChannelsTab({ user }) {
  const [channelOpen, setChannelOpen] = useState(false);
  const [channelName, setChannelName] = useState("");
  const [channelType, setChannelType] = useState("general");
  const [selectedTeam, setSelectedTeam] = useState("");
  const queryClient = useQueryClient();
  const isAdmin = user?.role === "admin";

  const { data: teams = [], isLoading } = useQuery({ queryKey: ["teams"], queryFn: () => base44.entities.Team.list() });
  const { data: channels = [] } = useQuery({ queryKey: ["channels"], queryFn: () => base44.entities.Channel.list() });

  const createChannel = useMutation({
    mutationFn: (data) => base44.entities.Channel.create(data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["channels"] }); setChannelOpen(false); setChannelName(""); toast.success("Canal criado!"); },
  });
  const deleteChannel = useMutation({
    mutationFn: (id) => base44.entities.Channel.delete(id),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["channels"] }); toast.success("Canal eliminado!"); },
  });

  const handleCreate = () => {
    if (!channelName.trim() || !selectedTeam) return;
    const team = teams.find(t => t.id === selectedTeam);
    createChannel.mutate({ team_id: selectedTeam, team_name: team?.name || "", name: channelName.trim(), type: channelType, created_by_name: user.full_name });
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <p className="text-sm text-slate-600">Gerir canais de comunicação por equipa</p>
        {isAdmin && <Button onClick={() => { setChannelOpen(true); setSelectedTeam(teams[0]?.id || ""); }} className="bg-blue-600 hover:bg-blue-700"><Plus className="w-4 h-4 mr-1" />Novo Canal</Button>}
      </div>
      {isLoading ? (
        <div className="flex justify-center py-10"><Loader2 className="w-6 h-6 animate-spin text-blue-400" /></div>
      ) : teams.length === 0 ? (
        <p className="text-center text-slate-400 py-10">Crie uma equipa primeiro antes de adicionar canais.</p>
      ) : (
        <div className="space-y-3">
          {teams.map(team => {
            const tch = channels.filter(c => c.team_id === team.id);
            return (
              <div key={team.id} className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                <div className="px-4 py-2 bg-slate-50 border-b border-slate-200 font-semibold text-slate-700 text-sm">{team.name}</div>
                <div className="p-3 space-y-1">
                  {tch.length === 0 ? <p className="text-xs text-slate-400 px-2 py-1">Sem canais nesta equipa.</p> : tch.map(ch => (
                    <div key={ch.id} className="flex items-center justify-between px-2 py-1.5 rounded-lg hover:bg-slate-50">
                      <div className="flex items-center gap-2">
                        <Hash className="w-4 h-4 text-slate-400" />
                        <span className="text-sm text-slate-700">{ch.name}</span>
                        <Badge className="text-xs bg-blue-50 text-blue-600">{CHANNEL_TYPES.find(t => t.value === ch.type)?.label || ch.type}</Badge>
                      </div>
                      {isAdmin && <button onClick={() => deleteChannel.mutate(ch.id)} className="text-red-400 hover:text-red-600 p-1"><Trash2 className="w-3.5 h-3.5" /></button>}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
      <Dialog open={channelOpen} onOpenChange={setChannelOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Novo Canal</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Equipa</Label><Select value={selectedTeam} onValueChange={setSelectedTeam}><SelectTrigger><SelectValue placeholder="Seleccionar equipa" /></SelectTrigger><SelectContent>{teams.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}</SelectContent></Select></div>
            <div><Label>Nome do Canal</Label><Input value={channelName} onChange={e => setChannelName(e.target.value)} placeholder="Ex: Canal Geral" /></div>
            <div><Label>Tipo</Label><Select value={channelType} onValueChange={setChannelType}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{CHANNEL_TYPES.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}</SelectContent></Select></div>
            <div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setChannelOpen(false)}>Cancelar</Button><Button onClick={handleCreate} disabled={createChannel.isPending || !selectedTeam} className="bg-blue-600 hover:bg-blue-700">{createChannel.isPending && <Loader2 className="w-4 h-4 mr-1 animate-spin" />}Criar</Button></div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}