import { useState, useMemo, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import {
  X, Plus, Play, Pause, CheckCircle2, ArrowLeftRight, Clock, User,
  History, Wrench, Package, ClipboardCheck, AlertCircle, Loader2, Flag
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import TransferMaintenanceDialog from "@/components/cabins/TransferMaintenanceDialog";
import MaintenanceHistoryPanel from "@/components/cabins/MaintenanceHistoryPanel";
import TaskAcceptanceBanner from "@/components/cabins/TaskAcceptanceBanner";
import FinalizeMaintenanceDialog from "@/components/cabins/FinalizeMaintenanceDialog";

const OM_STATUS = {
  aberta: "Aberta", atribuida: "Atribuída", em_diagnostico: "Em Diagnóstico",
  em_reparacao: "Em Reparação", aguardando_peca: "Aguardando Peça", pausada: "Pausada",
  em_validacao: "Em Validação", concluida: "Concluída", cancelada: "Cancelada",
};

const TASK_STATUS = {
  pendente: { label: "Pendente", color: "bg-slate-100 text-slate-600" },
  em_andamento: { label: "Em Andamento", color: "bg-blue-100 text-blue-700" },
  pausada: { label: "Pausada", color: "bg-yellow-100 text-yellow-700" },
  concluida: { label: "Concluída", color: "bg-emerald-100 text-emerald-700" },
  cancelada: { label: "Cancelada", color: "bg-red-100 text-red-700" },
};

export default function WorkOrderDetail({ om, onClose, cabins, components, tasks, parts, technicians, currentUser }) {
  const [taskDialog, setTaskDialog] = useState(false);
  const [transferTask, setTransferTask] = useState(null);
  const [transferOM, setTransferOM] = useState(false);
  const [finalizeOM, setFinalizeOM] = useState(false);
  const [timeline, setTimeline] = useState([]);
  const queryClient = useQueryClient();

  const omTasks = useMemo(() => tasks.filter(t => t.work_order_id === om.id).sort((a, b) => (a.sequence || 0) - (b.sequence || 0)), [tasks, om.id]);

  // Transfer history for this OM
  const { data: transfers = [] } = useQuery({
    queryKey: ["cabinTransfers", om.id],
    queryFn: () => base44.entities.CabinMaintenanceTransfer.filter({ work_order_id: om.id }),
  });

  // Pending transfer for acceptance (matched by current technician)
  const pendingTransfer = useMemo(() => {
    return transfers.find(t => t.status === "pendente" && t.to_technician_id === om.pending_technician_id);
  }, [transfers, om.pending_technician_id]);

  // Check if current user can finalize (is the current responsible or admin/gestor)
  const isCurrentTech = currentUser && om.responsible_id && technicians.find(t => t.id === om.responsible_id)?.corporate_email === currentUser.email;
  const canFinalize = isCurrentTech || currentUser?.role === "admin" || currentUser?.role === "gestor";
  const canTransferOM = om.status !== "concluida" && om.status !== "cancelada" && om.transfer_status !== "pendente";

  // Build timeline from tasks + transfer history
  useEffect(() => {
    const events = [];
    events.push({ type: "opened", label: `OM ${om.order_number} aberta`, user: om.responsible_name || "—", date: om.opened_at, icon: ClipboardCheck });
    omTasks.forEach(t => {
      if (t.started_at) events.push({ type: "started", label: `Tarefa "${t.title}" iniciada`, user: t.responsible_name, date: t.started_at, icon: Play });
      if (t.transferred_from_name) events.push({ type: "transfer", label: `Tarefa "${t.title}" transferida de ${t.transferred_from_name} para ${t.responsible_name}`, user: t.transferred_from_name, date: t.transfer_date, icon: ArrowLeftRight, details: t.transfer_notes });
      if (t.completed_at) events.push({ type: "completed", label: `Tarefa "${t.title}" concluída`, user: t.responsible_name, date: t.completed_at, icon: CheckCircle2 });
    });
    if (om.completed_at) events.push({ type: "om_completed", label: "OM concluída", user: om.validated_by || "—", date: om.completed_at, icon: CheckCircle2 });
    events.sort((a, b) => new Date(a.date || 0) - new Date(b.date || 0));
    setTimeline(events);
  }, [om, omTasks]);

  const updateOM = useMutation({
    mutationFn: ({ id, data }) => base44.entities.CabinWorkOrder.update(id, data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["cabinWorkOrders"] }); toast.success("OM actualizada!"); },
  });

  const createTask = useMutation({
    mutationFn: (data) => base44.entities.CabinTask.create({ ...data, work_order_id: om.id, work_order_number: om.order_number, cabin_id: om.cabin_id, cabin_name: om.cabin_name }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["cabinTasks"] }); setTaskDialog(false); toast.success("Fase adicionada!"); },
  });

  const updateTask = useMutation({
    mutationFn: ({ id, data }) => base44.entities.CabinTask.update(id, data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["cabinTasks"] }); },
  });

  const handleStatusChange = (newStatus) => {
    const updates = { status: newStatus, last_activity_date: new Date().toISOString() };
    if (newStatus === "concluida") updates.completed_at = new Date().toISOString();
    updateOM.mutate({ id: om.id, data: updates });
  };

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ["cabinWorkOrders"] });
    queryClient.invalidateQueries({ queryKey: ["cabinTasks"] });
    queryClient.invalidateQueries({ queryKey: ["cabinTransfers"] });
  };

  const handleTaskStatus = (task, newStatus) => {
    const updates = { status: newStatus };
    if (newStatus === "em_andamento" && !task.started_at) updates.started_at = new Date().toISOString();
    if (newStatus === "concluida") { updates.completed_at = new Date().toISOString(); updates.progress = 100; }
    updateTask.mutate({ id: task.id, data: updates });
    if (newStatus === "em_andamento" && om.status === "aberta") handleStatusChange("em_reparacao");
  };

  const handleTransfer = (task, transferData) => {
    updateTask.mutate({
      id: task.id,
      data: {
        responsible_id: transferData.new_technician_id,
        responsible_name: transferData.new_technician_name,
        transferred_from_id: task.responsible_id,
        transferred_from_name: task.responsible_name,
        transfer_reason: transferData.reason,
        transfer_notes: transferData.notes,
        transfer_date: new Date().toISOString(),
        transfer_count: (task.transfer_count || 0) + 1,
        status: "pendente",
      },
    });
    setTransferTask(null);
    toast.success("Tarefa transferida!");
  };

  const partsUsed = om.parts_used ? (typeof om.parts_used === "string" ? JSON.parse(om.parts_used) : om.parts_used) : [];

  return (
    <div className="fixed inset-0 z-50 flex justify-end" onClick={onClose}>
      <div className="absolute inset-0 bg-black/50" />
      <div className="relative w-full max-w-2xl bg-white shadow-2xl overflow-y-auto" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="sticky top-0 z-10 bg-white border-b border-slate-100 p-4 flex items-center justify-between">
          <div>
            <h3 className="font-bold text-slate-800">{om.order_number}</h3>
            <p className="text-xs text-slate-400">{om.cabin_name} {om.component_name && `· ${om.component_name}`}</p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
        </div>

        <div className="p-4 space-y-4">
          {/* Acceptance banner for pending transfer */}
          {pendingTransfer && (
            <TaskAcceptanceBanner
              om={om}
              transfer={pendingTransfer}
              currentUser={currentUser}
              onClose={() => invalidateAll()}
              onDone={() => invalidateAll()}
            />
          )}

          {/* Status & Priority */}
          <div className="flex items-center gap-2 flex-wrap">
            <Select value={om.status} onValueChange={handleStatusChange} disabled={om.transfer_status === "pendente" && !isCurrentTech}>
              <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(OM_STATUS).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
              </SelectContent>
            </Select>
            <span className={cn("text-xs font-bold px-2 py-1 rounded-full",
              om.priority === "critica" ? "bg-red-100 text-red-700" : om.priority === "alta" ? "bg-orange-100 text-orange-700" : "bg-blue-100 text-blue-700")}>
              {om.priority}
            </span>
            {om.deadline && <span className="text-xs text-slate-500 flex items-center gap-1"><Clock className="w-3 h-3" />Prazo: {new Date(om.deadline).toLocaleDateString("pt")}</span>}
            {om.transfer_count > 0 && (
              <span className="text-xs font-bold px-2 py-1 rounded-full bg-indigo-100 text-indigo-700 flex items-center gap-1">
                <ArrowLeftRight className="w-3 h-3" />{om.transfer_count}x transferida
              </span>
            )}
          </div>

          {/* OM-level actions */}
          {om.status !== "concluida" && om.status !== "cancelada" && (
            <div className="flex gap-2">
              {canTransferOM && (
                <Button onClick={() => setTransferOM(true)} size="sm" variant="outline" className="text-indigo-600 border-indigo-200 hover:bg-indigo-50">
                  <ArrowLeftRight className="w-3.5 h-3.5 mr-1" />Transferir Manutenção
                </Button>
              )}
              {canFinalize && (
                <Button onClick={() => setFinalizeOM(true)} size="sm" className="bg-emerald-600 hover:bg-emerald-700">
                  <Flag className="w-3.5 h-3.5 mr-1" />Finalizar
                </Button>
              )}
            </div>
          )}

          {/* Problem */}
          {om.problem_description && (
            <div className="rounded-lg bg-red-50 border border-red-100 p-3">
              <p className="text-xs font-bold text-red-700 mb-1 flex items-center gap-1"><AlertCircle className="w-3 h-3" />Problema Identificado</p>
              <p className="text-sm text-slate-700">{om.problem_description}</p>
            </div>
          )}

          {om.description && (
            <div className="rounded-lg bg-slate-50 p-3">
              <p className="text-xs font-bold text-slate-500 mb-1">Descrição da Intervenção</p>
              <p className="text-sm text-slate-700">{om.description}</p>
            </div>
          )}

          {/* Tasks / Phases */}
          <div className="border-t border-slate-100 pt-3">
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-sm font-bold text-slate-700 flex items-center gap-1.5"><Wrench className="w-4 h-4" />Fases / Tarefas ({omTasks.length})</h4>
              <Button onClick={() => setTaskDialog(true)} size="sm" variant="outline"><Plus className="w-3 h-3 mr-1" />Nova Fase</Button>
            </div>

            {omTasks.length === 0 ? (
              <p className="text-slate-400 text-sm text-center py-4">Nenhuma fase criada. Adicione fases para dividir a intervenção.</p>
            ) : (
              <div className="space-y-2">
                {omTasks.map((task, idx) => {
                  const cfg = TASK_STATUS[task.status] || TASK_STATUS.pendente;
                  return (
                    <div key={task.id} className={cn("rounded-xl border p-3", task.status === "concluida" ? "border-emerald-100 bg-emerald-50/30" : "border-slate-100")}>
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex items-start gap-2">
                          <span className="w-6 h-6 rounded-full bg-slate-200 text-slate-600 text-xs font-bold flex items-center justify-center flex-shrink-0">{idx + 1}</span>
                          <div>
                            <p className="text-sm font-bold text-slate-800">{task.title}</p>
                            {task.description && <p className="text-xs text-slate-500 mt-0.5">{task.description}</p>}
                          </div>
                        </div>
                        <span className={cn("text-[10px] font-bold px-2 py-0.5 rounded-full", cfg.color)}>{cfg.label}</span>
                      </div>

                      {/* Progress */}
                      {task.status === "em_andamento" && (
                        <div className="mb-2">
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                              <div className="h-full bg-blue-500 rounded-full transition-all" style={{ width: `${task.progress || 0}%` }} />
                            </div>
                            <span className="text-xs text-slate-500 w-8 text-right">{task.progress || 0}%</span>
                          </div>
                          <input type="range" min="0" max="100" value={task.progress || 0}
                            onChange={e => updateTask.mutate({ id: task.id, data: { progress: +e.target.value } })}
                            className="w-full mt-1 h-1" />
                        </div>
                      )}

                      {/* Transfer badge */}
                      {task.transfer_count > 0 && (
                        <div className="mb-2 flex items-center gap-1.5 text-xs text-indigo-600 bg-indigo-50 rounded-lg px-2 py-1">
                          <ArrowLeftRight className="w-3 h-3" />
                          Transferida {task.transfer_count}x · De {task.transferred_from_name} para {task.responsible_name}
                        </div>
                      )}

                      {/* Responsible */}
                      <div className="flex items-center gap-2 text-xs text-slate-500 mb-2">
                        <User className="w-3 h-3" />
                        {task.responsible_name || "Sem responsável"}
                        {task.started_at && <span>· Iniciada: {new Date(task.started_at).toLocaleString("pt")}</span>}
                        {task.completed_at && <span>· Concluída: {new Date(task.completed_at).toLocaleString("pt")}</span>}
                      </div>

                      {task.transfer_notes && (
                        <div className="text-xs text-slate-500 bg-slate-50 rounded-lg p-2 mb-2">
                          <p className="font-bold mb-0.5">Notas da transferência:</p>
                          <p>{task.transfer_notes}</p>
                        </div>
                      )}

                      {/* Actions */}
                      <div className="flex gap-1 pt-2 border-t border-slate-50">
                        {task.status === "pendente" && (
                          <Button onClick={() => handleTaskStatus(task, "em_andamento")} size="sm" variant="outline" className="h-7 text-xs"><Play className="w-3 h-3 mr-1" />Iniciar</Button>
                        )}
                        {task.status === "em_andamento" && (
                          <>
                            <Button onClick={() => handleTaskStatus(task, "pausada")} size="sm" variant="outline" className="h-7 text-xs"><Pause className="w-3 h-3 mr-1" />Pausar</Button>
                            <Button onClick={() => handleTaskStatus(task, "concluida")} size="sm" variant="outline" className="h-7 text-xs text-emerald-600"><CheckCircle2 className="w-3 h-3 mr-1" />Concluir</Button>
                          </>
                        )}
                        {task.status === "pausada" && (
                          <Button onClick={() => handleTaskStatus(task, "em_andamento")} size="sm" variant="outline" className="h-7 text-xs"><Play className="w-3 h-3 mr-1" />Retomar</Button>
                        )}
                        {task.status !== "concluida" && task.status !== "cancelada" && (
                          <Button onClick={() => setTransferTask(task)} size="sm" variant="outline" className="h-7 text-xs text-indigo-600 ml-auto"><ArrowLeftRight className="w-3 h-3 mr-1" />Transferir</Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Parts used */}
          {partsUsed.length > 0 && (
            <div className="border-t border-slate-100 pt-3">
              <h4 className="text-sm font-bold text-slate-700 mb-2 flex items-center gap-1.5"><Package className="w-4 h-4" />Peças Utilizadas</h4>
              <div className="space-y-1">
                {partsUsed.map((p, i) => (
                  <div key={i} className="flex items-center justify-between text-xs bg-slate-50 rounded-lg p-2">
                    <span className="text-slate-700">{p.name || p.code}</span>
                    <span className="text-slate-500">{p.quantity} un × {p.unit_cost || 0} MZN</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Timeline */}
          <div className="border-t border-slate-100 pt-3">
            <h4 className="text-sm font-bold text-slate-700 mb-2 flex items-center gap-1.5"><History className="w-4 h-4" />Linha do Tempo</h4>
            <div className="space-y-2">
              {timeline.map((ev, i) => {
                const Icon = ev.icon || Clock;
                return (
                  <div key={i} className="flex items-start gap-2.5">
                    <div className="w-7 h-7 rounded-full bg-slate-100 flex items-center justify-center flex-shrink-0">
                      <Icon className="w-3.5 h-3.5 text-slate-500" />
                    </div>
                    <div className="flex-1 min-w-0 pb-2">
                      <p className="text-sm text-slate-700">{ev.label}</p>
                      <p className="text-xs text-slate-400">{ev.user} · {ev.date ? new Date(ev.date).toLocaleString("pt") : "—"}</p>
                      {ev.details && <p className="text-xs text-slate-500 mt-0.5 bg-slate-50 rounded p-1.5">{ev.details}</p>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* History of responsibles */}
          <MaintenanceHistoryPanel om={om} />
        </div>

        {/* Task Dialog */}
        <TaskDialog open={taskDialog} onClose={() => setTaskDialog(false)} technicians={technicians}
          onSubmit={createTask.mutate} isLoading={createTask.isPending} />

        {/* Task-level Transfer Dialog */}
        {transferTask && (
          <TransferDialog task={transferTask} technicians={technicians} onClose={() => setTransferTask(null)}
            onSubmit={(data) => handleTransfer(transferTask, data)} />
        )}

        {/* OM-level Transfer Dialog */}
        {transferOM && (
          <TransferMaintenanceDialog
            om={om}
            technicians={technicians}
            currentUser={currentUser}
            onClose={() => setTransferOM(false)}
            onDone={() => invalidateAll()}
          />
        )}

        {/* Finalize Dialog */}
        {finalizeOM && (
          <FinalizeMaintenanceDialog
            om={om}
            currentUser={currentUser}
            onClose={() => setFinalizeOM(false)}
            onDone={() => invalidateAll()}
          />
        )}
      </div>
    </div>
  );
}

function TaskDialog({ open, onClose, technicians, onSubmit, isLoading }) {
  const [form, setForm] = useState({});
  useEffect(() => { setForm({ status: "pendente", progress: 0 }); }, [open]);

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Nova Fase / Tarefa</DialogTitle></DialogHeader>
        <div className="grid grid-cols-2 gap-3 py-2">
          <div className="col-span-2"><Label>Título *</Label><Input value={form.title || ""} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="Ex: Diagnóstico eléctrico" /></div>
          <div className="col-span-2"><Label>Descrição</Label><Textarea value={form.description || ""} onChange={e => setForm({ ...form, description: e.target.value })} rows={2} /></div>
          <div>
            <Label>Técnico Responsável</Label>
            <Select value={form.responsible_id || ""} onValueChange={v => setForm({ ...form, responsible_id: v, responsible_name: technicians.find(t => t.id === v)?.name })}>
              <SelectTrigger><SelectValue placeholder="Atribuir" /></SelectTrigger>
              <SelectContent>{technicians.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div><Label>Prazo</Label><Input type="date" value={form.deadline || ""} onChange={e => setForm({ ...form, deadline: e.target.value })} /></div>
          <div><Label>Sequência</Label><Input type="number" value={form.sequence || 1} onChange={e => setForm({ ...form, sequence: +e.target.value })} /></div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button onClick={() => onSubmit(form)} disabled={!form.title || isLoading}>
            {isLoading && <Loader2 className="w-4 h-4 mr-1 animate-spin" />}Adicionar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function TransferDialog({ task, technicians, onClose, onSubmit }) {
  const [form, setForm] = useState({});

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><ArrowLeftRight className="w-4 h-4 text-indigo-600" />Transferir Tarefa</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 py-2">
          <div className="bg-slate-50 rounded-lg p-3">
            <p className="text-sm font-bold text-slate-800">{task.title}</p>
            <p className="text-xs text-slate-500">Responsável actual: {task.responsible_name || "—"}</p>
            <p className="text-xs text-slate-500">Progresso: {task.progress || 0}%</p>
          </div>
          <div>
            <Label>Novo Responsável *</Label>
            <Select value={form.new_technician_id || ""} onValueChange={v => setForm({ ...form, new_technician_id: v, new_technician_name: technicians.find(t => t.id === v)?.name })}>
              <SelectTrigger><SelectValue placeholder="Seleccionar técnico" /></SelectTrigger>
              <SelectContent>{technicians.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div><Label>Motivo da Transferência</Label><Input value={form.reason || ""} onChange={e => setForm({ ...form, reason: e.target.value })} placeholder="Ex: Fim de turno" /></div>
          <div><Label>O que já foi realizado</Label><Textarea value={form.done || ""} onChange={e => setForm({ ...form, done: e.target.value })} rows={2} placeholder="Descreva o que já foi feito..." /></div>
          <div><Label>O que falta realizar</Label><Textarea value={form.remaining || ""} onChange={e => setForm({ ...form, remaining: e.target.value })} rows={2} placeholder="Descreva o que falta..." /></div>
          <div><Label>Observações</Label><Textarea value={form.notes || ""} onChange={e => setForm({ ...form, notes: e.target.value })} rows={2} /></div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button onClick={() => onSubmit(form)} disabled={!form.new_technician_id} className="bg-indigo-600 hover:bg-indigo-700">
            <ArrowLeftRight className="w-4 h-4 mr-1" />Transferir
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}