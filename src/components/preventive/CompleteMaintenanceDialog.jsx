import { useState, useEffect, useMemo } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, CheckCircle2, AlertTriangle, ClipboardCheck } from "lucide-react";
import { cn } from "@/lib/utils";

const DEFAULT_CHECKLIST = [
  "Inspeção visual do equipamento",
  "Verificação do funcionamento",
  "Limpeza e lubrificação",
  "Verificação de segurança",
  "Teste final de operação",
];

/**
 * Diálogo de conclusão de manutenção preventiva.
 * - Apresenta checklist obrigatório (cada item deve ser marcado)
 * - Observações finais
 * - Validação antes de permitir conclusão
 * - Estado "Processando..." durante o submit
 */
export default function CompleteMaintenanceDialog({
  open,
  onOpenChange,
  plan,
  equipmentName,
  technicianName,
  onComplete,
  isLoading,
}) {
  const [checklist, setChecklist] = useState([]);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (open && plan) {
      // Build checklist: use existing plan.checklist if present, else derive from description, else defaults
      let items = [];
      if (plan.checklist) {
        try {
          const parsed = JSON.parse(plan.checklist);
          if (Array.isArray(parsed) && parsed.length > 0) {
            items = parsed.map((it) => ({
              item: it.item || it.label || "",
              status: it.status || "",
            }));
          }
        } catch {}
      }
      if (items.length === 0 && plan.description) {
        const descItems = plan.description
          .split("\n")
          .map((l) => l.trim())
          .filter((l) => l.length > 0 && l.length < 120);
        if (descItems.length >= 2) {
          items = descItems.map((d) => ({ item: d, status: "" }));
        }
      }
      if (items.length === 0) {
        items = DEFAULT_CHECKLIST.map((d) => ({ item: d, status: "" }));
      }
      setChecklist(items);
      setNotes(plan.completion_notes || "");
      setError("");
    }
  }, [open, plan]);

  const pendingItems = useMemo(
    () => checklist.filter((it) => !it.status).length,
    [checklist]
  );

  const setItemStatus = (idx, status) => {
    setChecklist((prev) =>
      prev.map((it, i) => (i === idx ? { ...it, status: it.status === status ? "" : status } : it))
    );
  };

  const handleSubmit = () => {
    setError("");
    if (pendingItems > 0) {
      setError(`Existem ${pendingItems} item(ns) do checklist por preencher. Marque todos os itens antes de concluir.`);
      return;
    }
    if (!plan?.id) {
      setError("Plano inválido. Não foi possível concluir a manutenção.");
      return;
    }
    onComplete({
      checklist: JSON.stringify(checklist),
      completion_notes: notes,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-slate-800">
            <ClipboardCheck className="w-5 h-5 text-emerald-600" />
            Concluir Manutenção Preventiva
          </DialogTitle>
        </DialogHeader>

        {/* Plan summary */}
        <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 space-y-1">
          <p className="text-sm font-semibold text-slate-800">{plan?.title}</p>
          <p className="text-xs text-slate-500">Equipamento: <strong>{equipmentName || "—"}</strong></p>
          {technicianName && (
            <p className="text-xs text-slate-500">Técnico: <strong>{technicianName}</strong></p>
          )}
        </div>

        {/* Checklist */}
        <div className="space-y-2">
          <Label className="text-sm font-semibold flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            Checklist de Execução *
          </Label>
          <p className="text-xs text-slate-500">
            Marque cada item como Conforme, Não Conforme ou N/A. Todos os itens devem ser preenchidos.
          </p>
          <div className="space-y-2">
            {checklist.map((it, idx) => (
              <div key={idx} className="rounded-lg border border-slate-200 p-2.5">
                <p className="text-sm text-slate-700 mb-1.5">{it.item}</p>
                <div className="flex gap-1.5">
                  {[
                    { val: "ok", label: "Conforme", color: "emerald" },
                    { val: "falha", label: "Não Conforme", color: "red" },
                    { val: "na", label: "N/A", color: "slate" },
                  ].map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => setItemStatus(idx, opt.val)}
                      className={cn(
                        "px-2.5 py-1 rounded-md text-xs font-medium transition-all border",
                        it.status === opt.val
                          ? opt.color === "emerald"
                            ? "bg-emerald-500 text-white border-emerald-500"
                            : opt.color === "red"
                              ? "bg-red-500 text-white border-red-500"
                              : "bg-slate-500 text-white border-slate-500"
                          : "bg-white text-slate-500 border-slate-200 hover:border-slate-300"
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
          {pendingItems > 0 && (
            <p className="text-xs text-amber-600 flex items-center gap-1 mt-1">
              <AlertTriangle className="w-3.5 h-3.5" />
              {pendingItems} item(ns) por preencher
            </p>
          )}
        </div>

        {/* Final observations */}
        <div className="space-y-1.5">
          <Label className="text-sm font-semibold">Observações Finais</Label>
          <Textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Registre observações sobre a execução da manutenção..."
            rows={3}
          />
        </div>

        {/* Error */}
        {error && (
          <div className="rounded-lg bg-red-50 border border-red-200 p-3 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-red-500 flex-shrink-0 mt-0.5" />
            <p className="text-sm text-red-700">{error}</p>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isLoading}>
            Cancelar
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={isLoading || pendingItems > 0}
            className="bg-emerald-600 hover:bg-emerald-700 text-white"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Processando...
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4 mr-2" />
                Confirmar Conclusão
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}