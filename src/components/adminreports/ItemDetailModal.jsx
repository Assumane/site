import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Building2, Wrench, Package, MapPin, Calendar, DollarSign, Tag, FileText, Cpu, Settings, User, Clock, Activity, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";

const STATUS_COLORS = {
  operacional: "bg-emerald-500/20 text-emerald-300 border-emerald-400/30",
  em_manutencao: "bg-amber-500/20 text-amber-300 border-amber-400/30",
  parcialmente_operacional: "bg-yellow-500/20 text-yellow-300 border-yellow-400/30",
  inoperacional: "bg-red-500/20 text-red-300 border-red-400/30",
  disponivel: "bg-emerald-500/20 text-emerald-300 border-emerald-400/30",
  "sob-manutencao": "bg-amber-500/20 text-amber-300 border-amber-400/30",
  danificado: "bg-red-500/20 text-red-300 border-red-400/30",
  normal: "bg-emerald-500/20 text-emerald-300 border-emerald-400/30",
  bloqueado: "bg-red-500/20 text-red-300 border-red-400/30",
  activo: "bg-emerald-500/20 text-emerald-300 border-emerald-400/30",
  obsoleto: "bg-slate-500/20 text-slate-300 border-slate-400/30",
  suspenso: "bg-amber-500/20 text-amber-300 border-amber-400/30",
};

function FieldRow({ icon: Icon, label, value, color = "cyan" }) {
  if (value === null || value === undefined || value === "") return null;
  const colorMap = {
    cyan: "text-cyan-400", emerald: "text-emerald-400", orange: "text-orange-400", red: "text-red-400", purple: "text-purple-400", slate: "text-slate-400",
  };
  return (
    <div className="flex items-start gap-3 py-2 border-b border-slate-700/30">
      <Icon className={cn("w-4 h-4 mt-0.5 flex-shrink-0", colorMap[color])} />
      <div className="flex-1 min-w-0">
        <p className="text-[10px] text-slate-500 uppercase tracking-wide">{label}</p>
        <p className="text-sm text-slate-200 mt-0.5 break-words">{value}</p>
      </div>
    </div>
  );
}

