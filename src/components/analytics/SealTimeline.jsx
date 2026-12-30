import { useMemo, useState } from "react";
import { format } from "date-fns";
import { pt } from "date-fns/locale";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Search, Wrench, Package, Truck, AlertTriangle, CheckCircle2, ArrowDownCircle, ArrowUpCircle, Clock } from "lucide-react";
import { cn } from "@/lib/utils";

const STATUS_LABELS = {
  entrada: { label: "Entrada", color: "bg-blue-100 text-blue-700", icon: ArrowDownCircle },
  "sob-manutencao": { label: "Sob Manutenção", color: "bg-amber-100 text-amber-700", icon: Wrench },
  reparado: { label: "Reparado", color: "bg-emerald-100 text-emerald-700", icon: CheckCircle2 },
  saida: { label: "Saída", color: "bg-purple-100 text-purple-700", icon: ArrowUpCircle },
  "danificados-totalidade": { label: "Danificado Total", color: "bg-red-100 text-red-700", icon: AlertTriangle },
  backlog: { label: "Backlog", color: "bg-slate-100 text-slate-600", icon: Clock },
};

const DAMAGE_LABELS = {
  "cabo-rebentado": "Cabo Rebentado",
  "falta-posicionamento-geografico": "Falta GPS",
  "problema-leds": "Problema LEDs",
  "bateria-danificada": "Bateria Danificada",
  "ponta-fixa-movel-danificada": "Ponta Fixa/Móvel",
  "placa-simcard-danificada": "Placa SIM Card",
  "selo-extraviado": "Selo Extraviado",
  "outro": "Outro",
};

function TimelineEvent({ event, isLast }) {
  const Cfg = STATUS_LABELS[event.type] || { label: event.type, color: "bg-slate-100 text-slate-600", icon: Clock };
  const Icon = Cfg.icon;
  return (
    <div className="flex gap-3">
      <div className="flex flex-col items-center">
        <div className={cn("w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0", Cfg.color)}>
          <Icon className="w-4 h-4" />
        </div>
        {!isLast && <div className="w-0.5 flex-1 bg-slate-200 mt-1" />}
      </div>
      <div className={cn("pb-5 flex-1", isLast && "pb-0")}>
        <div className="flex flex-wrap items-center gap-2 mb-1">
          <Badge className={cn("text-xs", Cfg.color)}>{Cfg.label}</Badge>
          {event.date && (
            <span className="text-xs text-slate-400">{format(new Date(event.date), "dd MMM yyyy", { locale: pt })}</span>
          )}
        </div>
        {event.description && <p className="text-sm text-slate-700">{event.description}</p>}
        {event.responsible && (
          <p className="text-xs text-slate-400 mt-0.5">Por: <span className="text-slate-600 font-medium">{event.responsible}</span></p>
        )}
        {event.parts && event.parts.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-1.5">
            {event.parts.map((p, i) => (
              <span key={i} className="text-xs bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-full flex items-center gap-1">
                <Package className="w-2.5 h-2.5" />{p}
              </span>
            ))}
          </div>
        )}
        {event.logistics && (
          <p className="text-xs text-purple-600 mt-1 flex items-center gap-1">
            <Truck className="w-3 h-3" />Enviado para: {event.logistics}
          </p>
        )}
      </div>
    </div>
  );
}

