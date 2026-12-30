import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Search, X, Check, Users, Loader2, Video, Calendar, Clock, UserPlus, Building } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export default function CreateMeetingDialog({ open, onClose, user }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState("");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState([]);
  const queryClient = useQueryClient();

  useEffect(() => {
    if (open) { setTitle(""); setDescription(""); setDate(""); setStartTime(""); setEndTime(""); setSearch(""); setSelected([]); }
  }, [open]);

  const { data: users = [] } = useQuery({ queryKey: ["usersList"], queryFn: () => base44.entities.User.list(), enabled: open });
  const { data: teams = [] } = useQuery({ queryKey: ["teams"], queryFn: () => base44.entities.Team.list(), enabled: open });

  const createMeeting = useMutation({
    mutationFn: (data) => base44.entities.Meeting.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["allMeetings"] });
      queryClient.invalidateQueries({ queryKey: ["calendarMeetings"] });
      queryClient.invalidateQueries({ queryKey: ["meetings"] });
      onClose();
      toast.success("Reunião criada com sucesso! Os convites serão enviados aos participantes.");
    },
    onError: () => toast.error("Erro ao criar reunião."),
  });

  const otherUsers = users.filter(u => u.id !== user.id);
  const filtered = otherUsers.filter(u =>
    u.full_name?.toLowerCase().includes(search.toLowerCase()) ||
    u.email?.toLowerCase().includes(search.toLowerCase())
  );

  const toggleParticipant = (u) => {
    setSelected(prev => prev.find(p => p.id === u.id)
      ? prev.filter(p => p.id !== u.id)
      : [...prev, { id: u.id, name: u.full_name, email: u.email }]);
  };

  const removeParticipant = (id) => setSelected(prev => prev.filter(p => p.id !== id));

  const isInSelected = (id) => selected.some(p => p.id === id);

  const handleCreate = () => {
    if (!title.trim()) { toast.error("Título é obrigatório"); return; }
    if (!date || !startTime) { toast.error("Data e hora de início são obrigatórias"); return; }
    const roomName = `mects_meeting_${Date.now()}`;
    const startISO = new Date(`${date}T${startTime}`).toISOString();
    const endISO = endTime ? new Date(`${date}T${endTime}`).toISOString() : "";
    createMeeting.mutate({
      title: title.trim(), objective: description,
      host_id: user.id, host_name: user.full_name,
      type: "video", status: "scheduled",
      start_time: startISO, end_time: endISO,
      participants: JSON.stringify(selected),
      jitsi_room: roomName, room: roomName,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><Video className="w-5 h-5 text-purple-600" />Criar Reunião</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          {/* Meeting fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <Label>Título da Reunião *</Label>
              <Input value={title} onChange={e => setTitle(e.target.value)} placeholder="Ex: Reunião semanal de operações" />
            </div>
            <div className="sm:col-span-2">
              <Label>Descrição</Label>
              <Input value={description} onChange={e => setDescription(e.target.value)} placeholder="Objectivo da reunião" />
            </div>
            <div><Label>Data *</Label><Input type="date" value={date} onChange={e => setDate(e.target.value)} /></div>
            <div className="grid grid-cols-2 gap-2">
              <div><Label>Início *</Label><Input type="time" value={startTime} onChange={e => setStartTime(e.target.value)} /></div>
              <div><Label>Fim</Label><Input type="time" value={endTime} onChange={e => setEndTime(e.target.value)} /></div>
            </div>
          </div>

          {/* Participant selection */}
          <div className="border-t pt-3">
            <Label className="flex items-center gap-1.5 mb-2"><Users className="w-4 h-4" />Seleccionar Participantes</Label>
            <div className="relative mb-2">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Pesquisar utilizador por nome ou email..." className="pl-8" />
            </div>

            {/* User list */}
            <div className="max-h-40 overflow-y-auto border border-slate-200 rounded-lg divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-4">Nenhum utilizador encontrado.</p>
              ) : filtered.map(u => (
                <button key={u.id} type="button" onClick={() => toggleParticipant(u)}
                  className={cn("w-full flex items-center gap-3 px-3 py-2 text-left transition-colors",
                    isInSelected(u.id) ? "bg-blue-50" : "hover:bg-slate-50")}>
                  <div className={cn("w-5 h-5 rounded border-2 flex items-center justify-center flex-shrink-0",
                    isInSelected(u.id) ? "bg-blue-600 border-blue-600" : "border-slate-300")}>
                    {isInSelected(u.id) && <Check className="w-3 h-3 text-white" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-800 truncate">{u.full_name}</p>
                    <p className="text-xs text-slate-500 truncate">{u.email}</p>
                  </div>
                </button>
              ))}
            </div>

            {/* Selected participants */}
            {selected.length > 0 && (
              <div className="mt-3">
                <p className="text-xs font-semibold text-slate-600 mb-1.5">Participantes seleccionados ({selected.length}):</p>
                <div className="flex flex-wrap gap-1.5">
                  {selected.map(p => (
                    <Badge key={p.id} className="bg-blue-100 text-blue-700 flex items-center gap-1 pr-1">
                      <span>👤 {p.name}</span>
                      <button type="button" onClick={() => removeParticipant(p.id)} className="ml-0.5 hover:text-red-600">
                        <X className="w-3 h-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-2 pt-3 border-t">
            <Button variant="outline" onClick={onClose}>Cancelar</Button>
            <Button onClick={handleCreate} disabled={createMeeting.isPending} className="bg-purple-600 hover:bg-purple-700">
              {createMeeting.isPending ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Calendar className="w-4 h-4 mr-1" />}
              Criar Reunião
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}