import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Phone, Video, Plus, ExternalLink, Loader2, Calendar } from "lucide-react";
import { toast } from "sonner";

export default function CallsTab({ user }) {
  const [callOpen, setCallOpen] = useState(false);
  const [callType, setCallType] = useState("audio");
  const [callTitle, setCallTitle] = useState("");
  const queryClient = useQueryClient();

  const { data: meetings = [], isLoading } = useQuery({
    queryKey: ["meetings"],
    queryFn: () => base44.entities.Meeting.filter({ status: "in_progress" }, "-created_date", 20),
  });

  const startCall = useMutation({
    mutationFn: (data) => base44.entities.Meeting.create(data),
    onSuccess: (meeting) => {
      queryClient.invalidateQueries({ queryKey: ["meetings"] });
      setCallOpen(false); setCallTitle("");
      window.open(`https://meet.jit.si/${meeting.jitsi_room}`, "_blank");
      toast.success("Chamada iniciada!");
    },
  });

  const handleStartCall = () => {
    const roomName = `mects_call_${Date.now()}`;
    startCall.mutate({
      title: callTitle || `Chamada ${callType === "audio" ? "de Áudio" : "de Vídeo"}`,
      host_id: user.id, host_name: user.full_name, type: callType,
      status: "in_progress", start_time: new Date().toISOString(),
      jitsi_room: roomName, room: roomName,
    });
  };

  const joinCall = (meeting) => {
    window.open(`https://meet.jit.si/${meeting.jitsi_room}`, "_blank");
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <p className="text-sm text-slate-600">Iniciar chamadas de áudio e vídeo</p>
        <Button onClick={() => setCallOpen(true)} className="bg-blue-600 hover:bg-blue-700"><Plus className="w-4 h-4 mr-1" />Nova Chamada</Button>
      </div>
      {isLoading ? (
        <div className="flex justify-center py-10"><Loader2 className="w-6 h-6 animate-spin text-blue-400" /></div>
      ) : meetings.length === 0 ? (
        <div className="text-center py-10 text-slate-400"><Phone className="w-12 h-12 mx-auto mb-2 opacity-50" /><p>Sem chamadas activas. Inicie uma nova chamada!</p></div>
      ) : (
        <div className="space-y-2">
          <p className="text-sm font-semibold text-slate-700">Chamadas Activas</p>
          {meetings.map(m => (
            <div key={m.id} className="bg-white rounded-xl border border-slate-200 p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                {m.type === "audio" ? <Phone className="w-5 h-5 text-blue-600" /> : <Video className="w-5 h-5 text-purple-600" />}
                <div>
                  <p className="font-medium text-slate-800">{m.title}</p>
                  <p className="text-xs text-slate-500">Iniciada por {m.host_name} · {new Date(m.start_time).toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit" })}</p>
                </div>
              </div>
              <Button onClick={() => joinCall(m)} className="bg-green-600 hover:bg-green-700"><ExternalLink className="w-4 h-4 mr-1" />Entrar</Button>
            </div>
          ))}
        </div>
      )}
      <Dialog open={callOpen} onOpenChange={setCallOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Nova Chamada</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><Label>Título (opcional)</Label><Input value={callTitle} onChange={e => setCallTitle(e.target.value)} placeholder="Ex: Reunião de equipa" /></div>
            <div><Label>Tipo de Chamada</Label>
              <div className="grid grid-cols-2 gap-2">
                <button onClick={() => setCallType("audio")} className={`flex flex-col items-center gap-1 p-3 rounded-xl border-2 ${callType === "audio" ? "border-blue-500 bg-blue-50 text-blue-700" : "border-slate-200 text-slate-500"}`}>
                  <Phone className="w-5 h-5" />Áudio
                </button>
                <button onClick={() => setCallType("video")} className={`flex flex-col items-center gap-1 p-3 rounded-xl border-2 ${callType === "video" ? "border-blue-500 bg-blue-50 text-blue-700" : "border-slate-200 text-slate-500"}`}>
                  <Video className="w-5 h-5" />Vídeo
                </button>
              </div>
            </div>
            <div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setCallOpen(false)}>Cancelar</Button><Button onClick={handleStartCall} disabled={startCall.isPending} className="bg-green-600 hover:bg-green-700">{startCall.isPending ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Phone className="w-4 h-4 mr-1" />}Iniciar</Button></div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}