import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { base44 } from "@/api/base44Client";

const PRIORITIES = ["baixa", "media", "alta", "critica"];
const TYPES = ["correctiva", "preventiva", "instalacao", "configuracao", "inspecao", "outro"];
const CORRIDORS = ["Norte", "Centro", "Sul"];

export default function WorkOrderDialog({ open, onClose, editingOrder, user }) {
  const [form, setForm] = useState({ title: "", description: "", priority: "media", type: "correctiva", corridor: "", location: "", due_date: "", technician_id: "", equipment_id: "", notes: "" });
  const [technicians, setTechnicians] = useState([]);
  const [equipment, setEquipment] = useState([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (editingOrder) {
      setForm({
        title: editingOrder.title || "", description: editingOrder.description || "",
        priority: editingOrder.priority || "media", type: editingOrder.type || "correctiva",
        corridor: editingOrder.corridor || "", location: editingOrder.location || "",
        due_date: editingOrder.due_date || "", technician_id: editingOrder.technician_id || "",
        equipment_id: editingOrder.equipment_id || "", notes: editingOrder.notes || "",
      });
    } else {
      setForm({ title: "", description: "", priority: "media", type: "correctiva", corridor: user?.data?.corridor || "", location: "", due_date: "", technician_id: "", equipment_id: "", notes: "" });
    }
  }, [editingOrder, open, user]);

  useEffect(() => {
    if (!open) return;
    base44.entities.Technician.list("-updated_date", 100).then(setTechnicians).catch(() => {});
    base44.entities.Equipment.list("-updated_date", 100).then(setEquipment).catch(() => {});
  }, [open]);

  const handleSave = async () => {
    if (!form.title.trim()) return;
    setSaving(true);
    try {
      const tech = technicians.find(t => t.id === form.technician_id);
      const equip = equipment.find(e => e.id === form.equipment_id);
      const data = {
        ...form,
        technician_name: tech?.name || "",
        equipment_name: equip?.name || "",
        assigned_user_id: tech?.user_id || "",
        created_by_name: user?.full_name || "",
      };
      if (editingOrder) {
        await base44.entities.WorkOrder.update(editingOrder.id, data);
      } else {
        const orderNum = `OT-2026-${String(Date.now()).slice(-6)}`;
        await base44.entities.WorkOrder.create({ ...data, order_number: orderNum, status: "pendente" });
      }
      onClose();
    } catch {}
    setSaving(false);
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="bg-slate-900 border-slate-700 text-white max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle className="text-white">{editingOrder ? "Editar Ordem de Trabalho" : "Nova Ordem de Trabalho"}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div><Label className="text-slate-300">Título *</Label><Input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} className="bg-slate-800 border-slate-600 text-white" placeholder="Descrição breve da tarefa" /></div>
          <div><Label className="text-slate-300">Descrição</Label><Textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} className="bg-slate-800 border-slate-600 text-white" rows={2} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label className="text-slate-300">Prioridade</Label><Select value={form.priority} onValueChange={v => setForm(f => ({ ...f, priority: v }))}><SelectTrigger className="bg-slate-800 border-slate-600 text-white"><SelectValue /></SelectTrigger><SelectContent className="bg-slate-800 border-slate-600">{PRIORITIES.map(p => <SelectItem key={p} value={p} className="text-white capitalize">{p}</SelectItem>)}</SelectContent></Select></div>
            <div><Label className="text-slate-300">Tipo</Label><Select value={form.type} onValueChange={v => setForm(f => ({ ...f, type: v }))}><SelectTrigger className="bg-slate-800 border-slate-600 text-white"><SelectValue /></SelectTrigger><SelectContent className="bg-slate-800 border-slate-600">{TYPES.map(t => <SelectItem key={t} value={t} className="text-white capitalize">{t}</SelectItem>)}</SelectContent></Select></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label className="text-slate-300">Corredor</Label><Select value={form.corridor} onValueChange={v => setForm(f => ({ ...f, corridor: v }))}><SelectTrigger className="bg-slate-800 border-slate-600 text-white"><SelectValue placeholder="Seleccionar" /></SelectTrigger><SelectContent className="bg-slate-800 border-slate-600">{CORRIDORS.map(c => <SelectItem key={c} value={c} className="text-white">{c}</SelectItem>)}</SelectContent></Select></div>
            <div><Label className="text-slate-300">Prazo</Label><Input type="date" value={form.due_date} onChange={e => setForm(f => ({ ...f, due_date: e.target.value }))} className="bg-slate-800 border-slate-600 text-white" /></div>
          </div>
          <div><Label className="text-slate-300">Equipamento</Label><Select value={form.equipment_id} onValueChange={v => setForm(f => ({ ...f, equipment_id: v }))}><SelectTrigger className="bg-slate-800 border-slate-600 text-white"><SelectValue placeholder="Seleccionar equipamento" /></SelectTrigger><SelectContent className="bg-slate-800 border-slate-600">{equipment.map(e => <SelectItem key={e.id} value={e.id} className="text-white">{e.name} ({e.equipment_number})</SelectItem>)}</SelectContent></Select></div>
          <div><Label className="text-slate-300">Técnico</Label><Select value={form.technician_id} onValueChange={v => setForm(f => ({ ...f, technician_id: v }))}><SelectTrigger className="bg-slate-800 border-slate-600 text-white"><SelectValue placeholder="Atribuir técnico" /></SelectTrigger><SelectContent className="bg-slate-800 border-slate-600">{technicians.map(t => <SelectItem key={t.id} value={t.id} className="text-white">{t.name}</SelectItem>)}</SelectContent></Select></div>
          <div><Label className="text-slate-300">Localização</Label><Input value={form.location} onChange={e => setForm(f => ({ ...f, location: e.target.value }))} className="bg-slate-800 border-slate-600 text-white" placeholder="Local da intervenção" /></div>
          <div><Label className="text-slate-300">Observações</Label><Textarea value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} className="bg-slate-800 border-slate-600 text-white" rows={2} /></div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} className="bg-slate-800 border-slate-600 text-white">Cancelar</Button>
          <Button onClick={handleSave} disabled={saving || !form.title.trim()} className="bg-blue-600 hover:bg-blue-500">{saving ? "A guardar..." : "Guardar"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}