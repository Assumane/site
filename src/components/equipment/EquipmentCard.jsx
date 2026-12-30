import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { format } from "date-fns";
import { MoreVertical, Pencil, Trash2, MapPin, Package, AlertTriangle, Clock, Wrench, QrCode, History } from "lucide-react";
import { cn } from "@/lib/utils";
import QRCodeDialog from "./QRCodeDialog";
import SealHistoryDialog from "./SealHistoryDialog";

const sealColors = {
  Granel:      "bg-amber-100 text-amber-700",
  Contentor:   "bg-blue-100 text-blue-700",
  Combustivel: "bg-red-100 text-red-700",
};
const statusConfig = {
  entrada:                  { label: "Entrada",            class: "bg-blue-100 text-blue-700" },
  saida:                    { label: "Saída",               class: "bg-emerald-100 text-emerald-700" },
  "sob-manutencao":         { label: "Manutenção",         class: "bg-amber-100 text-amber-700" },
  "danificados-totalidade": { label: "Danificado",         class: "bg-red-100 text-red-700" },
  backlog:                  { label: "Backlog",             class: "bg-orange-100 text-orange-700" },
  reparado:                 { label: "Reparado",            class: "bg-teal-100 text-teal-700" },
};
const corridorColors = {
  Norte:  "bg-blue-50 text-blue-600",
  Centro: "bg-purple-50 text-purple-600",
  Sul:    "bg-orange-50 text-orange-600",
};
const DAMAGE_LABELS = {
  "cabo-rebentado": "Cabo Rebentado",
  "falta-posicionamento-geografico": "Falta Posicionamento GPS",
  "problema-leds": "Problema LED's",
  "bateria-danificada": "Bateria Danificada",
  "ponta-fixa-movel-danificada": "Ponta Fixa/Móvel Danificada",
  "placa-simcard-danificada": "Placa SIM CARD Danificada",
  "selo-extraviado": "Selo Extraviado",
  "outro": "Outro",
};
const ENTRY_LABELS = {
  "danificacao-total": "Danificação Total",
  "backlog": "Backlog",
  "por-reparar": "Por Reparar",
};

export default function EquipmentCard({ equipment, onEdit, onDelete }) {
  const [qrOpen, setQrOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  const { data: movements = [] } = useQuery({
    queryKey: ["partMovements"],
    queryFn: () => base44.entities.PartMovement.list("-date"),
    staleTime: 60000,
  });
  const { data: parts = [] } = useQuery({
    queryKey: ["parts"],
    queryFn: () => base44.entities.Part.list(),
    staleTime: 60000,
  });

  return (
    <>
    <QRCodeDialog open={qrOpen} onClose={() => setQrOpen(false)} equipment={equipment} />
    <SealHistoryDialog open={historyOpen} onClose={() => setHistoryOpen(false)} equipment={equipment} movements={movements} parts={parts} />
    <Card className="p-5 border-0 shadow-sm hover:shadow-md transition-all duration-300 bg-white/95">
      <div className="flex items-start gap-4">
        <div className={cn("p-3 rounded-xl flex-shrink-0", sealColors[equipment.seal_type] || "bg-slate-100 text-slate-700")}>
          <Package className="w-5 h-5" />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-semibold text-slate-900">{equipment.name}</h3>
                <span className="text-xs text-slate-400 font-mono">#{equipment.equipment_number}</span>
                {equipment.supplier && (
                  <span className="text-xs bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded font-medium">{equipment.supplier}</span>
                )}
              </div>
              <div className="flex flex-wrap gap-1 mt-1.5">
                {equipment.seal_type && (
                  <Badge className={cn("text-xs", sealColors[equipment.seal_type] || "bg-slate-100")}>{equipment.seal_type}</Badge>
                )}
                {equipment.corridor && (
                  <Badge className={cn("text-xs", corridorColors[equipment.corridor] || "bg-slate-100")}>
                    <MapPin className="w-3 h-3 mr-0.5" />{equipment.corridor}
                  </Badge>
                )}
                <Badge className={cn("text-xs", statusConfig[equipment.status]?.class || "bg-slate-100")}>
                  {statusConfig[equipment.status]?.label || equipment.status}
                </Badge>
                {equipment.entry_type && (
                  <Badge className="text-xs bg-violet-100 text-violet-700">{ENTRY_LABELS[equipment.entry_type] || equipment.entry_type}</Badge>
                )}
              </div>
            </div>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-8 w-8 flex-shrink-0">
                  <MoreVertical className="w-4 h-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => setHistoryOpen(true)}><History className="w-4 h-4 mr-2" />Histórico</DropdownMenuItem>
                <DropdownMenuItem onClick={() => setQrOpen(true)}><QrCode className="w-4 h-4 mr-2" />QR Code</DropdownMenuItem>
                <DropdownMenuItem onClick={() => onEdit(equipment)}><Pencil className="w-4 h-4 mr-2" />Editar</DropdownMenuItem>
                <DropdownMenuItem onClick={() => onDelete(equipment.id)} className="text-red-600"><Trash2 className="w-4 h-4 mr-2" />Eliminar</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {/* Damage + repair info */}
          {equipment.damage_type && (
            <div className="mt-2 p-2 bg-red-50 rounded-lg flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-red-500" />
              <span className="text-xs text-red-700">Avaria: <strong>{DAMAGE_LABELS[equipment.damage_type] || equipment.damage_type}</strong></span>
            </div>
          )}

          {equipment.required_repair && (
            <div className="mt-1.5 flex items-start gap-1.5">
              <Wrench className="w-3.5 h-3.5 text-blue-400 mt-0.5 flex-shrink-0" />
              <p className="text-xs text-slate-600">Necessário: <span className="font-medium">{equipment.required_repair}</span></p>
            </div>
          )}

          {equipment.repair_notes && (
            <p className="mt-1 text-xs text-teal-700 bg-teal-50 rounded px-2 py-1">
              <Wrench className="w-3 h-3 inline mr-1" />{equipment.repair_notes}
            </p>
          )}

          {equipment.estimated_repair_time && (
            <div className="flex items-center gap-1.5 mt-1 text-xs text-slate-500">
              <Clock className="w-3.5 h-3.5" />Estimado: <strong>{equipment.estimated_repair_time} dias</strong>
            </div>
          )}
        </div>
      </div>
    </Card>
    </>
  );
}