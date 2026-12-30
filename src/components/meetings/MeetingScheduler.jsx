import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { base44 } from "@/api/base44Client";
import { Video, Clock, Calendar, Loader2, Users } from "lucide-react";
import { cn } from "@/lib/utils";

const REPETITIONS = [
  { value: "none", label: "Não repetir" },
  { value: "daily", label: "Diária" },
  { value: "weekly", label: "Semanal" },
  { value: "monthly", label: "Mensal" },
];

export default function MeetingScheduler({ open, onClose, user }) {
  const [mode, setMode] = useState("schedule");
  const [form, setForm] = useState({ title: "", objective: "", agenda: "", type: "video", date: "", time: "", duration: 30, location: "", repetition: "none", notes: "" });
  const [participants, setParticipants] = useState([]);
  const [availableUsers, setAvailableUsers] = useState([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    base44.entities.Technician.list("-updated_date", 100).then(setAvailableUsers).catch(() => {});
    base44.entities.Supervisor.list("-updated_date", 100).then(s => setAvailableUsers(prev => [...prev, ...s])).catch(() => {});
  }, [open]);

  const toggleParticipant = (p) => {
    setParticipants(prev => {
      const exists = prev.find(x => x.id === p.id);
      if (exists) return prev.filter(x => x.id !== p.id);
      return [...prev, { id: p.id, name: p.name, email: p.corporate_email || "" }];
    });
  };

  const handleSave = async () => {
    if (!form.title.trim()) return;
    setSaving(true);
    try {
      const now = new Date();
      let startTime;
      if (mode === "now") startTime = now.toISOString();
      else startTime = new Date(`${form.date}T${form.time || "09:00"}`).toISOString();

      const jitsiRoom = `sgm-mects-${Date.now()}`;
      await base44.entities.Meeting.create({
        title: form.title,
        host_id: user?.id || "",
        host_name: user?.full_name || "",
        type: form.type,
        status: mode === "now" ? "in_progress" : "scheduled",
        start_time: startTime,
        duration_minutes: +form.duration,
        participants: JSON.stringify(participants),
        jitsi_room: jitsiRoom,
        objective: form.objective,
        agenda: form.agenda,
        location: form.location || "Online",
        repetition: form.repetition,
        notes: form.notes,
      });

      // Create notifications for participants
      for (const p of participants) {
        // We can only notify registered users; technicians may not have user accounts
        // Skip if no user_id mapping available
      }

      onClose();
      setForm({ title: "", objective: "", agenda: "", type: "video", date: "", time: "", duration: 30, location: "", repetition: "none", notes: "" });
      setParticipants([]);
    } catch {}
    setSaving(false);
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="bg-slate-900 border-slate-700 text-white max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle className="text-white flex items-center gap-2"><Video className="w-5 h-5 text-blue-400" /> Agendar Reunião</DialogTitle></DialogHeader>

        {/* Mode toggle */}
        <div className="flex gap-1 p-1 bg-slate-800 rounded-lg mb-3">
          <button onClick={() => setMode("now")} className={cn("flex-1 px-3 py-1.5 rounded-lg text-sm font-medium", mode === "now" ? "bg-emerald-600 text-white" : "text-slate-400")}>Iniciar Agora</button>
          <button onClick={() => setMode("schedule")} className={cn("flex-1 px-3 py-1.5 rounded-lg text-sm font-medium", mode === "schedule" ? "bg-blue-600 text-white" : "text-slate-400")}>Agendar</button>
        </div>

        <div className="space-y-3">
          <div><Label className="text-slate-300">Título *</Label><Input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} className="bg-slate-800 border-slate-600 text-white" placeholder="Título da reunião" /></div>
          <div><Label className="text-slate-300">Objectivo</Label><Input value={form.objective} onChange={e => setForm(f => ({ ...f, objective: e.target.value }))} className="bg-slate-800 border-slate-600 text-white" placeholder="Objectivo da reunião" /></div>
          <div><Label className="text-slate-300">Pauta</Label><Textarea value={form.agenda} onChange={e => setForm(f => ({ ...f, agenda: e.target.value }))} className="bg-slate-800 border-slate-600 text-white" rows={2} placeholder="Pontos a discutir" /></div>

          {mode === "schedule" && (
            <div className="grid grid-cols-2 gap-3">
              <div><Label className="text-slate-300">Data</Label><Input type="date" value={form.date} onChange={e => setForm(f => ({ ...f, date: e.target.value }))} className="bg-slate-800 border-slate-600 text-white" /></div>
              <div><Label className="text-slate-300">Hora</Label><Input type="time" value={form.time} onChange={e => setForm(f => ({ ...f, time: e.target.value }))} className="bg-slate-800 border-slate-600 text-white" /></div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div><Label className="text-slate-300">Duração (min)</Label><Input type="number" value={form.duration} onChange={e => setForm(f => ({ ...f, duration: e.target.value }))} className="bg-slate-800 border-slate-600 text-white" /></div>
            <div><Label className="text-slate-300">Tipo</Label><Select value={form.type} onValueChange={v => setForm(f => ({ ...f, type: v }))}><SelectTrigger className="bg-slate-800 border-slate-600 text-white"><SelectValue /></SelectTrigger><SelectContent className="bg-slate-800 border-slate-600"><SelectItem value="video" className="text-white">Vídeo</SelectItem><SelectItem value="audio" className="text-white">Áudio</SelectItem></SelectContent></Select></div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div><Label className="text-slate-300">Local</Label><Input value={form.location} onChange={e => setForm(f => ({ ...f, location: e.target.value }))} className="bg-slate-800 border-slate-600 text-white" placeholder="Sala ou Online" /></div>
            <div><Label className="text-slate-300">Repetição</Label><Select value={form.repetition} onValueChange={v => setForm(f => ({ ...f, repetition: v }))}><SelectTrigger className="bg-slate-800 border-slate-600 text-white"><SelectValue /></SelectTrigger><SelectContent className="bg-slate-800 border-slate-600">{REPETITIONS.map(r => <SelectItem key={r.value} value={r.value} className="text-white">{r.label}</SelectItem>)}</SelectContent></Select></div>
          </div>

          {/* Participants */}
          <div>
            <Label className="text-slate-300 flex items-center gap-1 mb-1.5"><Users className="w-3.5 h-3.5" /> Participantes</Label>
            <div className="max-h-32 overflow-y-auto space-y-1 bg-slate-800/50 rounded-lg border border-slate-700 p-2">
              {availableUsers.map(u => {
                const selected = participants.some(p => p.id === u.id);
                return (
                  <button key={u.id} onClick={() => toggleParticipant(u)} className={cn("w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-sm text-left", selected ? "bg-blue-600/30 text-white" : "text-slate-300 hover:bg-slate-700/50")}>
                    <div className={cn("w-4 h-4 rounded border flex items-center justify-center flex-shrink-0", selected ? "bg-blue-600 border-blue-500" : "border-slate-600")}>{selected && <span className="text-white text-xs">✓</span>}</div>
                    {u.name}
                  </button>
                );
              })}
              {availableUsers.length === 0 && <p className="text-xs text-slate-500 text-center py-2">A carregar...</p>}
            </div>
            {participants.length > 0 && <p className="text-xs text-slate-400 mt-1">{participants.length} participante(s) seleccionado(s)</p>}
          </div>

          <div><Label className="text-slate-300">Observações</Label><Textarea value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} className="bg-slate-800 border-slate-600 text-white" rows={2} /></div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} className="bg-slate-800 border-slate-600 text-white">Cancelar</Button>
          <Button onClick={handleSave} disabled={saving || !form.title.trim()} className={mode === "now" ? "bg-emerald-600 hover:bg-emerald-500" : "bg-blue-600 hover:bg-blue-500"}>
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : mode === "now" ? "Iniciar Reunião" : "Agendar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}