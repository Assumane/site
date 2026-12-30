import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Loader2, Download, Search, Activity, Wrench } from "lucide-react";
import { getStateLabel, getStateColor } from "@/lib/sealReconciliation";
import { cn } from "@/lib/utils";
import SealReliabilityPanel from "./SealReliabilityPanel";
import SealMaintenanceDialog from "./SealMaintenanceDialog";
import { useSealMaintenanceStats, MaintenanceCountBadge } from "./SealMaintenanceSummary";

const EXIT_STATES = ["perdido", "furtado", "inutilizado", "destruido", "saida", "danificados-totalidade"];

export default function SealDetailDialog({ filter, filterLabel, onClose }) {
  const [search, setSearch] = useState("");
  const [reliabilitySeal, setReliabilitySeal] = useState(null);
  const [maintenanceSeal, setMaintenanceSeal] = useState(null);

  const { data: equipment = [], isLoading } = useQuery({
    queryKey: ["equipment"],
    queryFn: () => base44.entities.Equipment.list(),
  });

  const { data: parts = [] } = useQuery({
    queryKey: ["parts"],
    queryFn: () => base44.entities.Part.list(),
  });

  const filteredSeals = useMemo(() => {
    let result = equipment;
    if (filter === "theoretical") {
      result = result.filter(e => !EXIT_STATES.includes(e.status));
    } else if (filter === "physical") {
      result = result.filter(e => e.physical_status === "confirmado");
    } else if (filter === "sem_confirmacao") {
      result = result.filter(e => e.physical_status !== "confirmado" && !EXIT_STATES.includes(e.status));
    } else if (filter && filter !== "all") {
      result = result.filter(e => e.status === filter);
    }
    if (search.trim()) {
      const s = search.toLowerCase();
      result = result.filter(e =>
        (e.equipment_number || "").toLowerCase().includes(s) ||
        (e.qr_code || "").toLowerCase().includes(s) ||
        (e.name || "").toLowerCase().includes(s)
      );
    }
    return result;
  }, [equipment, filter, search]);

  // Agrega histórico de manutenção (entradas/reparações/custos) para todos os selos visíveis.
  const sealIds = useMemo(() => filteredSeals.map((e) => e.id), [filteredSeals]);
  const { statsBySeal } = useSealMaintenanceStats(sealIds);

  const handleExport = () => {
    const headers = ["Número", "QR Code", "Tipo", "Fabricante", "Modelo", "Corredor", "Localização", "Estado", "Confirmação Física", "Responsável", "Última Confirmação", "Lote"];
    const rows = filteredSeals.map(e => [
      e.equipment_number || "",
      e.qr_code || "",
      e.seal_type || "",
      e.supplier || "",
      e.model || "",
      e.corridor || "",
      e.current_location || e.location || "",
      getStateLabel(e.status),
      e.physical_status === "confirmado" ? "Confirmado" : "Sem Confirmação",
      e.responsible_name || "",
      e.last_physical_confirmation_date ? new Date(e.last_physical_confirmation_date).toLocaleString("pt-PT") : "",
      e.lot || "",
    ]);
    const csv = [headers, ...rows].map(r => r.map(c => `"${(c || "").toString().replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `selos_${filter || "todos"}_${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between pr-8">
            <span>{filterLabel} — {filteredSeals.length} selo(s)</span>
            <Button onClick={handleExport} size="sm" className="bg-emerald-600 hover:bg-emerald-700" disabled={filteredSeals.length === 0}>
              <Download className="w-4 h-4 mr-1.5" />Exportar CSV
            </Button>
          </DialogTitle>
        </DialogHeader>
        <div className="relative mb-3">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Filtrar por número, QR code ou nome..." className="pl-9" />
        </div>
        <div className="flex-1 overflow-y-auto border border-slate-100 rounded-lg">
          {isLoading ? (
            <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-blue-400" /></div>
          ) : filteredSeals.length === 0 ? (
            <p className="text-center py-12 text-slate-400">Nenhum selo encontrado</p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th className="text-left">Número</th>
                  <th className="text-left">QR Code</th>
                  <th className="text-left">Tipo</th>
                  <th className="text-left">Corredor</th>
                  <th className="text-left">Localização</th>
                  <th className="text-left">Estado</th>
                  <th className="text-left">Confirmação</th>
                  <th className="text-center">Entradas / Reparações</th>
                  <th className="text-right">Custo (MZN)</th>
                  <th className="text-right">Acções</th>
                </tr>
              </thead>
              <tbody>
                {filteredSeals.map(e => (
                  <tr key={e.id}>
                    <td className="font-mono font-bold text-slate-800">{e.equipment_number}</td>
                    <td className="font-mono text-xs text-slate-500">{e.qr_code || "—"}</td>
                    <td><Badge className="text-xs bg-blue-100 text-blue-700">{e.seal_type}</Badge></td>
                    <td>{e.corridor || "—"}</td>
                    <td className="text-xs">{e.current_location || e.location || "—"}</td>
                    <td><Badge className={cn("text-xs", getStateColor(e.status))}>{getStateLabel(e.status)}</Badge></td>
                    <td>
                      {e.physical_status === "confirmado"
                        ? <Badge className="text-xs bg-emerald-100 text-emerald-700">Confirmado</Badge>
                        : <Badge className="text-xs bg-amber-100 text-amber-700">Sem Confirmação</Badge>}
                    </td>
                    <td className="text-center">
                      <MaintenanceCountBadge stats={statsBySeal[e.id]} />
                    </td>
                    <td className="text-right font-semibold text-amber-700 text-xs">
                      {(statsBySeal[e.id]?.accumulatedCost || 0).toFixed(0)}
                    </td>
                    <td className="text-right whitespace-nowrap">
                      <Button size="sm" variant="ghost" className="h-7 px-2 text-blue-600 hover:bg-blue-50"
                        onClick={() => setReliabilitySeal(e)} title="Desempenho e fiabilidade">
                        <Activity className="w-3.5 h-3.5 mr-1" />Desempenho
                      </Button>
                      <Button size="sm" variant="ghost" className="h-7 px-2 text-emerald-600 hover:bg-emerald-50"
                        onClick={() => setMaintenanceSeal(e)} title="Registar manutenção">
                        <Wrench className="w-3.5 h-3.5 mr-1" />Manutenção
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {reliabilitySeal && (
          <SealReliabilityPanel equipment={reliabilitySeal} onClose={() => setReliabilitySeal(null)} />
        )}
        {maintenanceSeal && (
          <SealMaintenanceDialog
            open={!!maintenanceSeal}
            onClose={() => setMaintenanceSeal(null)}
            equipment={maintenanceSeal}
            parts={parts}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}