import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  CheckCircle2, AlertCircle, Wrench, History, MapPin,
  Package, Building2, ScanLine, Search, ArrowRight,
} from "lucide-react";
import { createPageUrl } from "@/utils";
import { base44 } from "@/api/base44Client";

const TYPE_META = {
  seal: { label: "Selo", icon: ScanLine, color: "text-blue-600", page: "Equipment" },
  cabin: { label: "Cabine", icon: Building2, color: "text-purple-600", page: "CabinManagement" },
  part: { label: "Peça / Componente", icon: Package, color: "text-emerald-600", page: "Parts" },
  unknown: { label: "Não identificado", icon: AlertCircle, color: "text-red-600", page: null },
};

export default function SmartScanResult({ result, user, onClose, onNavigate }) {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const meta = TYPE_META[result.type] || TYPE_META.unknown;

  // Determinar permissões de técnico
  const isTechnician = user?.role === "tecnico";
  const canEdit = !isTechnician;

  const go = (page) => {
    onNavigate(page);
  };

  // Registar reparação rápida (selos)
  const [repairOpen, setRepairOpen] = useState(false);

  if (result.type === "unknown") {
    return (
      <div className="px-4 py-6 space-y-4">
        <div className="flex flex-col items-center text-center gap-3 py-4">
          <AlertCircle className="h-12 w-12 text-red-500" />
          <div>
            <p className="font-semibold text-slate-900">Código não reconhecido</p>
            <p className="text-sm text-slate-500 mt-1 break-all">"{result.code}"</p>
            <p className="text-xs text-slate-400 mt-2 max-w-xs">
              Este código não corresponde a nenhum selo, cabine ou peça registada.
              Verifique o código ou contacte o administrador.
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" className="flex-1" onClick={() => go("Equipment")}>
            <Search className="w-4 h-4 mr-2" />Pesquisar selos
          </Button>
          <Button className="flex-1" onClick={onClose}>
            <ScanLine className="w-4 h-4 mr-2" />Novo scan
          </Button>
        </div>
      </div>
    );
  }

  const record = result.record;
  const title =
    result.type === "seal" ? record.name || record.equipment_number :
    result.type === "cabin" ? record.name || record.code :
    result.type === "part" ? record.name || record.code :
    result.code;

  const subtitle =
    result.type === "seal" ? `Nº ${record.equipment_number || "-"}` :
    result.type === "cabin" ? `Código ${record.code || "-"}` :
    result.type === "part" ? `Código ${record.code || "-"}` :
    "";

  return (
    <div className="px-4 py-4 space-y-4">
      {/* Cabeçalho do resultado */}
      <div className="flex items-start gap-3 rounded-xl border border-border bg-card p-4">
        <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 ${meta.color}`}>
          <meta.icon className="h-6 w-6" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            <span className="text-xs font-semibold uppercase tracking-wide text-emerald-600">Identificado</span>
          </div>
          <p className="mt-1 truncate font-bold text-slate-900">{title}</p>
          {subtitle && <p className="truncate text-sm text-slate-500">{subtitle}</p>}
        </div>
      </div>

      {/* Detalhes do registo */}
      {result.type === "seal" && <SealDetails record={record} />}
      {result.type === "cabin" && <CabinDetails record={record} />}
      {result.type === "part" && <PartDetails record={record} />}

      {/* Acções contextuais */}
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Operações disponíveis</p>

        {result.type === "seal" && (
          <>
            <ActionButton icon={ArrowRight} label="Consultar detalhes e estado" onClick={() => go("Equipment")} />
            <ActionButton icon={History} label="Histórico de intervenções" onClick={() => go("Equipment")} />
            {canEdit && (
              <ActionButton icon={Wrench} label="Registar reparação" onClick={() => go("Equipment")} />
            )}
            <ActionButton icon={Package} label="Peças e custos" onClick={() => go("Equipment")} />
          </>
        )}

        {result.type === "cabin" && (
          <>
            <ActionButton icon={ArrowRight} label="Consultar detalhes e estado" onClick={() => go("CabinManagement")} />
            <ActionButton icon={History} label="Histórico de inspecções" onClick={() => go("CabinManagement")} />
            {canEdit && (
              <ActionButton icon={Wrench} label="Registar inspecção" onClick={() => go("CabinManagement")} />
            )}
            <ActionButton icon={MapPin} label="Localização e terminal" onClick={() => go("CabinManagement")} />
          </>
        )}

        {result.type === "part" && (
          <>
            <ActionButton icon={ArrowRight} label="Consultar detalhes e stock" onClick={() => go("Parts")} />
            <ActionButton icon={History} label="Histórico de movimentações" onClick={() => go("Parts")} />
          </>
        )}
      </div>

      {/* Nota de permissão para técnicos */}
      {isTechnician && result.type === "seal" && (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-700">
          Como técnico, pode consultar detalhes e registar reparações. Alterações de estado e transferências
          requerem permissão de gestor ou administrador.
        </p>
      )}

      <Button variant="outline" className="w-full" onClick={onClose}>
        <ScanLine className="w-4 h-4 mr-2" />Novo scan
      </Button>
    </div>
  );
}

function ActionButton({ icon: Icon, label, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-lg border border-border bg-card px-4 py-3 text-sm font-medium text-slate-700 transition hover:bg-accent"
    >
      <Icon className="h-4 w-4 shrink-0 text-primary" />
      <span className="flex-1 text-left">{label}</span>
      <ArrowRight className="h-4 w-4 text-slate-400" />
    </button>
  );
}

function SealDetails({ record }) {
  return (
    <div className="grid grid-cols-2 gap-2 rounded-xl border border-border bg-slate-50 p-3 text-xs">
      <DetailItem label="Tipo" value={record.seal_type} />
      <DetailItem label="Fabricante" value={record.supplier} />
      <DetailItem label="Corredor" value={record.corridor} />
      <DetailItem label="Estado" value={record.status} />
    </div>
  );
}

function CabinDetails({ record }) {
  return (
    <div className="grid grid-cols-2 gap-2 rounded-xl border border-border bg-slate-50 p-3 text-xs">
      <DetailItem label="Terminal" value={record.terminal} />
      <DetailItem label="Tipo" value={record.type} />
      <DetailItem label="Corredor" value={record.corridor} />
      <DetailItem label="Estado" value={record.status} />
    </div>
  );
}

function PartDetails({ record }) {
  return (
    <div className="grid grid-cols-2 gap-2 rounded-xl border border-border bg-slate-50 p-3 text-xs">
      <DetailItem label="Categoria" value={record.category} />
      <DetailItem label="Stock" value={`${record.current_stock ?? 0} ${record.unit || "un"}`} />
      <DetailItem label="Corredor" value={record.corridor} />
      <DetailItem label="Estado" value={record.part_status} />
    </div>
  );
}

function DetailItem({ label, value }) {
  return (
    <div>
      <p className="text-slate-400">{label}</p>
      <p className="font-medium text-slate-700 capitalize">{value || "-"}</p>
    </div>
  );
}