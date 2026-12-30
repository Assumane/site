import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, CheckCircle } from "lucide-react";
import { cn } from "@/lib/utils";

const FIELDS = [
  { key: "name",              label: "Nome da Peça / Consumível *",  type: "text",   placeholder: "Ex: Cabo de comunicação",       required: true },
  { key: "code",              label: "Código Interno / SKU *",      type: "text",   placeholder: "Ex: CAB-001",                    required: true },
  { key: "manufacturer_code", label: "Código do Fabricante",         type: "text",   placeholder: "Ex: NUC-TECH-001" },
  { key: "description",       label: "Descrição Técnica",            type: "text",   placeholder: "Descrição técnica da peça" },
  { key: "material_type",     label: "Tipo de Material",            type: "select", options: ["peca","consumivel"], labels: ["Peça","Consumível"] },
  { key: "category",          label: "Categoria",                   type: "text",   placeholder: "Ex: Electrónica" },
  { key: "subcategory",       label: "Subcategoria",                type: "text",   placeholder: "Ex: Sensores" },
  { key: "brand",             label: "Marca",                       type: "text",   placeholder: "Ex: NUCTECH" },
  { key: "model",             label: "Modelo",                      type: "text",   placeholder: "Ex: XYZ-200" },
  { key: "unit",              label: "Unidade de Medida",            type: "text",   placeholder: "un, m, kg, L..." },
  { key: "corridor",          label: "Corredor / Site *",           type: "select", options: ["Norte","Centro","Sul"],             required: true },
  { key: "location",          label: "Localização",                 type: "text",   placeholder: "Ex: Armazém A, Prateleira 3" },
  { key: "warehouse",         label: "Armazém",                     type: "text",   placeholder: "Ex: Armazém Central" },
  { key: "current_stock",     label: "Stock Físico",                 type: "number", placeholder: "0" },
  { key: "stock_reserved",    label: "Stock Reservado",              type: "number", placeholder: "0" },
  { key: "stock_in_transit",  label: "Stock em Trânsito",            type: "number", placeholder: "0" },
  { key: "min_stock",         label: "Stock Mínimo",                 type: "number", placeholder: "0" },
  { key: "max_stock",         label: "Stock Máximo",                 type: "number", placeholder: "0" },
  { key: "reorder_point",     label: "Ponto de Reposição",          type: "number", placeholder: "0" },
  { key: "lead_time_days",    label: "Lead Time (dias)",             type: "number", placeholder: "0" },
  { key: "avg_consumption",   label: "Consumo Médio Mensal",         type: "number", placeholder: "0" },
  { key: "criticality",       label: "Criticidade",                 type: "select", options: ["baixa","media","alta","critica"], labels: ["Baixa","Média","Alta","Crítica"] },
  { key: "part_status",       label: "Estado da Peça",               type: "select", options: ["activo","obsoleto","suspenso"], labels: ["Activo","Obsoleto","Suspenso"] },
  { key: "supplier",          label: "Fornecedor Principal",        type: "text",   placeholder: "Nome do fornecedor" },
  { key: "supplier_email",    label: "Email do Fornecedor",         type: "text",   placeholder: "fornecedor@empresa.com" },
  { key: "preferred_supplier",label: "Fornecedor Preferencial",     type: "text",   placeholder: "Nome do fornecedor preferencial" },
  { key: "cost",              label: "Custo Unitário (MZN)",        type: "number", placeholder: "0.00" },
  { key: "last_purchase_price",label: "Último Preço de Compra (MZN)",type: "number", placeholder: "0.00" },
  { key: "auto_rfq_enabled",  label: "Cotação Automática",          type: "select", options: ["true","false"], labels: ["Sim","Não"] },
  { key: "notes",             label: "Observações",                 type: "text",   placeholder: "Opcional" },
];

const DEFAULT = {
  name: "", code: "", manufacturer_code: "", description: "", material_type: "peca",
  category: "", subcategory: "", brand: "", model: "", unit: "un",
  corridor: "", location: "", warehouse: "",
  current_stock: 0, stock_reserved: 0, stock_in_transit: 0,
  min_stock: 0, max_stock: 0, reorder_point: 0, lead_time_days: 0, avg_consumption: 0,
  criticality: "media", part_status: "activo",
  supplier: "", supplier_email: "", preferred_supplier: "",
  cost: 0, last_purchase_price: 0, auto_rfq_enabled: "true", notes: ""
};

