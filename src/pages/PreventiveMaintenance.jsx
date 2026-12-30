import { useState, useMemo, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Search, Loader2, CalendarClock, AlertTriangle, Clock, CheckCircle2 } from "lucide-react";
import { addDays, format } from "date-fns";
import { ptBR } from "date-fns/locale";
import MaintenanceForm from "@/components/preventive/MaintenanceForm";
import MaintenanceCard from "@/components/preventive/MaintenanceCard";
import CompleteMaintenanceDialog from "@/components/preventive/CompleteMaintenanceDialog";
import { logAction } from "@/lib/auditTracker";
import { useUserPermissions } from "@/lib/permissions";
import { toast } from "sonner";

export default function PreventiveMaintenance() {
  const { user } = useUserPermissions();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterPriority, setFilterPriority] = useState("all");
  const [completingPlan, setCompletingPlan] = useState(null);
  const [completing, setCompleting] = useState(false);

  const queryClient = useQueryClient();

  const { data: plans = [], isLoading: l1 } = useQuery({
    queryKey: ["preventiveMaintenance"],
    queryFn: () => base44.entities.PreventiveMaintenance.list("-next_due_date"),
  });
  const { data: equipment = [], isLoading: l2 } = useQuery({
    queryKey: ["equipment"],
    queryFn: () => base44.entities.Equipment.list(),
  });
  const { data: technicians = [], isLoading: l3 } = useQuery({
    queryKey: ["technicians"],
    queryFn: () => base44.entities.Technician.list(),
  });

  const eqMap = useMemo(() => Object.fromEntries(equipment.map(e => [e.id, e])), [equipment]);
  const techMap = useMemo(() => Object.fromEntries(technicians.map(t => [t.id, t])), [technicians]);

  // Email alert: send to technician 7 days before due date (once per plan per cycle)
  useEffect(() => {
    if (!plans.length || !technicians.length) return;
    const today = new Date();
    const alertKey = "pm_email_alerts_sent";
    const sent = JSON.parse(localStorage.getItem(alertKey) || "{}");
    const toSend = plans.filter(p => {
      if (!p.next_due_date || !p.assigned_technician_id) return false;
      if (p.status === "completed" || p.status === "paused") return false;
      const daysLeft = (new Date(p.next_due_date) - today) / 86400000;
      const cacheKey = `${p.id}_${p.next_due_date}`;
      return daysLeft >= 0 && daysLeft <= 7 && !sent[cacheKey];
    });
    if (!toSend.length) return;
    toSend.forEach(async (plan) => {
      const tech = techMap[plan.assigned_technician_id];
      const eq = eqMap[plan.equipment_id];
      if (!tech?.corporate_email) return;
      const daysLeft = Math.ceil((new Date(plan.next_due_date) - today) / 86400000);
      try {
        await base44.integrations.Core.SendEmail({
          to: tech.corporate_email,
          from_name: 'SIGMA-MECTS, SA',
          subject: `⚠️ Alerta: Manutenção Preventiva em ${daysLeft} dia(s) — ${plan.title}`,
          body: `Olá ${tech.name},\n\nEste é um alerta automático do SIGMA-MECTS.\n\nA seguinte manutenção preventiva está agendada para breve:\n\n📋 Plano: ${plan.title}\n🔧 Equipamento: ${eq?.name || "N/A"} (${eq?.equipment_number || ""})\n📅 Data de vencimento: ${plan.next_due_date}\n⏳ Dias restantes: ${daysLeft}\n🔺 Prioridade: ${plan.priority?.toUpperCase()}\n\nPor favor, assegure-se de que a manutenção é realizada dentro do prazo.\n\nSIGMA-MECTS, SA — Sistema Integrado de Gestão e Manutenção`,
        });
        const cacheKey = `${plan.id}_${plan.next_due_date}`;
        sent[cacheKey] = new Date().toISOString();
      } catch (e) {
        // Silently skip — email sending may be unavailable (e.g. credits exhausted)
      }
    });
    localStorage.setItem(alertKey, JSON.stringify(sent));
  }, [plans, technicians, techMap, eqMap]);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["preventiveMaintenance"] });

  const createMutation = useMutation({
    mutationFn: (data) => base44.entities.PreventiveMaintenance.create(data),
    onSuccess: () => { invalidate(); setFormOpen(false); toast.success("Plano criado com sucesso"); },
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.PreventiveMaintenance.update(id, data),
    onSuccess: () => { invalidate(); setFormOpen(false); setEditing(null); toast.success("Plano actualizado"); },
  });
  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.PreventiveMaintenance.delete(id),
    onSuccess: () => { invalidate(); toast.success("Plano eliminado"); },
  });

  const handleSubmit = (data) => {
    if (editing?.id) updateMutation.mutate({ id: editing.id, data });
    else createMutation.mutate(data);
  };

  const handleEdit = (plan) => { setEditing(plan); setFormOpen(true); };

  const handleOpenComplete = (plan) => {
    setCompletingPlan(plan);
  };

  const handleComplete = async (completionData) => {
    if (!completingPlan?.id) return;
    setCompleting(true);
    try {
      const cycleMap = { daily: 1, weekly: 7, monthly: 30, quarterly: 90, semiannual: 180, annual: 365 };
      const days = completingPlan.cycle_type === "custom"
        ? (completingPlan.cycle_days || 30)
        : (cycleMap[completingPlan.cycle_type] || 30);
      const now = new Date();
      const today = now.toISOString().split("T")[0];
      const nextDue = addDays(new Date(), days).toISOString().split("T")[0];

      const oldValues = {
        status: completingPlan.status,
        last_done_date: completingPlan.last_done_date,
        next_due_date: completingPlan.next_due_date,
      };

      const updateData = {
        ...completingPlan,
        status: "completed",
        last_done_date: today,
        next_due_date: nextDue,
        completed_at: now.toISOString(),
        completed_by: user?.id || "",
        completed_by_name: user?.full_name || "",
        checklist: completionData.checklist,
        completion_notes: completionData.completion_notes,
      };

      await base44.entities.PreventiveMaintenance.update(completingPlan.id, updateData);

      // Registar no histórico/auditoria
      try {
        await logAction(
          "update",
          "PreventiveMaintenance",
          completingPlan.id,
          completingPlan.title,
          oldValues,
          { status: "completed", completed_at: now.toISOString(), completed_by_name: user?.full_name || "" },
          0
        );
      } catch (e) {
        console.error("[PM] Erro ao registar auditoria:", e);
      }

      // Actualizar dashboards e indicadores (invalida todas as queries relacionadas)
      await queryClient.invalidateQueries({ queryKey: ["preventiveMaintenance"] });
      await queryClient.invalidateQueries({ queryKey: ["equipment"] });

      toast.success("Manutenção preventiva concluída com sucesso.");
      setCompletingPlan(null);
    } catch (e) {
      console.error("[PM] Erro ao concluir manutenção:", e);
      toast.error("Não foi possível concluir a manutenção. Verifique os campos obrigatórios ou tente novamente.");
    } finally {
      setCompleting(false);
    }
  };

  const filtered = useMemo(() => {
    return plans.filter(p => {
      const eq = eqMap[p.equipment_id];
      const matchSearch = p.title?.toLowerCase().includes(search.toLowerCase()) ||
        eq?.name?.toLowerCase().includes(search.toLowerCase()) ||
        eq?.code?.toLowerCase().includes(search.toLowerCase());
      const matchStatus = filterStatus === "all" || p.status === filterStatus;
      const matchPriority = filterPriority === "all" || p.priority === filterPriority;
      return matchSearch && matchStatus && matchPriority;
    });
  }, [plans, search, filterStatus, filterPriority, eqMap]);

  // Summary stats
  const overdue = plans.filter(p => p.next_due_date && new Date(p.next_due_date) < new Date() && p.status !== "completed").length;
  const dueThisWeek = plans.filter(p => {
    if (!p.next_due_date) return false;
    const d = (new Date(p.next_due_date) - new Date()) / 86400000;
    return d >= 0 && d <= 7;
  }).length;

  const isLoading = l1 || l2 || l3;

  return (
    <div className="min-h-screen">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white flex items-center gap-2">
              <CalendarClock className="w-7 h-7 text-cyan-300" />
              Manutenção Preventiva
            </h1>
            <p className="text-slate-300 mt-1 text-sm">Ciclos de inspecção e revisões programadas</p>
          </div>
          <Button onClick={() => { setEditing(null); setFormOpen(true); }} className="bg-blue-600 hover:bg-blue-700">
            <Plus className="w-4 h-4 mr-2" /> Novo Plano
          </Button>
        </div>

        {/* Summary Pills */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: "Total de Planos",    value: plans.length,   icon: CalendarClock, color: "text-cyan-300",   bg: "bg-cyan-500/15" },
            { label: "Atrasados",          value: overdue,        icon: AlertTriangle, color: "text-red-300",    bg: overdue > 0 ? "bg-red-500/20" : "bg-white/8" },
            { label: "Esta Semana",        value: dueThisWeek,    icon: Clock,         color: "text-orange-300", bg: dueThisWeek > 0 ? "bg-orange-500/15" : "bg-white/8" },
            { label: "Activos",            value: plans.filter(p => p.status === "active").length, icon: CheckCircle2, color: "text-emerald-300", bg: "bg-emerald-500/15" },
          ].map(s => (
            <div key={s.label} className={`rounded-2xl ${s.bg} border border-white/10 p-4 flex items-center gap-3`}>
              <s.icon className={`w-6 h-6 ${s.color} flex-shrink-0`} />
              <div>
                <p className="text-white font-bold text-xl leading-none">{s.value}</p>
                <p className="text-slate-400 text-xs mt-0.5">{s.label}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Filters */}
        <div className="bg-white/8 backdrop-blur-md border border-white/10 rounded-2xl p-4 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <Input
              placeholder="Buscar por título ou equipamento..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="pl-10 bg-white/5 border-white/15 text-white placeholder:text-slate-500"
            />
          </div>
          <Select value={filterStatus} onValueChange={setFilterStatus}>
            <SelectTrigger className="w-40 bg-white/5 border-white/15 text-white">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos Status</SelectItem>
              <SelectItem value="active">Activo</SelectItem>
              <SelectItem value="overdue">Atrasado</SelectItem>
              <SelectItem value="completed">Concluído</SelectItem>
              <SelectItem value="paused">Pausado</SelectItem>
            </SelectContent>
          </Select>
          <Select value={filterPriority} onValueChange={setFilterPriority}>
            <SelectTrigger className="w-40 bg-white/5 border-white/15 text-white">
              <SelectValue placeholder="Prioridade" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas</SelectItem>
              <SelectItem value="critical">Crítica</SelectItem>
              <SelectItem value="high">Alta</SelectItem>
              <SelectItem value="medium">Média</SelectItem>
              <SelectItem value="low">Baixa</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Plans List */}
        {isLoading ? (
          <div className="flex justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-blue-400" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-20">
            <CalendarClock className="w-14 h-14 text-slate-500 mx-auto mb-4" />
            <p className="text-slate-400">Nenhum plano encontrado</p>
            <Button className="mt-4 bg-blue-600 hover:bg-blue-700" onClick={() => setFormOpen(true)}>
              <Plus className="w-4 h-4 mr-2" />Criar primeiro plano
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map(plan => (
              <MaintenanceCard
                key={plan.id}
                plan={plan}
                equipmentName={eqMap[plan.equipment_id]?.name}
                technicianName={techMap[plan.assigned_technician_id]?.name}
                onEdit={handleEdit}
                onDelete={id => deleteMutation.mutate(id)}
                onComplete={handleOpenComplete}
              />
            ))}
          </div>
        )}

        <MaintenanceForm
          open={formOpen}
          onOpenChange={setFormOpen}
          onSubmit={handleSubmit}
          initialData={editing}
          equipment={equipment}
          technicians={technicians}
          isLoading={createMutation.isPending || updateMutation.isPending}
        />

        <CompleteMaintenanceDialog
          open={!!completingPlan}
          onOpenChange={(o) => { if (!o) setCompletingPlan(null); }}
          plan={completingPlan}
          equipmentName={completingPlan ? eqMap[completingPlan.equipment_id]?.name : ""}
          technicianName={completingPlan ? techMap[completingPlan.assigned_technician_id]?.name : ""}
          onComplete={handleComplete}
          isLoading={completing}
        />
      </div>
    </div>
  );
}