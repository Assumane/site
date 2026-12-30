import { useMemo } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { pt } from "date-fns/locale";
import { Package, Wrench, Truck, Clock, MapPin, AlertTriangle, CheckCircle, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

const STATUS_CONFIG = {
  entrada:                  { label: "Entrada",     color: "bg-blue-100 text-blue-700",    icon: Package },
  "sob-manutencao":         { label: "Manutenção",  color: "bg-amber-100 text-amber-700",  icon: Wrench },
  reparado:                 { label: "Reparado",    color: "bg-teal-100 text-teal-700",    icon: CheckCircle },
  saida:                    { label: "Saída",       color: "bg-emerald-100 text-emerald-700", icon: Truck },
  "danificados-totalidade": { label: "Danificado",  color: "bg-red-100 text-red-700",      icon: AlertTriangle },
  backlog:                  { label: "Backlog",     color: "bg-orange-100 text-orange-700", icon: Clock },
};

const DAMAGE_LABELS = {
  "cabo-rebentado": "Cabo Rebentado",
  "falta-posicionamento-geografico": "Sem GPS",
  "problema-leds": "Problema LEDs",
  "bateria-danificada": "Bateria Danificada",
  "ponta-fixa-movel-danificada": "Ponta Fixa/Móvel",
  "placa-simcard-danificada": "SIM Card",
  "selo-extraviado": "Extraviado",
  "outro": "Outro",
};

export default function SealHistoryDialog({ open, onClose, equipment, movements, parts }) {
  // Build timeline events
  const timeline = useMemo(() => {
    if (!equipment) return [];
    const events = [];

    // Registration
    events.push({
      type: "registro",
      date: equipment.created_date,
      title: "Selo Registado no Sistema",
      desc: `Tipo: ${equipment.seal_type || "—"} | Corredor: ${equipment.corridor || "—"} | Entrada: ${equipment.entry_type || "—"}`,
      icon: Package,
      color: "bg-blue-500",
    });

    // Damage detected
    if (equipment.damage_type) {
      events.push({
        type: "avaria",
        date: equipment.created_date,
        title: `Avaria Detectada: ${DAMAGE_LABELS[equipment.damage_type] || equipment.damage_type}`,
        desc: equipment.required_repair ? `Necessário: ${equipment.required_repair}` : "",
        icon: AlertTriangle,
        color: "bg-red-500",
      });
    }

    // Repair
    if (equipment.repair_date) {
      let partsDesc = "";
      if (equipment.repair_parts_used) {
        try {
          const rp = JSON.parse(equipment.repair_parts_used);
          partsDesc = rp.map(r => {
            const p = parts.find(x => x.id === r.part_id);
            return `${p?.name || "Peça"} ×${r.quantity}`;
          }).join(", ");
        } catch {}
      }
      events.push({
        type: "reparacao",
        date: equipment.repair_date,
        title: "Reparação Concluída",
        desc: [equipment.repair_notes, partsDesc ? `Peças usadas: ${partsDesc}` : ""].filter(Boolean).join(" · "),
        icon: Wrench,
        color: "bg-teal-500",
      });
    }

    // Status = saida
    if (equipment.status === "saida") {
      events.push({
        type: "saida",
        date: equipment.updated_date,
        title: "Saída — Entregue ao Campo",
        desc: `Corredor: ${equipment.corridor || "—"}`,
        icon: Truck,
        color: "bg-emerald-500",
      });
    }

    // Parts movements for this equipment
    const eqMovements = movements.filter(m => m.equipment_id === equipment.id);
    eqMovements.forEach(mv => {
      const part = parts.find(p => p.id === mv.part_id);
      events.push({
        type: "movimento",
        date: mv.date,
        title: `Consumo de Peça${mv.movement_type === "entrada" ? " (Entrada)" : ""}`,
        desc: `${part?.name || "Peça desconhecida"} (${part?.code || "—"}) — Qty: ${mv.quantity}${mv.reason ? " · " + mv.reason : ""}`,
        icon: Package,
        color: "bg-purple-500",
      });
    });

    return events.sort((a, b) => new Date(a.date) - new Date(b.date));
  }, [equipment, movements, parts]);

  if (!equipment) return null;

  const cfg = STATUS_CONFIG[equipment.status] || STATUS_CONFIG.entrada;
  const StatusIcon = cfg.icon;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Package className="w-5 h-5 text-blue-600" />
            Histórico do Selo
          </DialogTitle>
        </DialogHeader>

        {/* Seal summary */}
        <div className="bg-slate-50 rounded-xl p-4 border border-slate-100 mb-4">
          <div className="flex items-center gap-3 mb-2">
            <div className="bg-blue-100 p-2 rounded-lg">
              <Package className="w-4 h-4 text-blue-600" />
            </div>
            <div>
              <p className="font-bold text-slate-900 font-mono text-sm">{equipment.equipment_number}</p>
              <p className="text-xs text-slate-500">{equipment.name}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {equipment.seal_type && <Badge className="text-xs bg-amber-100 text-amber-700">{equipment.seal_type}</Badge>}
            {equipment.corridor && (
              <Badge className="text-xs bg-blue-100 text-blue-700">
                <MapPin className="w-3 h-3 mr-0.5" />{equipment.corridor}
              </Badge>
            )}
            <Badge className={cn("text-xs", cfg.color)}>
              <StatusIcon className="w-3 h-3 mr-0.5" />{cfg.label}
            </Badge>
            {equipment.supplier && <Badge className="text-xs bg-slate-100 text-slate-600">{equipment.supplier}</Badge>}
          </div>
        </div>

        {/* Timeline */}
        <div className="space-y-0">
          {timeline.map((event, idx) => {
            const Icon = event.icon;
            const isLast = idx === timeline.length - 1;
            return (
              <div key={idx} className="flex gap-3">
                <div className="flex flex-col items-center">
                  <div className={cn("w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 shadow-sm", event.color)}>
                    <Icon className="w-4 h-4 text-white" />
                  </div>
                  {!isLast && <div className="w-0.5 bg-slate-200 flex-1 my-1" />}
                </div>
                <div className={cn("pb-4 flex-1 min-w-0", isLast && "pb-0")}>
                  <div className="flex items-baseline gap-2">
                    <p className="text-sm font-semibold text-slate-800">{event.title}</p>
                  </div>
                  {event.date && (
                    <p className="text-xs text-slate-400 mt-0.5">
                      {(() => { try { return format(new Date(event.date), "dd 'de' MMMM yyyy, HH:mm", { locale: pt }); } catch { return event.date; } })()}
                    </p>
                  )}
                  {event.desc && <p className="text-xs text-slate-600 mt-1 leading-relaxed">{event.desc}</p>}
                </div>
              </div>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}