export default function PartForm({ part, open, onClose, onSubmit, isLoading }) {
  const [formData, setFormData] = useState({ ...DEFAULT });
  const [activeField, setActiveField] = useState(0);

  useEffect(() => {
    setFormData(part ? { ...DEFAULT, ...part } : { ...DEFAULT });
    setActiveField(0);
  }, [part, open]);

  const set = (k, v) => {
    setFormData(f => ({ ...f, [k]: v }));
    const currentIdx = FIELDS.findIndex(f => f.key === k);
    if (currentIdx < FIELDS.length - 1) {
      setTimeout(() => setActiveField(i => Math.max(i, currentIdx + 1)), 200);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit({ ...formData, auto_rfq_enabled: formData.auto_rfq_enabled !== "false" });
  };

  const filledCount = FIELDS.filter(f => formData[f.key] !== "" && formData[f.key] !== 0 && formData[f.key] !== undefined).length;
  const progress = Math.round((filledCount / FIELDS.length) * 100);

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold">
            {part ? "Editar Material/Peça" : "Nova Peça / Consumível"}
          </DialogTitle>
        </DialogHeader>

        {/* Progress */}
        <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
          <div className="h-full bg-blue-900 rounded-full transition-all duration-500" style={{ width: `${progress}%` }} />
        </div>

        <form onSubmit={handleSubmit} className="space-y-2 mt-2">
          {FIELDS.map((field, idx) => {
            const visible = part || idx <= activeField;
            const isDone = formData[field.key] !== "" && formData[field.key] !== undefined && formData[field.key] !== null;
            if (!visible) return null;
            return (
              <div
                key={field.key}
                className={cn(
                  "rounded-xl border-2 p-3.5 transition-all duration-300",
                  isDone
                    ? "border-blue-100 bg-slate-50"
                    : "border-blue-900 bg-blue-950/10 shadow-md shadow-blue-900/10"
                )}
              >
                <Label className={cn("text-xs font-semibold mb-1.5 block", isDone ? "text-slate-500" : "text-blue-900")}>
                  {field.label}
                  {isDone && <CheckCircle className="w-3 h-3 inline ml-1.5 text-emerald-500" />}
                </Label>
                {field.type === "select" ? (
                  <Select value={String(formData[field.key] || "_none")} onValueChange={v => set(field.key, v === "_none" ? "" : v)}>
                    <SelectTrigger className={cn("border-2 text-sm", isDone ? "border-blue-100" : "border-blue-800 bg-blue-900/10 text-blue-900")}>
                      <SelectValue placeholder="Seleccionar" />
                    </SelectTrigger>
                    <SelectContent>
                      {field.options.map((o, i) => (
                        <SelectItem key={o} value={o}>{field.labels ? field.labels[i] : o}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <Input
                    type={field.type}
                    step={field.key === "cost" ? "0.01" : undefined}
                    min={field.type === "number" ? "0" : undefined}
                    value={formData[field.key]}
                    onChange={e => set(field.key, field.type === "number" ? (parseFloat(e.target.value) || 0) : e.target.value)}
                    placeholder={field.placeholder}
                    required={field.required}
                    autoFocus={idx === activeField && !isDone && !part}
                    className={cn(
                      "border-2 text-sm transition-all duration-200",
                      isDone ? "border-blue-100 bg-white" : "border-blue-800 bg-blue-900/10 text-blue-900 placeholder:text-blue-400 focus:border-blue-700"
                    )}
                    style={{
                      minWidth: field.type === "number" ? "100px" : `${Math.max(160, (String(formData[field.key] || "").length) * 8 + 60)}px`,
                      maxWidth: "100%",
                      transition: "min-width 0.25s ease",
                    }}
                  />
                )}
              </div>
            );
          })}

          <div className="flex justify-end gap-3 pt-3 border-t mt-3">
            <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
            <Button type="submit" disabled={isLoading || !formData.name || !formData.code || !formData.corridor} className="bg-blue-900 hover:bg-blue-800">
              {isLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {part ? "Guardar" : "Cadastrar"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}