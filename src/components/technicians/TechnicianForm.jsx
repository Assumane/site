import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Loader2, CheckCircle } from "lucide-react";
import { cn } from "@/lib/utils";

const DEFAULT = {
  name: "", training_area: "", corridor: "", corporate_email: "",
  phone: "", supervisor_id: "", status: "available",
  hire_date: "", id_number: "", notes: "",
};

const FIELDS = [
  { key: "name",           label: "Nome do Técnico *",           type: "text",   placeholder: "Nome completo",            required: true },
  { key: "training_area",  label: "Área de Formação",            type: "text",   placeholder: "Electrónica, Mecânica..." },
  { key: "corridor",       label: "Corredor *",                  type: "select", options: ["Norte","Centro","Sul"],        required: true },
  { key: "corporate_email",label: "Email Corporativo",           type: "email",  placeholder: "nome@empresa.com" },
  { key: "phone",          label: "Telefone",                    type: "text",   placeholder: "+258 8X XXX XXXX" },
  { key: "status",         label: "Estado Actual",               type: "select", options: ["available","busy","off_duty"], labels: ["Disponível","Ocupado","Folga"] },
  { key: "hire_date",      label: "Data de Admissão",            type: "date" },
  { key: "id_number",      label: "Nº de Identificação / BI",    type: "text",   placeholder: "XXXXXXXXXX" },
  { key: "notes",          label: "Observações",                 type: "text",   placeholder: "Notas adicionais" },
];

export default function TechnicianForm({ open, onOpenChange, onSubmit, initialData, isLoading, allTechnicians = [] }) {
  const [formData, setFormData] = useState({ ...DEFAULT });
  const [activeField, setActiveField] = useState(0);

  useEffect(() => {
    setFormData(initialData ? { ...DEFAULT, ...initialData } : { ...DEFAULT });
    setActiveField(0);
  }, [initialData, open]);

  const set = (k, v) => {
    setFormData(f => ({ ...f, [k]: v }));
    const currentIdx = FIELDS.findIndex(f => f.key === k);
    if (currentIdx < FIELDS.length - 1) {
      setTimeout(() => setActiveField(i => Math.max(i, currentIdx + 1)), 200);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const normalized = {
      ...formData,
      corporate_email: (formData.corporate_email || "").trim().toLowerCase(),
    };
    onSubmit(normalized);
  };

  const filledCount = FIELDS.filter(f => formData[f.key]).length;
  const progress = Math.round((filledCount / FIELDS.length) * 100);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold">
            {initialData?.id ? "Editar Técnico" : "Novo Técnico"}
          </DialogTitle>
        </DialogHeader>

        {/* Progress */}
        <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
          <div className="h-full bg-blue-900 rounded-full transition-all duration-500" style={{ width: `${progress}%` }} />
        </div>

        <form onSubmit={handleSubmit} className="space-y-2 mt-2">
          {FIELDS.map((field, idx) => {
            const visible = initialData?.id || idx <= activeField;
            const isDone = !!formData[field.key];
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
                  <Select value={formData[field.key] || "_none"} onValueChange={v => set(field.key, v === "_none" ? "" : v)}>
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
                    type={field.type || "text"}
                    value={formData[field.key]}
                    onChange={e => set(field.key, e.target.value)}
                    placeholder={field.placeholder}
                    required={field.required}
                    autoFocus={idx === activeField && !isDone && !initialData?.id}
                    className={cn(
                      "border-2 text-sm transition-all duration-200",
                      isDone ? "border-blue-100 bg-white" : "border-blue-800 bg-blue-900/10 text-blue-900 placeholder:text-blue-400 focus:border-blue-700"
                    )}
                    style={{
                      minWidth: `${Math.max(160, (formData[field.key]?.length || 0) * 8 + 60)}px`,
                      maxWidth: "100%",
                      transition: "min-width 0.25s ease",
                    }}
                  />
                )}
              </div>
            );
          })}

          <div className="flex justify-end gap-3 pt-3 border-t mt-3">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" disabled={isLoading || !formData.name || !formData.corridor} className="bg-blue-900 hover:bg-blue-800">
              {isLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {initialData?.id ? "Guardar" : "Registar"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}