export default function ItemDetailModal({ item, type, open, onClose }) {
  if (!item) return null;

  const typeConfig = {
    cabin: { icon: Building2, label: "Cabine", color: "cyan" },
    equipment: { icon: Wrench, label: "Equipamento / Selo", color: "emerald" },
    part: { icon: Package, label: "Material / Peça", color: "orange" },
  };
  const cfg = typeConfig[type] || typeConfig.equipment;
  const statusColor = STATUS_COLORS[item.status] || STATUS_COLORS[item.part_status] || "bg-slate-500/20 text-slate-300 border-slate-400/30";
  const displayStatus = item.status || item.part_status || "—";

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl bg-[#0a0e17] border-slate-700/50 text-slate-200">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3">
            <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center bg-opacity-10", cfg.color === "cyan" ? "bg-cyan-500/10" : cfg.color === "emerald" ? "bg-emerald-500/10" : "bg-orange-500/10")}>
              <cfg.icon className={cn("w-5 h-5", cfg.color === "cyan" ? "text-cyan-400" : cfg.color === "emerald" ? "text-emerald-400" : "text-orange-400")} />
            </div>
            <div>
              <p className="text-base font-bold text-slate-100">{item.name || item.equipment_number || item.code || "Sem nome"}</p>
              <p className="text-xs text-slate-500">{cfg.label}</p>
            </div>
            <Badge className={cn("ml-auto border", statusColor)}>{displayStatus}</Badge>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-1 max-h-[60vh] overflow-y-auto pr-2">
          {type === "cabin" && (
            <>
              <FieldRow icon={Tag} label="Código" value={item.code} color="cyan" />
              <FieldRow icon={Building2} label="Terminal / Site" value={item.terminal} color="cyan" />
              <FieldRow icon={MapPin} label="Localização" value={item.location} color="cyan" />
              <FieldRow icon={Tag} label="Tipo de Cabine" value={item.type} color="cyan" />
              <FieldRow icon={MapPin} label="Corredor" value={item.corridor} color="cyan" />
              <FieldRow icon={AlertTriangle} label="Criticidade" value={item.criticality} color="red" />
              <FieldRow icon={Calendar} label="Data de Instalação (Entrada)" value={formatDate(item.install_date)} color="emerald" />
              <FieldRow icon={Calendar} label="Última Manutenção" value={formatDate(item.last_maintenance)} color="orange" />
              <FieldRow icon={Calendar} label="Próxima Manutenção" value={formatDate(item.next_maintenance)} color="orange" />
              <FieldRow icon={Calendar} label="Última Inspeção" value={formatDate(item.last_inspection_date)} color="orange" />
              <FieldRow icon={Activity} label="Índice de Condição" value={item.condition_index != null ? `${item.condition_index}/100` : ""} color="emerald" />
              <FieldRow icon={Activity} label="Etiqueta de Condição" value={item.condition_label} color="emerald" />
              <FieldRow icon={User} label="Responsável" value={item.responsible_name} color="purple" />
              <FieldRow icon={DollarSign} label="Custos Acumulados" value={item.accumulated_cost ? `${item.accumulated_cost.toLocaleString("pt-PT")} MZN` : ""} color="orange" />
              <FieldRow icon={FileText} label="Descrição" value={item.description} color="slate" />
              <FieldRow icon={FileText} label="Observações" value={item.notes} color="slate" />
              <FieldRow icon={Clock} label="Registado em" value={formatDateTime(item.created_date)} color="slate" />
              <FieldRow icon={Clock} label="Actualizado em" value={formatDateTime(item.updated_date)} color="slate" />
            </>
          )}

          {type === "equipment" && (
            <>
              <FieldRow icon={Tag} label="Número do Equipamento" value={item.equipment_number} color="emerald" />
              <FieldRow icon={Cpu} label="QR Code" value={item.qr_code} color="emerald" />
              <FieldRow icon={Tag} label="Referência de Reparação (RR)" value={item.rr} color="emerald" />
              <FieldRow icon={Tag} label="Tipo de Selo" value={item.seal_type} color="emerald" />
              <FieldRow icon={Tag} label="Fabricante" value={item.supplier} color="emerald" />
              <FieldRow icon={Cpu} label="Modelo" value={item.model} color="emerald" />
              <FieldRow icon={Cpu} label="Número de Série" value={item.serial_number} color="emerald" />
              <FieldRow icon={MapPin} label="Corredor" value={item.corridor} color="cyan" />
              <FieldRow icon={MapPin} label="Localização Actual" value={item.current_location || item.location} color="cyan" />
              <FieldRow icon={Calendar} label="Data de Entrada" value={formatDate(item.entry_date)} color="emerald" />
              <FieldRow icon={Calendar} label="Data de Aquisição" value={formatDate(item.purchase_date)} color="emerald" />
              <FieldRow icon={Calendar} label="Validade da Garantia" value={formatDate(item.warranty_expiry)} color="orange" />
              <FieldRow icon={Calendar} label="Última Manutenção" value={formatDate(item.last_maintenance)} color="orange" />
              <FieldRow icon={Calendar} label="Próxima Manutenção" value={formatDate(item.next_maintenance)} color="orange" />
              <FieldRow icon={Calendar} label="Data de Reparação" value={formatDate(item.repair_date)} color="orange" />
              <FieldRow icon={Activity} label="Estado de Inventário" value={item.inventory_status} color="emerald" />
              <FieldRow icon={Activity} label="Estado Físico" value={item.physical_status} color="emerald" />
              <FieldRow icon={Activity} label="Estado Secundário" value={item.secondary_status} color="emerald" />
              <FieldRow icon={AlertTriangle} label="Tipo de Avaria" value={item.damage_type} color="red" />
              <FieldRow icon={FileText} label="Reparação Necessária" value={item.required_repair} color="slate" />
              <FieldRow icon={FileText} label="Notas de Reparação" value={item.repair_notes} color="slate" />
              <FieldRow icon={User} label="Técnico Responsável" value={item.responsible_name} color="purple" />
              <FieldRow icon={Clock} label="Última Confirmação Física" value={formatDateTime(item.last_physical_confirmation_date)} color="slate" />
              <FieldRow icon={Clock} label="Última Validação de Inventário" value={formatDateTime(item.last_inventory_validation)} color="slate" />
              <FieldRow icon={FileText} label="Observações" value={item.notes} color="slate" />
              <FieldRow icon={Clock} label="Registado em" value={formatDateTime(item.created_date)} color="slate" />
              <FieldRow icon={Clock} label="Actualizado em" value={formatDateTime(item.updated_date)} color="slate" />
            </>
          )}

          {type === "part" && (
            <>
              <FieldRow icon={Tag} label="Código / SKU" value={item.code} color="orange" />
              <FieldRow icon={Tag} label="Código do Fabricante" value={item.manufacturer_code} color="orange" />
              <FieldRow icon={Package} label="Tipo de Material" value={item.material_type} color="orange" />
              <FieldRow icon={Tag} label="Categoria" value={item.category} color="orange" />
              <FieldRow icon={Tag} label="Subcategoria" value={item.subcategory} color="orange" />
              <FieldRow icon={Cpu} label="Marca" value={item.brand} color="orange" />
              <FieldRow icon={Cpu} label="Modelo" value={item.model} color="orange" />
              <FieldRow icon={Package} label="Unidade" value={item.unit} color="orange" />
              <FieldRow icon={MapPin} label="Localização / Armazém" value={`${item.location || "—"}${item.warehouse ? " · " + item.warehouse : ""}`} color="cyan" />
              <FieldRow icon={MapPin} label="Corredor" value={item.corridor} color="cyan" />
              <FieldRow icon={Activity} label="Stock Actual" value={item.current_stock} color="emerald" />
              <FieldRow icon={Activity} label="Stock Reservado" value={item.stock_reserved} color="amber" />
              <FieldRow icon={Activity} label="Stock em Trânsito" value={item.stock_in_transit} color="cyan" />
              <FieldRow icon={AlertTriangle} label="Stock Mínimo" value={item.min_stock} color="red" />
              <FieldRow icon={Activity} label="Stock Máximo" value={item.max_stock} color="emerald" />
              <FieldRow icon={AlertTriangle} label="Ponto de Reposição" value={item.reorder_point} color="red" />
              <FieldRow icon={AlertTriangle} label="Reposição Recomendada" value={item.recommended_replenishment} color="orange" />
              <FieldRow icon={Clock} label="Lead Time (dias)" value={item.lead_time_days} color="slate" />
              <FieldRow icon={DollarSign} label="Custo Unitário (MZN)" value={item.cost} color="orange" />
              <FieldRow icon={DollarSign} label="Último Preço de Compra" value={item.last_purchase_price} color="orange" />
              <FieldRow icon={DollarSign} label="Preço Médio Ponderado" value={item.avg_price} color="orange" />
              <FieldRow icon={DollarSign} label="Custo Total Acumulado" value={item.total_cost_accumulated} color="orange" />
              <FieldRow icon={AlertTriangle} label="Criticidade" value={item.criticality} color="red" />
              <FieldRow icon={AlertTriangle} label="Prioridade de Reposição" value={item.replenishment_priority} color="red" />
              <FieldRow icon={User} label="Fornecedor Principal" value={item.supplier} color="purple" />
              <FieldRow icon={User} label="Fornecedor Preferencial" value={item.preferred_supplier} color="purple" />
              <FieldRow icon={Calendar} label="Data da Última Compra" value={formatDate(item.last_purchase_date)} color="emerald" />
              <FieldRow icon={Calendar} label="Data da Última Utilização" value={formatDate(item.last_usage_date)} color="emerald" />
              <FieldRow icon={Activity} label="Consumo Médio Mensal" value={item.avg_consumption} color="cyan" />
              <FieldRow icon={FileText} label="Descrição Técnica" value={item.description} color="slate" />
              <FieldRow icon={FileText} label="Observações" value={item.notes} color="slate" />
              <FieldRow icon={Clock} label="Registado em" value={formatDateTime(item.created_date)} color="slate" />
              <FieldRow icon={Clock} label="Actualizado em" value={formatDateTime(item.updated_date)} color="slate" />
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function formatDate(d) {
  if (!d) return "";
  try {
    const dt = typeof d === "string" ? new Date(d) : d;
    if (isNaN(dt)) return String(d);
    return dt.toLocaleDateString("pt-PT", { year: "numeric", month: "2-digit", day: "2-digit" });
  } catch { return String(d); }
}

function formatDateTime(d) {
  if (!d) return "";
  try {
    const dt = typeof d === "string" ? new Date(d) : d;
    if (isNaN(dt)) return String(d);
    return dt.toLocaleString("pt-PT", { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
  } catch { return String(d); }
}