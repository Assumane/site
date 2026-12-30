import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Video, Plus, ExternalLink, Loader2, Calendar, Clock, Users } from "lucide-react";
import { toast } from "sonner";
import CreateMeetingDialog from "./CreateMeetingDialog";

export default function MeetingsTab({ user }) {
  const [meetingOpen, setMeetingOpen] = useState(false);
  const queryClient = useQueryClient();

  const { data: meetings = [], isLoading } = useQuery({
    queryKey: ["allMeetings"],
    queryFn: () => base44.entities.Meeting.list("-start_time"),
  });

  const joinMeeting = (m) => { window.open(`https://meet.jit.si/${m.jitsi_room}`, "_blank"); };
  const cancelMeeting = useMutation({
    mutationFn: ({ id, data }) => base44.entities.Meeting.update(id, data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["allMeetings"] }); toast.success("Reunião cancelada!"); },
  });

  const handleCancel = (m) => {
    cancelMeeting.mutate({ id: m.id, data: { status: "cancelled" } });
  };

  const getParticipants = (m) => {
    if (!m.participants) return [];
    try { return JSON.parse(m.participants); } catch { return []; }
  };

  const upcoming = meetings.filter(m => m.status === "scheduled" || m.status === "in_progress");
  const past = meetings.filter(m => m.status === "completed" || m.status === "cancelled");

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <p className="text-sm text-slate-600">Agendar e gerir reuniões com participantes</p>
        <Button onClick={() => setMeetingOpen(true)} className="bg-purple-600 hover:bg-purple-700"><Plus className="w-4 h-4 mr-1" />Criar Reunião</Button>
      </div>
      {isLoading ? (
        <div className="flex justify-center py-10"><Loader2 className="w-6 h-6 animate-spin text-blue-400" /></div>
      ) : (
        <div className="space-y-4">
          <div>
            <p className="text-sm font-semibold text-slate-700 mb-2 flex items-center gap-1.5"><Calendar className="w-4 h-4 text-blue-600" />Próximas Reuniões</p>
            {upcoming.length === 0 ? <p className="text-xs text-slate-400">Sem reuniões agendadas.</p> : (
              <div className="space-y-2">
                {upcoming.map(m => {
                  const participants = getParticipants(m);
                  return (
                    <div key={m.id} className="bg-white rounded-xl border border-slate-200 p-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <Video className="w-5 h-5 text-purple-600" />
                          <div>
                            <p className="font-medium text-slate-800">{m.title}</p>
                            <p className="text-xs text-slate-500 flex items-center gap-2">
                              <Calendar className="w-3 h-3" />{m.start_time ? new Date(m.start_time).toLocaleDateString("pt-PT") : "—"}
                              <Clock className="w-3 h-3" />{m.start_time ? new Date(m.start_time).toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit" }) : "—"}
                            </p>
                            {m.objective && <p className="text-xs text-slate-400 mt-0.5">{m.objective}</p>}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button onClick={() => joinMeeting(m)} size="sm" className="bg-green-600 hover:bg-green-700"><ExternalLink className="w-3 h-3 mr-1" />Entrar</Button>
                          <Button onClick={() => handleCancel(m)} size="sm" variant="outline" className="text-red-600 border-red-300 hover:bg-red-50">Cancelar</Button>
                        </div>
                      </div>
                      {participants.length > 0 && (
                        <div className="mt-2 pt-2 border-t border-slate-100">
                          <p className="text-xs text-slate-500 flex items-center gap-1 mb-1"><Users className="w-3 h-3" />Participantes ({participants.length}):</p>
                          <div className="flex flex-wrap gap-1">
                            <Badge className="text-xs bg-slate-100 text-slate-600">👤 {m.host_name} (Organizador)</Badge>
                            {participants.map(p => <Badge key={p.id} className="text-xs bg-blue-50 text-blue-700">👤 {p.name}</Badge>)}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
          {past.length > 0 && (
            <div>
              <p className="text-sm font-semibold text-slate-700 mb-2">📜 Histórico</p>
              <div className="space-y-1">
                {past.slice(0, 10).map(m => (
                  <div key={m.id} className="flex items-center gap-2 text-xs text-slate-500 px-3 py-1.5 bg-slate-50 rounded-lg">
                    <Video className="w-3 h-3" />{m.title} · {m.start_time ? new Date(m.start_time).toLocaleDateString("pt-PT") : "—"}
                    <Badge className="text-xs bg-slate-200 text-slate-600">{m.status}</Badge>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
      <CreateMeetingDialog open={meetingOpen} onClose={() => setMeetingOpen(false)} user={user} />
    </div>
  );
}