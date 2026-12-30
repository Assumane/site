import { useState, useEffect, useCallback } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Phone, Video, History, Users, Check, Loader2, Clock, Play } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { base44 } from "@/api/base44Client";
import { toast } from "sonner";

const STATUS_CONFIG = {
  in_progress: { label: "Em Curso", color: "text-emerald-400", dot: "bg-emerald-500" },
  completed: { label: "Concluída", color: "text-slate-400", dot: "bg-slate-500" },
  cancelled: { label: "Cancelada", color: "text-red-400", dot: "bg-red-500" },
  scheduled: { label: "Agendada", color: "text-blue-400", dot: "bg-blue-500" },
};

export default function MeetingDialog({ open, onClose, user, room, onMeetingCreated }) {
  const [tab, setTab] = useState("new");
  const [title, setTitle] = useState("");
  const [type, setType] = useState("video");
  const [selectedUsers, setSelectedUsers] = useState([]);
  const [mentionable, setMentionable] = useState([]);
  const [meetings, setMeetings] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (!open) return;
    base44.entities.User.list("-created_date", 100)
      .then(users => {
        const seen = new Set();
        return users.filter(u => {
          const name = u.full_name || u.email;
          if (!name || u.id === user?.id || seen.has(name.toLowerCase())) return false;
          seen.add(name.toLowerCase());
          return true;
        }).map(u => ({
          id: u.id,
          name: u.full_name || u.email,
          email: u.email,
          role: u.role || "",
        }));
      })
      .then(setMentionable)
      .catch(() => setMentionable([]));

    setLoadingHistory(true);
    base44.entities.Meeting.list("-created_date", 50)
      .then(setMeetings)
      .catch(() => setMeetings([]))
      .finally(() => setLoadingHistory(false));
  }, [open, user]);

  // Real-time subscription for meeting updates
  useEffect(() => {
    if (!open) return;
    const unsub = base44.entities.Meeting.subscribe((event) => {
      if (event.type === "create") {
        setMeetings(prev => [event.data, ...prev]);
      } else if (event.type === "update") {
        setMeetings(prev => prev.map(m => m.id === event.data.id ? event.data : m));
      }
    });
    return unsub;
  }, [open]);

  const toggleUser = useCallback((userId) => {
    setSelectedUsers(prev => prev.includes(userId) ? prev.filter(id => id !== userId) : [...prev, userId]);
  }, []);

  const handleCreate = async () => {
    if (!title.trim() || !user) return;
    setCreating(true);
    try {
      const jitsiRoom = `mects-sgm-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
      const now = new Date().toISOString();
      const participants = selectedUsers.map(uid => {
        const u = mentionable.find(m => m.id === uid);
        return { id: uid, name: u?.name || "", email: u?.email || "" };
      });
      participants.unshift({ id: user.id, name: user.full_name, email: user.email });

      const meeting = await base44.entities.Meeting.create({
        title: title.trim(),
        host_id: user.id,
        host_name: user.full_name || user.email,
        type,
        status: "in_progress",
        start_time: now,
        room: room || "geral",
        jitsi_room: jitsiRoom,
        participants: JSON.stringify(participants),
      });

      await base44.entities.ChatMessage.create({
        content: `Iniciou uma reunião de ${type === "video" ? "vídeo" : "áudio"}: ${title.trim()}`,
        message_type: "meeting_invite",
        sender_name: user.full_name || user.email,
        sender_id: user.id,
        sender_role: user.role || "user",
        room: room || "geral",
        meeting_id: meeting.id,
        meeting_title: title.trim(),
        meeting_type: type,
        meeting_jitsi_room: jitsiRoom,
      });

      toast.success("Reunião iniciada!");
      onMeetingCreated(meeting);
      setTitle("");
      setSelectedUsers([]);
      setTab("new");
    } catch (e) {
      toast.error("Erro ao criar reunião: " + (e.message || ""));
    } finally {
      setCreating(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto bg-slate-900 border-slate-700">
        <DialogHeader>
          <DialogTitle className="text-white flex items-center gap-2">
            <Video className="w-5 h-5 text-blue-400" />
            Reuniões
          </DialogTitle>
        </DialogHeader>

        {/* Tabs */}
        <div className="flex gap-1 p-1 bg-slate-800 rounded-lg mb-4">
          <button onClick={() => setTab("new")} className={cn("flex-1 py-2 rounded-md text-sm font-medium transition-colors", tab === "new" ? "bg-blue-600 text-white" : "text-slate-400 hover:text-white")}>
            Nova Reunião
          </button>
          <button onClick={() => setTab("history")} className={cn("flex-1 py-2 rounded-md text-sm font-medium transition-colors flex items-center justify-center gap-1.5", tab === "history" ? "bg-blue-600 text-white" : "text-slate-400 hover:text-white")}>
            <History className="w-3.5 h-3.5" /> Histórico
          </button>
        </div>

        {tab === "new" ? (
          <div className="space-y-4">
            {/* Title */}
            <div className="space-y-1">
              <Label className="text-slate-300">Título da Reunião *</Label>
              <Input value={title} onChange={e => setTitle(e.target.value)} placeholder="Ex: Reunião de coordenação semanal" className="bg-slate-800 border-slate-700 text-white" />
            </div>

            {/* Type */}
            <div className="space-y-1.5">
              <Label className="text-slate-300">Tipo</Label>
              <div className="grid grid-cols-2 gap-3">
                <button onClick={() => setType("video")} className={cn("flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all", type === "video" ? "border-blue-500 bg-blue-500/10" : "border-slate-700 bg-slate-800 hover:border-slate-600")}>
                  <Video className={cn("w-6 h-6", type === "video" ? "text-blue-400" : "text-slate-400")} />
                  <span className={cn("text-sm font-medium", type === "video" ? "text-blue-400" : "text-slate-400")}>Vídeo</span>
                </button>
                <button onClick={() => setType("audio")} className={cn("flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all", type === "audio" ? "border-amber-500 bg-amber-500/10" : "border-slate-700 bg-slate-800 hover:border-slate-600")}>
                  <Phone className={cn("w-6 h-6", type === "audio" ? "text-amber-400" : "text-slate-400")} />
                  <span className={cn("text-sm font-medium", type === "audio" ? "text-amber-400" : "text-slate-400")}>Áudio</span>
                </button>
              </div>
            </div>

            {/* Participants */}
            <div className="space-y-1.5">
              <Label className="text-slate-300 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" /> Convidar Utilizadores ({selectedUsers.length} seleccionados)
              </Label>
              <div className="max-h-40 overflow-y-auto space-y-1 bg-slate-800 rounded-lg p-2">
                {mentionable.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-2">Nenhum utilizador disponível</p>
                ) : mentionable.map(u => (
                  <button key={u.id} onClick={() => toggleUser(u.id)} className={cn("w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-sm transition-colors", selectedUsers.includes(u.id) ? "bg-blue-600/30 text-white" : "text-slate-300 hover:bg-slate-700")}>
                    <div className={cn("w-4 h-4 rounded border flex items-center justify-center flex-shrink-0", selectedUsers.includes(u.id) ? "bg-blue-600 border-blue-600" : "border-slate-600")}>
                      {selectedUsers.includes(u.id) && <Check className="w-2.5 h-2.5 text-white" />}
                    </div>
                    <span className="flex-1 text-left truncate">{u.name}</span>
                    <span className="text-xs text-slate-500">{u.role}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Actions */}
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-700">
              <Button variant="outline" onClick={onClose} className="border-slate-700 text-slate-300 hover:bg-slate-800">Cancelar</Button>
              <Button onClick={handleCreate} disabled={!title.trim() || creating} className="bg-blue-600 hover:bg-blue-700">
                {creating ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : (type === "video" ? <Video className="w-4 h-4 mr-2" /> : <Phone className="w-4 h-4 mr-2" />)}
                Iniciar Reunião
              </Button>
            </div>
          </div>
        ) : (
          /* History tab */
          <div className="space-y-2">
            {loadingHistory ? (
              <div className="flex justify-center py-8"><Loader2 className="w-6 h-6 animate-spin text-blue-400" /></div>
            ) : meetings.length === 0 ? (
              <div className="text-center py-8">
                <History className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                <p className="text-sm text-slate-500">Nenhuma reunião registada</p>
              </div>
            ) : (
              meetings.map(m => {
                const cfg = STATUS_CONFIG[m.status] || {};
                let participants = [];
                try { participants = JSON.parse(m.participants || "[]"); } catch {}
                return (
                  <div key={m.id} className="bg-slate-800 rounded-lg p-3 border border-slate-700">
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2">
                        {m.type === "video" ? <Video className="w-4 h-4 text-blue-400" /> : <Phone className="w-4 h-4 text-amber-400" />}
                        <span className="text-sm font-medium text-white truncate">{m.title}</span>
                      </div>
                      <span className={cn("text-xs flex items-center gap-1 flex-shrink-0", cfg.color)}>
                        <span className={cn("w-1.5 h-1.5 rounded-full", cfg.dot)} /> {cfg.label}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs text-slate-400">
                      <div className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {m.start_time ? format(new Date(m.start_time), "dd/MM/yyyy HH:mm") : "—"}
                      </div>
                      <div>Duração: {m.duration_minutes ? `${m.duration_minutes} min` : "—"}</div>
                      <div className="col-span-2">Anfitrião: {m.host_name || "—"}</div>
                      <div className="col-span-2">Participantes: {participants.length}</div>
                    </div>
                    {m.recording_url && (
                      <a href={m.recording_url} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-xs text-blue-400 hover:underline">
                        <Play className="w-3 h-3" /> Ver Gravação
                      </a>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}