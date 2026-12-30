/**
 * StepForm — componente reutilizável para formulários progressivos
 * Estilo: fundo cinza claro, cartão com borda azul activa, barra de progresso azul
 */
import { cn } from "@/lib/utils";
import { CheckCircle } from "lucide-react";

export function StepFormWrapper({ children, title, icon: Icon, progress, fieldsDone, fieldsTotal }) {
  return (
    <div className="space-y-4">
      {/* Progress bar */}
      <div className="space-y-1">
        <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden">
          <div
            className="h-full bg-blue-600 rounded-full transition-all duration-500"
            style={{ width: `${progress}%` }}
          />
        </div>
        <p className="text-xs text-slate-400 text-right">{fieldsDone}/{fieldsTotal} campos</p>
      </div>
      {children}
    </div>
  );
}

export function StepField({ label, required, visible, filled, children }) {
  if (!visible) return null;
  return (
    <div className={cn(
      "rounded-xl border-2 p-4 transition-all duration-300",
      filled
        ? "border-blue-300 bg-blue-50/60"
        : "border-blue-700 bg-slate-100 shadow-sm"
    )}>
      <div className="flex items-center gap-1.5 mb-2">
        <span className={cn(
          "text-sm font-semibold",
          filled ? "text-blue-600" : "text-slate-700"
        )}>
          {label}{required && " *"}
        </span>
        {filled && <CheckCircle className="w-3.5 h-3.5 text-emerald-500" />}
      </div>
      {children}
    </div>
  );
}

// Estilos para inputs dentro do StepField
export const stepInputClass = (filled) => cn(
  "border-2 font-medium transition-all text-sm w-full",
  filled
    ? "border-blue-200 bg-white"
    : "border-blue-500 bg-white placeholder:text-blue-400 focus:border-blue-700"
);

export const stepSelectTriggerClass = (filled) => cn(
  "border-2 font-medium transition-all",
  filled ? "border-blue-200 bg-white" : "border-blue-500 bg-white focus:border-blue-700"
);