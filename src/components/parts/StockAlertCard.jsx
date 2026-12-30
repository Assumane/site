import { ShieldAlert, AlertCircle, AlertTriangle, MapPin, Truck, Package } from "lucide-react";
import { cn } from "@/lib/utils";

const LEVEL_CONFIG = {
  critica: {
    icon: ShieldAlert,
    band: "bg-red-600",
    cardBorder: "border-red-200",
    cardBg: "bg-red-50",
    headerText: "text-white",
    titleText: "text-red-800",
    fieldLabel: "text-red-700/80",
    fieldValue: "text-red-900",
    deficitBg: "bg-red-100",
    deficitText: "text-red-800",
    actionBg: "bg-red-600",
  },
  alta: {
    icon: AlertCircle,
    band: "bg-orange-500",
    cardBorder: "border-orange-200",
    cardBg: "bg-orange-50",
    headerText: "text-white",
    titleText: "text-orange-800",
    fieldLabel: "text-orange-700/80",
    fieldValue: "text-orange-900",
    deficitBg: "bg-orange-100",
    deficitText: "text-orange-800",
    actionBg: "bg-orange-500",
  },
  moderada: {
    icon: AlertTriangle,
    band: "bg-yellow-500",
    cardBorder: "border-yellow-200",
    cardBg: "bg-yellow-50",
    headerText: "text-white",
    titleText: "text-yellow-800",
    fieldLabel: "text-yellow-700/80",
    fieldValue: "text-yellow-900",
    deficitBg: "bg-yellow-100",
    deficitText: "text-yellow-800",
    actionBg: "bg-yellow-500",
  },
};

function Field({ label, value, accent, labelClass, valueClass }) {
  return (
    <div className="flex flex-col">
      <span className={cn("text-[10px] font-semibold uppercase tracking-wide", labelClass)}>
        {label}
      </span>
      <span className={cn("text-xs font-medium leading-tight", valueClass, accent && "font-bold")}>
        {value}
      </span>
    </div>
  );
}

/**
 * Cartão de alerta de stock profissional — SIGMA-MECTS.
 * Apresenta identificação, situação do stock, acção recomendada e assinatura
 * institucional, com código de cor por nível de gravidade.
 */
export default function StockAlertCard({ alert, compact = false, onClick }) {
  if (!alert) return null;
  const cfg = LEVEL_CONFIG[alert.level] || LEVEL_CONFIG.critica;
  const Icon = cfg.icon;
  const u = alert.unit;

  return (
    <div
      className={cn(
        "rounded-xl border overflow-hidden shadow-sm transition-shadow hover:shadow-md",
        cfg.cardBorder,
        cfg.cardBg,
        onClick && "cursor-pointer"
      )}
      onClick={onClick}
    >
      {/* Faixa de cabeçalho institucional */}
      <div className={cn("flex items-center gap-2 px-3 py-2", cfg.band)}>
        <Icon className={cn("w-4 h-4 flex-shrink-0", cfg.headerText)} />
        <p className={cn("text-xs font-bold tracking-wide", cfg.headerText)}>
          SIGMA-MECTS · ALERTA DE STOCK {alert.priorityLabel}
        </p>
      </div>

      <div className="p-3 space-y-3">
        {/* Identificação do artigo */}
        <div>
          <p className={cn("text-sm font-bold leading-tight", cfg.titleText)}>
            {alert.part.name || "—"}
          </p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-1">
            <span className={cn("text-xs", cfg.fieldValue)}>Código: {alert.part.code || "—"}</span>
            <span className={cn("flex items-center gap-1 text-xs", cfg.fieldValue)}>
              <MapPin className="w-3 h-3" /> {alert.corridor}
            </span>
            {alert.terminal !== "—" && (
              <span className={cn("flex items-center gap-1 text-xs", cfg.fieldValue)}>
                <Truck className="w-3 h-3" /> {alert.terminal}
              </span>
            )}
          </div>
        </div>

        {/* Situação do stock */}
        <div className="grid grid-cols-3 gap-2">
          <Field label="Stock actual" value={`${alert.current} ${u}`} accent labelClass={cfg.fieldLabel} valueClass={cfg.fieldValue} />
          <Field label="Stock mínimo" value={`${alert.min} ${u}`} labelClass={cfg.fieldLabel} valueClass={cfg.fieldValue} />
          <Field label="Défice" value={`${alert.deficit} ${u}`} accent labelClass={cfg.fieldLabel} valueClass={cfg.fieldValue} />
        </div>

        {/* Barra visual stock vs mínimo */}
        <div className="flex items-center gap-2">
          <div className="flex-1 h-1.5 bg-white/60 rounded-full overflow-hidden">
            <div
              className={cn("h-full rounded-full", cfg.band)}
              style={{
                width: `${alert.min > 0 ? Math.min(100, (alert.current / alert.min) * 100) : 0}%`,
              }}
            />
          </div>
          <span className={cn("text-[10px] font-semibold", cfg.fieldValue)}>
            {alert.min > 0 ? Math.round((alert.current / alert.min) * 100) : 0}%
          </span>
        </div>

        {/* Fornecedor */}
        {!compact && alert.supplier && (
          <div className={cn("flex items-center gap-1.5 text-xs", cfg.fieldValue)}>
            <Package className="w-3 h-3 flex-shrink-0" />
            <span className={cn("font-semibold", cfg.fieldLabel)}>Fornecedor:</span>
            <span className="truncate">{alert.supplier}</span>
          </div>
        )}

        {/* Acção recomendada */}
        <div className={cn("rounded-lg px-3 py-2 flex items-center gap-2", cfg.actionBg)}>
          <Icon className={cn("w-3.5 h-3.5 flex-shrink-0", cfg.headerText)} />
          <div className="min-w-0">
            <p className={cn("text-[10px] font-semibold uppercase tracking-wide", cfg.headerText)}>
              Acção necessária
            </p>
            <p className={cn("text-xs font-bold leading-tight", cfg.headerText)}>{alert.action}</p>
          </div>
        </div>

        {!compact && (
          <p className="text-[10px] text-slate-500 leading-relaxed">
            O stock disponível encontra-se abaixo do nível mínimo definido no sistema. Solicita-se
            a avaliação e a reposição prioritária do artigo, de modo a assegurar a continuidade das
            actividades de manutenção.
          </p>
        )}

        {/* Assinatura institucional */}
        <div className="pt-2 border-t border-slate-200/60">
          <p className="text-[10px] font-semibold text-slate-600">SIGMA-MECTS, SA</p>
          <p className="text-[9px] text-slate-400 italic">Sistema Integrado de Gestão e Manutenção</p>
        </div>
      </div>
    </div>
  );
}