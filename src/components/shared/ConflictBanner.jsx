import { AlertTriangle, X } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Banner shown inside edit forms when another user has modified the
 * same record. Non-blocking: the user decides how to proceed.
 *
 * @param {{ message?: string, onDismiss?: function, className?: string }} props
 */
export default function ConflictBanner({ message, onDismiss, className }) {
  if (!message) return null;
  return (
    <div
      className={cn(
        "flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2.5 text-sm text-amber-800",
        className
      )}
      role="alert"
    >
      <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0 text-amber-600" />
      <div className="flex-1 font-medium leading-snug">{message}</div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="flex-shrink-0 text-amber-600 hover:text-amber-800 transition-colors"
          aria-label="Fechar aviso"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}