function SealCard({ seal, logistics, parts }) {
  const [open, setOpen] = useState(false);

  const timeline = useMemo(() => {
    const events = [];

    // 1. Entry event
    events.push({
      type: seal.entry_type === "backlog" ? "backlog" : seal.entry_type === "danificacao-total" ? "danificados-totalidade" : "entrada",
      date: seal.created_date,
      description: `Registro de entrada${seal.damage_type ? ` — Avaria: ${DAMAGE_LABELS[seal.damage_type] || seal.damage_type}` : ""}${seal.required_repair ? ` | Necessário: ${seal.required_repair}` : ""}`,
      responsible: seal.created_by || null,
    });

    // 2. Repair event
    if (seal.repair_date) {
      let partsList = [];
      if (seal.repair_parts_used) {
        try {
          const pids = JSON.parse(seal.repair_parts_used);
          partsList = pids.map(rp => {
            const p = parts.find(pp => pp.id === rp.part_id);
            return p ? `${p.name} ×${rp.quantity}` : `×${rp.quantity}`;
          });
        } catch {}
      }
      events.push({
        type: "reparado",
        date: seal.repair_date,
        description: seal.repair_notes || "Reparação concluída",
        parts: partsList,
      });
    }

    // 3. Logistics (saida) event
    const shipment = logistics.find(l =>
      (l.equipment_numbers || "").split(",").map(s => s.trim()).includes(seal.equipment_number)
    );
    if (shipment) {
      events.push({
        type: "saida",
        date: shipment.delivery_date,
        description: `Envio via logística${shipment.site ? ` — ${shipment.site}` : ""}`,
        responsible: shipment.maintenance_responsible,
        logistics: `Corredor ${shipment.corridor}${shipment.site ? ` / ${shipment.site}` : ""}`,
      });
    }

    // Sort by date
    return events.sort((a, b) => new Date(a.date || 0) - new Date(b.date || 0));
  }, [seal, logistics, parts]);

  const StatusCfg = STATUS_LABELS[seal.status] || STATUS_LABELS["entrada"];

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
      <button
        className="w-full text-left px-5 py-4 flex items-center gap-4 hover:bg-slate-50 transition-colors"
        onClick={() => setOpen(o => !o)}
      >
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className="font-mono font-bold text-slate-800 text-sm">{seal.equipment_number}</span>
            <Badge className={cn("text-xs", StatusCfg.color)}>{StatusCfg.label}</Badge>
            {seal.seal_type && <Badge className="text-xs bg-slate-100 text-slate-600">{seal.seal_type}</Badge>}
            {seal.corridor && <Badge className="text-xs bg-blue-50 text-blue-600">{seal.corridor}</Badge>}
            {seal.supplier && <Badge className="text-xs bg-indigo-50 text-indigo-600">{seal.supplier}</Badge>}
          </div>
          {seal.damage_type && (
            <p className="text-xs text-slate-400">{DAMAGE_LABELS[seal.damage_type] || seal.damage_type}</p>
          )}
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <span className="text-xs text-slate-400">{timeline.length} evento(s)</span>
          <span className={cn("text-slate-400 transition-transform duration-200", open && "rotate-180")}>▼</span>
        </div>
      </button>

      {open && (
        <div className="px-5 py-4 border-t border-slate-100 bg-slate-50/50">
          {timeline.length === 0 ? (
            <p className="text-sm text-slate-400">Sem eventos registados.</p>
          ) : (
            <div className="mt-1">
              {timeline.map((ev, i) => (
                <TimelineEvent key={i} event={ev} isLast={i === timeline.length - 1} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function SealTimeline({ equipment, logistics, parts }) {
  const [search, setSearch] = useState("");
  const [corridorFilter, setCorridorFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const filtered = useMemo(() => {
    const s = search.toLowerCase();
    return equipment.filter(eq => {
      const matchSearch = !s || eq.equipment_number?.toLowerCase().includes(s) || eq.name?.toLowerCase().includes(s);
      const matchCorridor = corridorFilter === "all" || eq.corridor === corridorFilter;
      const matchStatus = statusFilter === "all" || eq.status === statusFilter;
      return matchSearch && matchCorridor && matchStatus;
    });
  }, [equipment, search, corridorFilter, statusFilter]);

  return (
    <div>
      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3 mb-5">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <Input placeholder="Buscar por número de selo..." value={search} onChange={e => setSearch(e.target.value)} className="pl-10 bg-white" />
        </div>
        <select value={corridorFilter} onChange={e => setCorridorFilter(e.target.value)}
          className="h-9 rounded-md border border-input bg-white px-3 py-1 text-sm">
          <option value="all">Todos os Corredores</option>
          <option value="Norte">Norte</option>
          <option value="Centro">Centro</option>
          <option value="Sul">Sul</option>
        </select>
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}
          className="h-9 rounded-md border border-input bg-white px-3 py-1 text-sm">
          <option value="all">Todos os Estados</option>
          <option value="entrada">Entrada</option>
          <option value="sob-manutencao">Sob Manutenção</option>
          <option value="reparado">Reparado</option>
          <option value="saida">Saída</option>
          <option value="danificados-totalidade">Danificado Total</option>
          <option value="backlog">Backlog</option>
        </select>
      </div>
      <p className="text-xs text-slate-400 mb-3">{filtered.length} selo(s) — clique para expandir o histórico</p>
      <div className="space-y-2">
        {filtered.map(eq => (
          <SealCard key={eq.id} seal={eq} logistics={logistics} parts={parts} />
        ))}
      </div>
    </div>
  );
}