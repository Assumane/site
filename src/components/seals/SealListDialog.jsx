import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Package, Factory, MapPin, Clock, User, Ghost, CheckCircle, AlertTriangle, XCircle, Copy, ScanLine, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  calculateDaysSinceValidation, getInventoryStatus, getAlertLevel,
  INVENTORY_STATUS, INVENTORY_STATUS_META, ALERT_LEVEL_META,
  formatValidationDate,
} from "@/lib/sealInventory";

const FILTERS = {
  total: { label: "Total de Selos", filter: () => true },
  confirmados: { label: "Selos Confirmados", filter: s => s._invStatus === INVENTORY_STATUS.CONFIRMADO },
  pendentes: { label: "Selos Pendentes", filter: s => s._invStatus === INVENTORY_STATUS.PENDENTE },
  semValidacao: { label: "Selos Pendentes que Aguardam Confirmação", filter: s => s._invStatus === INVENTORY_STATUS.PENDENTE },
  alerta75: { label: "Próximos de 90 dias", filter: s => s._alertLevel === "75" },
  alerta60: { label: "Alerta 60 dias", filter: s => s._alertLevel === "60" },
  alerta90: { label: "Selos Pendentes (90+ dias)", filter: s => s._alertLevel === "90" },
  fantasma: { label: "Selos Pendentes (90+ dias)", filter: s => s._alertLevel === "90" },
  validacoesDiarias: { label: "Validações Diárias", filter: () => false, isValidation: true, vFilter: v => v.inventory_type === "diario" },
  validacoesGerais: { label: "Validações Gerais", filter: () => false, isValidation: true, vFilter: v => v.inventory_type === "geral" },
  qrNaoCadastrados: { label: "QR Não Cadastrados", filter: () => false, isValidation: true, vFilter: v => v.result === "NAO_ENCONTRADO" },
  duplicados: { label: "Duplicados", filter: () => false, isValidation: true, vFilter: v => v.result === "DUPLICADO" },
};

export default function SealListDialog({ open, onOpenChange, filterKey, customTitle, customSeals }) {
  const { data: equipment = [] } = useQuery({
    queryKey: ["equipment"],
    queryFn: () => base44.entities.Equipment.list(),
    enabled: open && !customSeals,
  });
  const { data: validations = [] } = useQuery({
    queryKey: ["sealValidations"],
    queryFn: () => base44.entities.SealValidation.list("-validation_date", 500),
    enabled: open && FILTERS[filterKey]?.isValidation,
  });

  const config = FILTERS[filterKey];
  const title = customTitle || config?.label || "Selos";

  const seals = useMemo(() => {
    if (customSeals) return customSeals;
    return equipment
      .map(e => ({
        ...e,
        _invStatus: getInventoryStatus(e),
        _alertLevel: getAlertLevel(e),
        _daysSince: calculateDaysSinceValidation(e),
        _lastValidation: e.last_inventory_validation || e.last_physical_confirmation_date,
      }))
      .filter(s => config?.filter(s))
      .sort((a, b) => b._daysSince - a._daysSince);
  }, [equipment, config, customSeals]);

  const filteredValidations = useMemo(() => {
    if (!config?.isValidation) return [];
    return (validations || []).filter(v => config.vFilter(v));
  }, [validations, config]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[85vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {title}
            <Badge className="ml-2 bg-slate-200 text-slate-700">
              {config?.isValidation ? filteredValidations.length : seals.length}
            </Badge>
          </DialogTitle>
        </DialogHeader>

        <div className="overflow-y-auto flex-1 -mx-1 px-1">
          {config?.isValidation ? (
            filteredValidations.length === 0 ? (
              <p className="text-center py-8 text-slate-400 text-sm">Nenhum registo encontrado.</p>
            ) : (
              <div className="space-y-2">
                {filteredValidations.map((v, i) => (
                  <div key={v.id || i} className="flex items-center gap-3 p-3 rounded-lg bg-slate-50 hover:bg-slate-100">
                    {v.result === "FANTASMA_RECONFIRMADO" ? <Ghost className="w-4 h-4 text-purple-600 flex-shrink-0" />
                      : v.result === "DUPLICADO" ? <Copy className="w-4 h-4 text-cyan-600 flex-shrink-0" />
                      : v.result === "NAO_ENCONTRADO" ? <XCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
                      : <CheckCircle className="w-4 h-4 text-emerald-600 flex-shrink-0" />}
                    <div className="flex-1 min-w-0">
                      <span className="font-mono font-bold text-slate-800 text-sm">{v.seal_number}</span>
                      <span className="ml-2 text-xs text-slate-500">{v.user_name} · {v.location || "—"}</span>
                    </div>
                    <div className="text-right text-xs text-slate-400">
                      <p>{formatValidationDate(v.validation_date)}</p>
                      <p>{v.inventory_type === "diario" ? "Diário" : "Geral"}</p>
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : seals.length === 0 ? (
            <p className="text-center py-8 text-slate-400 text-sm">Nenhum selo encontrado.</p>
          ) : (
            <div className="space-y-2">
              {seals.map(s => {
                const statusMeta = INVENTORY_STATUS_META[s._invStatus];
                const alertMeta = ALERT_LEVEL_META[s._alertLevel];
                return (
                  <div key={s.id} className="p-3 rounded-lg bg-slate-50 hover:bg-slate-100">
                    <div className="flex items-start gap-3">
                      <div className={cn("w-2.5 h-2.5 rounded-full mt-1.5 flex-shrink-0", statusMeta?.dot)} />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono font-bold text-slate-800 text-sm">{s.equipment_number}</span>
                          <Badge className={cn("text-xs", statusMeta?.bg, statusMeta?.text)}>{statusMeta?.label}</Badge>
                          {s._alertLevel !== "none" && (
                            <Badge className={cn("text-xs", alertMeta?.bg, alertMeta?.text)}>{alertMeta?.label}</Badge>
                          )}
                        </div>
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-1.5 mt-1.5 text-xs text-slate-500">
                          <div className="flex items-center gap-1"><Package className="w-3 h-3" />{s.seal_type || "—"}</div>
                          <div className="flex items-center gap-1"><Factory className="w-3 h-3" />{s.supplier || "—"}</div>
                          <div className="flex items-center gap-1"><MapPin className="w-3 h-3" />{s.corridor || "—"}</div>
                          <div className="flex items-center gap-1"><Clock className="w-3 h-3" />{s._daysSince} dias</div>
                          <div className="flex items-center gap-1"><Clock className="w-3 h-3" />{formatValidationDate(s._lastValidation)}</div>
                          <div className="flex items-center gap-1"><User className="w-3 h-3" />{s.last_validation_user || s.confirmed_by || "—"}</div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}