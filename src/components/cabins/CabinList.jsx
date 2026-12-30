import { useState, useMemo } from "react";
import { Search, Home, Edit2, Trash2, Plus, MapPin, User, AlertCircle, Wrench, Calendar, DollarSign, QrCode, ClipboardCheck, History } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

const STATUS_CONFIG = {
  operacional: { label: "Operacional", color: "bg-emerald-100 text-emerald-700", dot: "bg-emerald-500" },
  em_manutencao: { label: "Em Manutenção", color: "bg-orange-100 text-orange-700", dot: "bg-orange-500" },
  parcialmente_operacional: { label: "Parcial", color: "bg-yellow-100 text-yellow-700", dot: "bg-yellow-500" },
  inoperacional: { label: "Inoperacional", color: "bg-red-100 text-red-700", dot: "bg-red-500" },
};

const CRIT_CONFIG = {
  baixa: "bg-slate-100 text-slate-600",
  media: "bg-blue-100 text-blue-700",
  alta: "bg-orange-100 text-orange-700",
  critica: "bg-red-100 text-red-700",
};

export default function CabinList({ cabins, components, workOrders, inspections, onEditCabin, onDeleteCabin, onNewCabin, onOpenOM, onOpenQR, onInspectCabin, onPrintQR, currentUser }) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [critFilter, setCritFilter] = useState("all");
  const [selected, setSelected] = useState(null);
  const isAdmin = currentUser?.role === "admin";
  const canManage = ["admin", "super_admin", "gestor"].includes(currentUser?.role);

  const filtered = useMemo(() => cabins.filter(c => {
    const matchSearch = c.name?.toLowerCase().includes(search.toLowerCase()) || c.code?.toLowerCase().includes(search.toLowerCase()) || c.terminal?.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === "all" || c.status === statusFilter;
    const matchCrit = critFilter === "all" || c.criticality === critFilter;
    return matchSearch && matchStatus && matchCrit;
  }), [cabins, search, statusFilter, critFilter]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <Input placeholder="Buscar por nome, código ou terminal..." value={search} onChange={e => setSearch(e.target.value)} className="pl-10" />
        </div>
        <button onClick={onOpenQR} className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-sm font-medium whitespace-nowrap">
          <QrCode className="w-4 h-4" />Identificar por QR/ID
        </button>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full sm:w-44"><SelectValue placeholder="Estado" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os estados</SelectItem>
            <SelectItem value="operacional">Operacional</SelectItem>
            <SelectItem value="em_manutencao">Em Manutenção</SelectItem>
            <SelectItem value="parcialmente_operacional">Parcial</SelectItem>
            <SelectItem value="inoperacional">Inoperacional</SelectItem>
          </SelectContent>
        </Select>
        <Select value={critFilter} onValueChange={setCritFilter}>
          <SelectTrigger className="w-full sm:w-40"><SelectValue placeholder="Criticidade" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Toda a criticidade</SelectItem>
            <SelectItem value="baixa">Baixa</SelectItem>
            <SelectItem value="media">Média</SelectItem>
            <SelectItem value="alta">Alta</SelectItem>
            <SelectItem value="critica">Crítica</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {filtered.length === 0 ? (
        <div className="text-center py-16">
          <Home className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="text-slate-500 text-sm">Nenhuma cabine encontrada</p>
          {canManage && (
            <button onClick={onNewCabin} className="mt-3 text-sm text-blue-600 hover:underline">Registar nova cabine</button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {filtered.map(cabin => {
            const cfg = STATUS_CONFIG[cabin.status] || STATUS_CONFIG.operacional;
            const compCount = components.filter(c => c.cabin_id === cabin.id).length;
            const omCount = workOrders.filter(o => o.cabin_id === cabin.id && !["concluida", "cancelada"].includes(o.status)).length;
            return (
              <div key={cabin.id} className="rounded-xl border border-slate-100 bg-white p-3 hover:shadow-md transition-shadow cursor-pointer" onClick={() => setSelected(cabin)}>
                <div className="flex items-start justify-between mb-2">
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-sm text-slate-800 truncate">{cabin.name}</p>
                    <p className="text-xs text-slate-400">{cabin.code} · {cabin.terminal || "Sem terminal"}</p>
                  </div>
                  <span className={cn("text-[10px] font-bold px-2 py-0.5 rounded-full flex-shrink-0", cfg.color)}>{cfg.label}</span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs mb-2">
                  <div className="flex items-center gap-1 text-slate-500"><MapPin className="w-3 h-3" />{cabin.corridor || "—"}</div>
                  <div className="flex items-center gap-1 text-slate-500"><User className="w-3 h-3" />{cabin.responsible_name || "—"}</div>
                  <div className="flex items-center gap-1 text-slate-500"><Wrench className="w-3 h-3" />{compCount} componentes</div>
                  <div className="flex items-center gap-1 text-slate-500"><AlertCircle className="w-3 h-3" />{omCount} OM activas</div>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  <div className="flex items-center gap-1.5">
                    <span className={cn("text-[10px] font-bold px-2 py-0.5 rounded-full", CRIT_CONFIG[cabin.criticality] || CRIT_CONFIG.media)}>{cabin.criticality || "media"}</span>
                    {cabin.condition_label && (
                      <span className={cn("text-[10px] font-bold px-2 py-0.5 rounded-full",
                        cabin.condition_label === "boa" ? "bg-emerald-100 text-emerald-700" :
                        cabin.condition_label === "atencao" ? "bg-yellow-100 text-yellow-700" :
                        cabin.condition_label === "manutencao" ? "bg-orange-100 text-orange-700" : "bg-red-100 text-red-700")}>
                        {cabin.condition_label === "boa" ? "🟢" : cabin.condition_label === "atencao" ? "🟡" : cabin.condition_label === "manutencao" ? "🟠" : "🔴"} {cabin.condition_index || 100}%
                      </span>
                    )}
                  </div>
                  <div className="flex gap-1" onClick={e => e.stopPropagation()}>
                    {canManage && (
                      <button onClick={() => onEditCabin(cabin)} className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600"><Edit2 className="w-3 h-3" /></button>
                    )}
                    {isAdmin && (
                      <button onClick={() => onDeleteCabin(cabin.id)} className="p-1.5 rounded-lg bg-red-100 hover:bg-red-200 text-red-600"><Trash2 className="w-3 h-3" /></button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {selected && <CabinDetailDrawer cabin={selected} components={components} workOrders={workOrders} inspections={inspections || []} onClose={() => setSelected(null)} onOpenOM={onOpenOM} onInspectCabin={onInspectCabin} onPrintQR={onPrintQR} />}
    </div>
  );
}

function CabinDetailDrawer({ cabin, components, workOrders, inspections, onClose, onOpenOM, onInspectCabin, onPrintQR }) {
  const cfg = STATUS_CONFIG[cabin.status] || STATUS_CONFIG.operacional;
  const cabinComponents = components.filter(c => c.cabin_id === cabin.id);
  const cabinOMs = workOrders.filter(o => o.cabin_id === cabin.id);
  const totalCost = cabinOMs.reduce((a, o) => a + (o.total_cost || 0), 0);
  const photos = cabin.photos ? (typeof cabin.photos === "string" ? JSON.parse(cabin.photos) : cabin.photos) : [];

  return (
    <div className="fixed inset-0 z-50 flex justify-end" onClick={onClose}>
      <div className="absolute inset-0 bg-black/40" />
      <div className="relative w-full max-w-md bg-white shadow-2xl overflow-y-auto" onClick={e => e.stopPropagation()}>
        <div className="sticky top-0 bg-white border-b border-slate-100 p-4 flex items-center justify-between">
          <h3 className="font-bold text-slate-800">Ficha da Cabine</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 text-xl">✕</button>
        </div>
        <div className="p-4 space-y-4">
          <div>
            <h2 className="text-lg font-bold text-slate-800">{cabin.name}</h2>
            <p className="text-sm text-slate-500">{cabin.code} · {cabin.terminal || "Sem terminal"}</p>
            <div className="flex items-center gap-2 mt-2">
              <span className={cn("text-xs font-bold px-2 py-1 rounded-full", cfg.color)}>{cfg.label}</span>
              <span className={cn("text-xs font-bold px-2 py-1 rounded-full", CRIT_CONFIG[cabin.criticality] || CRIT_CONFIG.media)}>{cabin.criticality || "media"}</span>
            </div>
          </div>

          {cabin.description && <p className="text-sm text-slate-600 bg-slate-50 p-3 rounded-lg">{cabin.description}</p>}

          {/* Condition Index */}
          {cabin.condition_label && (
            <div className={cn("rounded-xl p-3 flex items-center gap-3",
              cabin.condition_label === "boa" ? "bg-emerald-50 border border-emerald-100" :
              cabin.condition_label === "atencao" ? "bg-yellow-50 border border-yellow-100" :
              cabin.condition_label === "manutencao" ? "bg-orange-50 border border-orange-100" : "bg-red-50 border border-red-100")}>
              <span className="text-2xl">
                {cabin.condition_label === "boa" ? "🟢" : cabin.condition_label === "atencao" ? "🟡" : cabin.condition_label === "manutencao" ? "🟠" : "🔴"}
              </span>
              <div>
                <p className="text-sm font-bold text-slate-800">
                  {cabin.condition_label === "boa" ? "Boa condição" : cabin.condition_label === "atencao" ? "Atenção" : cabin.condition_label === "manutencao" ? "Necessita manutenção" : "Crítica/Inoperacional"}
                </p>
                <p className="text-xs text-slate-500">Índice: {cabin.condition_index || 100}% · Última inspeção: {cabin.last_inspection_date ? new Date(cabin.last_inspection_date).toLocaleDateString("pt") : "—"}</p>
              </div>
            </div>
          )}

          {/* Inspection button */}
          <div className="grid grid-cols-2 gap-2">
            <button onClick={() => { onClose(); onInspectCabin(cabin); }} className="py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold flex items-center justify-center gap-2">
              <ClipboardCheck className="w-4 h-4" />Inspeção
            </button>
            <button onClick={() => onPrintQR?.(cabin)} className="py-2.5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-sm font-bold flex items-center justify-center gap-2">
              <QrCode className="w-4 h-4" />QR Code
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Localização" value={cabin.location} />
            <Field label="Corredor" value={cabin.corridor} />
            <Field label="Responsável" value={cabin.responsible_name} />
            <Field label="Tipo" value={cabin.type} />
            <Field label="Instalação" value={cabin.install_date} />
            <Field label="Última Manutenção" value={cabin.last_maintenance} />
            <Field label="Próxima Manutenção" value={cabin.next_maintenance} />
            <Field label="Custo Acumulado" value={`${(cabin.accumulated_cost || totalCost).toLocaleString("pt-MZ")} MZN`} />
          </div>

          <div className="border-t border-slate-100 pt-3">
            <h4 className="text-sm font-bold text-slate-700 mb-2">Componentes ({cabinComponents.length})</h4>
            {cabinComponents.length === 0 ? <p className="text-slate-400 text-sm">Sem componentes registados</p> : (
              <div className="space-y-1.5">
                {cabinComponents.map(c => (
                  <div key={c.id} className="flex items-center justify-between p-2 rounded-lg bg-slate-50">
                    <span className="text-sm text-slate-700">{c.name}</span>
                    <span className={cn("text-[10px] font-bold px-2 py-0.5 rounded-full",
                      c.status === "operacional" ? "bg-emerald-100 text-emerald-700" :
                      c.status === "com_falha" ? "bg-red-100 text-red-700" :
                      c.status === "em_reparacao" ? "bg-orange-100 text-orange-700" :
                      c.status === "aguardando_peca" ? "bg-amber-100 text-amber-700" : "bg-slate-100 text-slate-600")}>
                      {c.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="border-t border-slate-100 pt-3">
            <h4 className="text-sm font-bold text-slate-700 mb-2 flex items-center gap-1.5"><History className="w-4 h-4" />Histórico de Inspeções ({(inspections || []).length})</h4>
            {(inspections || []).length === 0 ? <p className="text-slate-400 text-sm">Sem inspeções registadas</p> : (
              <div className="space-y-1.5">
                {(inspections || []).slice(0, 5).map(insp => (
                  <div key={insp.id} className="flex items-center justify-between p-2 rounded-lg bg-slate-50">
                    <div>
                      <p className="text-xs text-slate-700">{new Date(insp.inspection_date).toLocaleDateString("pt")} · {insp.technician_name || "—"}</p>
                      <p className="text-[10px] text-slate-400">{insp.problems_found || 0} problema(s) encontrados</p>
                    </div>
                    <span className={cn("text-xs font-bold px-2 py-0.5 rounded-full",
                      insp.condition_label === "boa" ? "bg-emerald-100 text-emerald-700" :
                      insp.condition_label === "atencao" ? "bg-yellow-100 text-yellow-700" :
                      insp.condition_label === "manutencao" ? "bg-orange-100 text-orange-700" : "bg-red-100 text-red-700")}>
                      {insp.condition_label === "boa" ? "🟢" : insp.condition_label === "atencao" ? "🟡" : insp.condition_label === "manutencao" ? "🟠" : "🔴"} {insp.condition_index || 100}%
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="border-t border-slate-100 pt-3">
            <h4 className="text-sm font-bold text-slate-700 mb-2">Histórico de OM ({cabinOMs.length})</h4>
            {cabinOMs.length === 0 ? <p className="text-slate-400 text-sm">Sem ordens de manutenção</p> : (
              <div className="space-y-1.5">
                {cabinOMs.slice(0, 10).map(o => (
                  <button key={o.id} onClick={() => { onClose(); onOpenOM(o); }} className="w-full flex items-center justify-between p-2 rounded-lg bg-slate-50 hover:bg-slate-100 text-left">
                    <div>
                      <p className="text-sm font-medium text-slate-700">{o.order_number}</p>
                      <p className="text-xs text-slate-400">{o.problem_description?.slice(0, 40) || "—"}</p>
                    </div>
                    <span className={cn("text-[10px] font-bold px-2 py-0.5 rounded-full",
                      o.status === "concluida" ? "bg-emerald-100 text-emerald-700" : "bg-orange-100 text-orange-700")}>{o.status}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Field({ label, value }) {
  return (
    <div>
      <p className="text-[10px] text-slate-400 uppercase tracking-wide">{label}</p>
      <p className="text-sm text-slate-700 font-medium">{value || "—"}</p>
    </div>
  );
}