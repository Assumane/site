import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import {
  X, Building2, MapPin, User, Calendar, Wrench, History,
  ClipboardCheck, AlertCircle, CheckCircle2, Clock,
  Activity, CalendarClock, ChevronRight, Lock
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const STATUS_META = {
  operacional: { label: "Operacional", color: "bg-emerald-100 text-emerald-700 border-emerald-200", dot: "bg-emerald-500" },
  em_manutencao: { label: "Em Manutenção", color: "bg-blue-100 text-blue-700 border-blue-200", dot: "bg-blue-500" },
  parcialmente_operacional: { label: "Parcialmente Operacional", color: "bg-amber-100 text-amber-700 border-amber-200", dot: "bg-amber-500" },
  inoperacional: { label: "Fora de Serviço", color: "bg-red-100 text-red-700 border-red-200", dot: "bg-red-500" },
};

const OM_STATUS_LABEL = {
  aberta: "Aberta", atribuida: "Atribuída", em_diagnostico: "Em Diagnóstico",
  em_reparacao: "Em Reparação", aguardando_peca: "Aguardando Peça", pausada: "Pausada",
  em_validacao: "Em Validação", concluida: "Concluída", cancelada: "Cancelada",
};

function fmtDateTime(iso) {
  if (!iso) return "—";
  try {
    const d = new Date(iso);
    return {
      date: d.toLocaleDateString("pt-PT", { day: "2-digit", month: "2-digit", year: "numeric" }),
      time: d.toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit" }),
      full: d.toLocaleString("pt-PT"),
    };
  } catch { return { date: "—", time: "—", full: iso }; }
}

function parseJSON(val, fallback) {
  if (!val) return fallback;
  if (typeof val === "object") return val;
  try { return JSON.parse(val); } catch { return fallback; }
}

export default function CabinDigitalRecord({ cabin, onClose, currentUser, onOpenMaintenance, onRegisterInspection, onViewSchedule, onOpenOM }) {
  const [activeSection, setActiveSection] = useState("estado"); // estado | historico

  // Fetch all related data in real-time (direct DB queries, no cache)
  const { data: workOrders = [], isLoading: loadingOM } = useQuery({
    queryKey: ["cabinWorkOrders", cabin.id],
    queryFn: () => base44.entities.CabinWorkOrder.filter({ cabin_id: cabin.id }),
  });
  const { data: inspections = [], isLoading: loadingInsp } = useQuery({
    queryKey: ["cabinInspections", cabin.id],
    queryFn: () => base44.entities.CabinInspection.filter({ cabin_id: cabin.id }),
  });
  const { data: maintenances = [], isLoading: loadingMaint } = useQuery({
    queryKey: ["cabinMaintenances", cabin.id],
    queryFn: () => base44.entities.CabinMaintenance.filter({ cabin_id: cabin.id }),
  });
  const { data: transfers = [] } = useQuery({
    queryKey: ["cabinTransfersByCabin", cabin.id],
    queryFn: () => base44.entities.CabinMaintenanceTransfer.filter({ cabin_id: cabin.id }),
  });
  const { data: components = [] } = useQuery({
    queryKey: ["cabinComponentsByCabin", cabin.id],
    queryFn: () => base44.entities.CabinComponent.filter({ cabin_id: cabin.id }),
  });

  const isLoading = loadingOM || loadingInsp || loadingMaint;

  // Current maintenance situation
  const activeOMs = useMemo(() => workOrders.filter(o =>
    o.status !== "concluida" && o.status !== "cancelada"
  ), [workOrders]);

  const lastMaintenance = useMemo(() => {
    const completed = workOrders
      .filter(o => o.status === "concluida" && o.completed_at)
      .sort((a, b) => new Date(b.completed_at) - new Date(a.completed_at));
    return completed[0] || null;
  }, [workOrders]);

  const nextScheduled = useMemo(() => {
    const upcoming = maintenances
      .filter(m => m.status === "agendada" && m.scheduled_date)
      .sort((a, b) => new Date(a.scheduled_date) - new Date(b.scheduled_date));
    return upcoming[0] || null;
  }, [maintenances]);

  const currentTech = activeOMs[0]?.responsible_name || nextScheduled?.technician_name || cabin.responsible_name || "—";

  // Pending items
  const pendingItems = useMemo(() => {
    const items = [];
    activeOMs.forEach(om => {
      if (om.problem_description) items.push({ source: "OM " + om.order_number, text: om.problem_description });
      if (om.status === "aguardando_peca") items.push({ source: "OM " + om.order_number, text: "Aguarda peças" });
    });
    components.filter(c => c.status === "com_falha" || c.status === "aguardando_peca")
      .forEach(c => items.push({ source: "Componente", text: `${c.name}: ${c.status}` }));
    return items;
  }, [activeOMs, components]);

  // Build complete chronological history timeline
  const timeline = useMemo(() => {
    const events = [];

    // Work orders
    workOrders.forEach(om => {
      const dt = fmtDateTime(om.opened_at);
      const partsUsed = parseJSON(om.parts_used, []);
      const photosBefore = parseJSON(om.photos_before, []);
      const photosAfter = parseJSON(om.photos_after, []);
      const checklist = parseJSON(om.checklist, []);
      events.push({
        date: dt.date, time: dt.time, iso: om.opened_at,
        user: om.responsible_name || "—",
        technician: om.responsible_name || "—",
        type: "Ordem de Manutenção (" + (OM_STATUS_LABEL[om.status] || om.status) + ")",
        problem: om.problem_description || "",
        action: om.description || "",
        stateBefore: "",
        stateAfter: om.status === "concluida" ? "Concluída" : OM_STATUS_LABEL[om.status] || om.status,
        parts: partsUsed.length > 0 ? partsUsed.map(p => `${p.name || p.code} (${p.quantity} un)`).join(", ") : "",
        observations: om.notes || "",
        photos: [...photosBefore, ...photosAfter],
        checklist: checklist,
        icon: Wrench,
        color: "text-orange-600 bg-orange-50",
        order_number: om.order_number,
        om_id: om.id,
      });
      if (om.completed_at && om.completed_at !== om.opened_at) {
        const dtC = fmtDateTime(om.completed_at);
        events.push({
          date: dtC.date, time: dtC.time, iso: om.completed_at,
          user: om.validated_by || "—",
          technician: om.responsible_name || "—",
          type: "Manutenção Concluída",
          problem: "",
          action: "Finalização da OM " + om.order_number,
          stateBefore: "",
          stateAfter: "Concluída",
          parts: "",
          observations: om.finalization_summary ? (typeof om.finalization_summary === "string" ? om.finalization_summary : JSON.stringify(om.finalization_summary)) : "",
          photos: [],
          icon: CheckCircle2,
          color: "text-emerald-600 bg-emerald-50",
          order_number: om.order_number,
          om_id: om.id,
        });
      }
    });

    // Inspections
    inspections.forEach(insp => {
      const dt = fmtDateTime(insp.inspection_date);
      const sections = parseJSON(insp.sections, []);
      events.push({
        date: dt.date, time: dt.time, iso: insp.inspection_date,
        user: insp.technician_name || "—",
        technician: insp.technician_name || "—",
        type: "Inspeção (" + (insp.condition_label || "—") + ")",
        problem: insp.problems_found > 0 ? `${insp.problems_found} problema(s) encontrado(s)` : "",
        action: sections.length > 0 ? `${sections.length} secção(ões) verificada(s)` : "Inspeção realizada",
        stateBefore: "",
        stateAfter: insp.condition_label || "—",
        parts: "",
        observations: insp.notes || "",
        photos: [],
        icon: ClipboardCheck,
        color: "text-blue-600 bg-blue-50",
      });
    });

    // Transfers
    transfers.forEach(tr => {
      const dt = fmtDateTime(tr.transfer_date);
      events.push({
        date: dt.date, time: dt.time, iso: tr.transfer_date,
        user: tr.transferred_by_name || "—",
        technician: `${tr.from_technician_name || "—"} → ${tr.to_technician_name || "—"}`,
        type: "Transferência de Manutenção",
        problem: "",
        action: `Transferência de ${tr.from_technician_name || "—"} para ${tr.to_technician_name || "—"}`,
        stateBefore: "",
        stateAfter: tr.status === "aceita" ? "Aceita" : tr.status === "recusada" ? "Recusada" : "Pendente",
        parts: "",
        observations: `${tr.transfer_reason || ""}${tr.transfer_notes ? " — " + tr.transfer_notes : ""}`,
        photos: [],
        icon: Activity,
        color: "text-indigo-600 bg-indigo-50",
      });
    });

    // Scheduled maintenances
    maintenances.forEach(m => {
      const dt = fmtDateTime(m.scheduled_date);
      events.push({
        date: dt.date, time: m.scheduled_time || "—", iso: m.scheduled_date,
        user: m.technician_name || "—",
        technician: m.technician_name || "—",
        type: `Manutenção ${m.type || ""} (${m.status})`,
        problem: "",
        action: m.description || "",
        stateBefore: "",
        stateAfter: m.status,
        parts: "",
        observations: m.notes || "",
        photos: [],
        icon: CalendarClock,
        color: "text-purple-600 bg-purple-50",
      });
    });

    // Sort chronologically (most recent first)
    events.sort((a, b) => new Date(b.iso || 0) - new Date(a.iso || 0));
    return events;
  }, [workOrders, inspections, transfers, maintenances]);

  const statusMeta = STATUS_META[cabin.status] || STATUS_META.operacional;
  const dtCadastro = fmtDateTime(cabin.created_date);
  const dtLastMaint = cabin.last_maintenance ? fmtDateTime(cabin.last_maintenance) : (lastMaintenance ? fmtDateTime(lastMaintenance.completed_at) : null);
  const dtNextMaint = cabin.next_maintenance ? fmtDateTime(cabin.next_maintenance) : (nextScheduled ? fmtDateTime(nextScheduled.scheduled_date) : null);

  // Permission checks
  const canEdit = currentUser?.role === "admin" || currentUser?.role === "gestor" || currentUser?.role === "tecnico";
  const canInspect = canEdit;
  const canOpenMaintenance = canEdit;

  return (
    <div className="fixed inset-0 z-50 flex justify-end" onClick={onClose}>
      <div className="absolute inset-0 bg-black/50" />
      <div className="relative w-full max-w-3xl bg-white shadow-2xl overflow-y-auto" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="sticky top-0 z-10 bg-gradient-to-r from-indigo-600 to-blue-600 text-white p-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-lg leading-tight">Ficha Digital da Cabine</h3>
              <p className="text-xs text-white/80">{cabin.name} · {cabin.code}</p>
            </div>
          </div>
          <button onClick={onClose} className="text-white/80 hover:text-white p-1.5 rounded-lg hover:bg-white/10">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Found confirmation banner */}
        <div className="bg-emerald-50 border-b border-emerald-100 px-4 py-2.5 flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5 text-emerald-600" />
          <p className="text-sm font-bold text-emerald-700">✓ CABINE ENCONTRADA</p>
          <span className="text-xs text-emerald-600 ml-auto">Estado actualizado em tempo real</span>
        </div>

        <div className="p-4 space-y-4">
          {/* === IDENTIFICAÇÃO === */}
          <Section title="IDENTIFICAÇÃO" icon={Building2}>
            <div className="grid grid-cols-2 gap-3">
              <InfoField label="ID" value={cabin.id} />
              <InfoField label="Número / Código" value={cabin.code} />
              <InfoField label="QR Code" value={cabin.qr_code || cabin.code} mono />
              <InfoField label="Nome" value={cabin.name} />
              <InfoField label="Localização" value={cabin.location || cabin.terminal || "—"} icon={MapPin} />
              <InfoField label="Corredor" value={cabin.corridor || "—"} />
              <InfoField label="Data de Cadastro" value={dtCadastro.full} icon={Calendar} />
              <InfoField label="Responsável" value={cabin.responsible_name || "—"} icon={User} />
            </div>
          </Section>

          {/* === ESTADO === */}
          <Section title="ESTADO" icon={Activity}>
            <div className="flex items-center gap-3 mb-3">
              <span className={cn("inline-flex items-center gap-2 px-3 py-1.5 rounded-full border font-bold text-sm", statusMeta.color)}>
                <span className={cn("w-2 h-2 rounded-full", statusMeta.dot)} />
                {statusMeta.label}
              </span>
              <span className="text-xs text-slate-500">Criticidade: <strong className="text-slate-700">{cabin.criticality || "—"}</strong></span>
              <span className="text-xs text-slate-500">Índice: <strong className="text-slate-700">{cabin.condition_index ?? "—"}</strong></span>
            </div>
            {cabin.condition_label && (
              <div className="text-xs text-slate-500 bg-slate-50 rounded-lg p-2">
                Condição: <strong className="text-slate-700">{cabin.condition_label}</strong>
              </div>
            )}
          </Section>

          {/* === MANUTENÇÃO === */}
          <Section title="MANUTENÇÃO" icon={Wrench}>
            {isLoading ? (
              <div className="flex justify-center py-6"><div className="w-6 h-6 border-2 border-slate-200 border-t-blue-500 rounded-full animate-spin" /></div>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <InfoField label="Estado da Manutenção" value={activeOMs.length > 0 ? `${activeOMs.length} OM activa(s)` : "Sem OM activa"} />
                  <InfoField label="Técnico Responsável" value={currentTech} icon={User} />
                  <InfoField label="Última Manutenção" value={dtLastMaint?.full || "—"} icon={Clock} />
                  <InfoField label="Próxima Manutenção" value={dtNextMaint?.full || "—"} icon={CalendarClock} />
                </div>

                {activeOMs.length > 0 && (
                  <div>
                    <p className="text-xs font-bold text-slate-500 mb-1.5">OM Activas</p>
                    <div className="space-y-1.5">
                      {activeOMs.map(om => (
                        <button key={om.id} onClick={() => onOpenOM?.(om)}
                          className="w-full flex items-center gap-2 text-left bg-orange-50 hover:bg-orange-100 rounded-lg p-2 transition-colors">
                          <Wrench className="w-3.5 h-3.5 text-orange-600 flex-shrink-0" />
                          <span className="text-sm font-bold text-slate-800">{om.order_number}</span>
                          <Badge className="bg-orange-100 text-orange-700 text-xs">{OM_STATUS_LABEL[om.status] || om.status}</Badge>
                          <ChevronRight className="w-3.5 h-3.5 text-slate-400 ml-auto" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {pendingItems.length > 0 && (
                  <div>
                    <p className="text-xs font-bold text-amber-600 mb-1.5 flex items-center gap-1"><AlertCircle className="w-3 h-3" />Pendências ({pendingItems.length})</p>
                    <div className="space-y-1">
                      {pendingItems.map((p, i) => (
                        <div key={i} className="text-xs bg-amber-50 rounded-lg p-2 flex items-start gap-1.5">
                          <span className="font-bold text-amber-700 flex-shrink-0">{p.source}:</span>
                          <span className="text-slate-700">{p.text}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {lastMaintenance && (
                  <div className="bg-emerald-50 rounded-lg p-3">
                    <p className="text-xs font-bold text-emerald-700 mb-1">Última Manutenção Concluída</p>
                    <p className="text-sm text-slate-700">{lastMaintenance.order_number} · {fmtDateTime(lastMaintenance.completed_at).full}</p>
                    {lastMaintenance.responsible_name && <p className="text-xs text-slate-500">Técnico: {lastMaintenance.responsible_name}</p>}
                  </div>
                )}
              </div>
            )}
          </Section>

          {/* === HISTÓRICO === */}
          <Section title="HISTÓRICO COMPLETO" icon={History}>
            <div className="flex items-center gap-1.5 mb-3 text-xs text-slate-400">
              <Lock className="w-3 h-3" />
              <span>Histórico permanente — não pode ser apagado por utilizadores comuns.</span>
            </div>
            {timeline.length === 0 ? (
              <div className="text-center py-8 text-slate-400">
                <History className="w-10 h-10 mx-auto mb-2 text-slate-300" />
                <p className="text-sm">Sem intervenções registadas.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {timeline.map((ev, i) => {
                  const Icon = ev.icon || Clock;
                  return (
                    <div key={i} className="flex items-start gap-3 pb-3 border-b border-slate-50 last:border-0">
                      <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0", ev.color)}>
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap mb-0.5">
                          <span className="text-sm font-bold text-slate-800">{ev.type}</span>
                          <span className="text-xs text-slate-400">{ev.date} · {ev.time}</span>
                        </div>
                        <div className="text-xs text-slate-500 space-y-0.5">
                          <p><strong className="text-slate-600">Utilizador:</strong> {ev.user} · <strong className="text-slate-600">Técnico:</strong> {ev.technician}</p>
                          {ev.problem && <p className="text-red-600"><strong>Problema:</strong> {ev.problem}</p>}
                          {ev.action && <p><strong className="text-slate-600">Acção:</strong> {ev.action}</p>}
                          {ev.stateAfter && <p><strong className="text-slate-600">Estado depois:</strong> {ev.stateAfter}</p>}
                          {ev.parts && <p><strong className="text-slate-600">Peças:</strong> {ev.parts}</p>}
                          {ev.observations && <p><strong className="text-slate-600">Obs.:</strong> {ev.observations}</p>}
                        </div>
                        {ev.photos && ev.photos.length > 0 && (
                          <div className="flex gap-1.5 mt-1.5 flex-wrap">
                            {ev.photos.map((ph, j) => (
                              <a key={j} href={ph.url} target="_blank" rel="noopener noreferrer" className="block">
                                <img src={ph.url} alt={ph.name || "anexo"} className="w-12 h-12 rounded-lg object-cover border border-slate-200" />
                              </a>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Section>
        </div>

        {/* Action buttons footer */}
        <div className="sticky bottom-0 bg-white border-t border-slate-100 p-3 flex gap-2 flex-wrap">
          <Button size="sm" variant="outline" onClick={() => setActiveSection("estado")}
            className={cn(activeSection === "estado" && "bg-slate-900 text-white")}>
            <Activity className="w-3.5 h-3.5 mr-1" />Ver Estado
          </Button>
          <Button size="sm" variant="outline" onClick={() => {
            setActiveSection("historico");
            document.getElementById("cabin-history-section")?.scrollIntoView({ behavior: "smooth" });
          }}>
            <History className="w-3.5 h-3.5 mr-1" />Ver Histórico
          </Button>
          {canOpenMaintenance && (
            <Button size="sm" className="bg-orange-600 hover:bg-orange-700" onClick={() => onOpenMaintenance?.(cabin)}>
              <Wrench className="w-3.5 h-3.5 mr-1" />Abrir Manutenção
            </Button>
          )}
          {canInspect && (
            <Button size="sm" className="bg-blue-600 hover:bg-blue-700" onClick={() => onRegisterInspection?.(cabin)}>
              <ClipboardCheck className="w-3.5 h-3.5 mr-1" />Registrar Inspeção
            </Button>
          )}
          <Button size="sm" variant="outline" onClick={() => onViewSchedule?.(cabin)}>
            <CalendarClock className="w-3.5 h-3.5 mr-1" />Ver Cronograma
          </Button>
        </div>
      </div>
    </div>
  );
}

function Section({ title, icon: Icon, children }) {
  return (
    <div className="bg-white rounded-xl border border-slate-100 overflow-hidden">
      <div className="bg-slate-50 px-3 py-2 flex items-center gap-2 border-b border-slate-100">
        <Icon className="w-4 h-4 text-slate-500" />
        <h4 className="text-xs font-bold text-slate-600 tracking-wide">{title}</h4>
      </div>
      <div className="p-3" id={title === "HISTÓRICO COMPLETO" ? "cabin-history-section" : undefined}>
        {children}
      </div>
    </div>
  );
}

function InfoField({ label, value, icon: Icon, mono }) {
  return (
    <div className="flex items-start gap-1.5">
      {Icon && <Icon className="w-3.5 h-3.5 text-slate-400 mt-0.5 flex-shrink-0" />}
      <div className="min-w-0">
        <p className="text-xs text-slate-400">{label}</p>
        <p className={cn("text-sm text-slate-800 truncate", mono && "font-mono")}>{value || "—"}</p>
      </div>
    </div>
  );
}