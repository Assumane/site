import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Plus, Trash2, Users, Loader2 } from "lucide-react";
import { toast } from "sonner";

const TEAM_TYPES = ["Operações", "Manutenção", "Compras", "Outro"];

export default function TeamsTab({ user }) {
  const [teamOpen, setTeamOpen] = useState(false);
  const [teamName, setTeamName] = useState("");
  const [teamType, setTeamType] = useState("Operações");
  const queryClient = useQueryClient();
  const isAdmin = user?.role === "admin";

  const { data: teams = [], isLoading } = useQuery({ queryKey: ["teams"], queryFn: () => base44.entities.Team.list() });
  const { data: channels = [] } = useQuery({ queryKey: ["channels"], queryFn: () => base44.entities.Channel.list() });

  const createTeam = useMutation({
    mutationFn: (data) => base44.entities.Team.create(data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["teams"] }); setTeamOpen(false); setTeamName(""); toast.success("Equipa criada!"); },
  });
  const deleteTeam = useMutation({
    mutationFn: (id) => base44.entities.Team.delete(id),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["teams"] }); toast.success("Equipa eliminada!"); },
  });

  const handleCreate = () => { if (!teamName.trim()) return; createTeam.mutate({ name: teamName.trim(), type: teamType, created_by_name: user.full_name }); };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <p className="text-sm text-slate-600">Gerir equipas e departamentos</p>
        {isAdmin && <Button onClick={() => setTeamOpen(true)} className="bg-blue-600 hover:bg-blue-700"><Plus className="w-4 h-4 mr-1" />Nova Equipa</Button>}
      </div>
      {isLoading ? (
        <div className="flex justify-center py-10"><Loader2 className="w-6 h-6 animate-spin text-blue-400" /></div>
      ) : teams.length === 0 ? (
        <div className="text-center py-10 text-slate-400"><Users className="w-12 h-12 mx-auto mb-2 opacity-50" /><p>Sem equipas criadas. {isAdmin && "Crie a primeira equipa!"}</p></div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {teams.map(team => (
            <div key={team.id} className="bg-white rounded-xl border border-slate-200 p-4">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-blue-600" />
                  <span className="font-semibold text-slate-800">{team.name}</span>
                </div>
                {isAdmin && <button onClick={() => deleteTeam.mutate(team.id)} className="text-red-400 hover:text-red-600"><Trash2 className="w-4 h-4" /></button>}
              </div>
              <Badge className="text-xs bg-slate-100 text-slate-600 mb-2">{team.type}</Badge>
              {team.description && <p className="text-xs text-slate-500">{team.description}</p>}
              <p className="text-xs text-slate-400 mt-2">{channels.filter(c => c.team_id === team.id).length} canal(is)</p>
            </div>
          ))}
        </div>
      )}
      <Dialog open={teamOpen} onOpenChange={setTeamOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Nova Equipa</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Nome da Equipa</Label><Input value={teamName} onChange={e => setTeamName(e.target.value)} placeholder="Ex: Operações" /></div>
            <div><Label>Tipo</Label><Select value={teamType} onValueChange={setTeamType}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{TEAM_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent></Select></div>
            <div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setTeamOpen(false)}>Cancelar</Button><Button onClick={handleCreate} disabled={createTeam.isPending} className="bg-blue-600 hover:bg-blue-700">{createTeam.isPending && <Loader2 className="w-4 h-4 mr-1 animate-spin" />}Criar</Button></div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}