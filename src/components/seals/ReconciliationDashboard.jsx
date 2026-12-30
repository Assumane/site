import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Loader2, Package, CheckCircle, AlertCircle, MapPin, TrendingUp, Activity, Download } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  calculateTheoreticalBalance, calculatePhysicalBalance, calculateDivergence,
  calculateReliability, getDivergenceColor, getReliabilityColor, countByState, SEAL_STATES, getStateLabel, getStateColor
} from "@/lib/sealReconciliation";
import SealDetailDialog from "@/components/seals/SealDetailDialog";
import StateStatistics from "@/components/seals/StateStatistics";

const EXIT_STATES = ["perdido", "furtado", "inutilizado", "destruido", "saida", "danificados-totalidade"];

export default function ReconciliationDashboard() {
  const [detailFilter, setDetailFilter] = useState(null);
  const [detailLabel, setDetailLabel] = useState("");

  const { data: equipment = [], isLoading } = useQuery({
    queryKey: ["equipment"],
    queryFn: () => base44.entities.Equipment.list("-created_date"),
  });
  const { data: locations = [] } = useQuery({
    queryKey: ["sealLocations"],
    queryFn: () => base44.entities.SealLocation.list(),
  });

  const openDetail = (filter, label) => {
    setDetailFilter(filter);
    setDetailLabel(label);
  };

  const handleExportAll = () => {
    const headers = ["Número", "QR Code", "Tipo", "Fabricante", "Modelo", "Corredor", "Localização", "Estado", "Confirmação Física", "Responsável", "Última Confirmação", "Lote"];
    const rows = equipment.map(e => [
      e.equipment_number || "", e.qr_code || "", e.seal_type || "", e.supplier || "", e.model || "",
      e.corridor || "", e.current_location || e.location || "", getStateLabel(e.status),
      e.physical_status === "confirmado" ? "Confirmado" : "Sem Confirmação",
      e.responsible_name || "", e.last_physical_confirmation_date ? new Date(e.last_physical_confirmation_date).toLocaleString("pt-PT") : "", e.lot || "",
    ]);
    const csv = [headers, ...rows].map(r => r.map(c => `"${(c || "").toString().replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `selos_completo_${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (isLoading) {
    return <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-blue-400" /></div>;
  }

  const totalRegisted = equipment.length;
  const theoretical = calculateTheoreticalBalance(equipment);
  const physical = calculatePhysicalBalance(equipment);
  const divergence = calculateDivergence(physical, theoretical);
  const reliability = calculateReliability(physical, theoretical);
  const semConfirmacao = equipment.filter(e => e.physical_status !== "confirmado" && !EXIT_STATES.includes(e.status)).length;

  const cards = [
    { label: "Total Registado", value: totalRegisted, icon: Package, color: "text-slate-700", bg: "bg-slate-50", filter: "all" },
    { label: "Saldo Teórico", value: theoretical, icon: TrendingUp, color: "text-blue-700", bg: "bg-blue-50", filter: "theoretical" },
    { label: "Saldo Físico Confirmado", value: physical, icon: CheckCircle, color: "text-emerald-700", bg: "bg-emerald-50", filter: "physical" },
    { label: "Sem Confirmação", value: semConfirmacao, icon: AlertCircle, color: "text-amber-700", bg: "bg-amber-50", filter: "sem_confirmacao" },
    { label: "Disponíveis", value: countByState(equipment, "disponivel"), icon: CheckCircle, color: "text-emerald-600", bg: "bg-emerald-50", filter: "disponivel" },
    { label: "Em Uso", value: countByState(equipment, "em_uso"), icon: Activity, color: "text-blue-600", bg: "bg-blue-50", filter: "em_uso" },
    { label: "Em Trânsito", value: countByState(equipment, "em_transito"), icon: MapPin, color: "text-amber-600", bg: "bg-amber-50", filter: "em_transito" },
    { label: "Em Manutenção", value: countByState(equipment, "em_manutencao"), icon: Activity, color: "text-orange-600", bg: "bg-orange-50", filter: "em_manutencao" },
    { label: "Danificados", value: countByState(equipment, "danificado"), icon: AlertCircle, color: "text-red-600", bg: "bg-red-50", filter: "danificado" },
    { label: "Perdidos", value: countByState(equipment, "perdido"), icon: AlertCircle, color: "text-slate-600", bg: "bg-slate-100", filter: "perdido" },
    { label: "Furtados", value: countByState(equipment, "furtado"), icon: AlertCircle, color: "text-purple-600", bg: "bg-purple-50", filter: "furtado" },
    { label: "Inutilizados", value: countByState(equipment, "inutilizado"), icon: AlertCircle, color: "text-slate-600", bg: "bg-slate-100", filter: "inutilizado" },
  ];

  const locationStats = locations.map(loc => {
    const sealsAtLoc = equipment.filter(e => (e.current_location || e.location) === loc.name);
    const teorico = calculateTheoreticalBalance(sealsAtLoc);
    const fisico = calculatePhysicalBalance(sealsAtLoc);
    const div = calculateDivergence(fisico, teorico);
    return { name: loc.name, type: loc.type, teorico, fisico, div };
  }).filter(s => s.teorico > 0 || s.fisico > 0);

  return (
    <div className="space-y-6">
      {/* Export button */}
      <div className="flex justify-end">
        <Button onClick={handleExportAll} className="bg-emerald-600 hover:bg-emerald-700">
          <Download className="w-4 h-4 mr-1.5" />Exportar Todos os Selos (CSV)
        </Button>
      </div>

      {/* Reliability & Divergence */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white/90 rounded-xl p-6 shadow-sm border border-slate-100">
          <p className="text-xs text-slate-500 mb-1">Taxa de Confiabilidade</p>
          <p className={cn("text-4xl font-bold", getReliabilityColor(reliability))}>{reliability}%</p>
          <div className="mt-2 h-2 bg-slate-100 rounded-full overflow-hidden">
            <div className={cn("h-full rounded-full", reliability >= 95 ? "bg-emerald-500" : reliability >= 80 ? "bg-amber-500" : "bg-red-500")} style={{ width: `${reliability}%` }} />
          </div>
        </div>
        <div className="bg-white/90 rounded-xl p-6 shadow-sm border border-slate-100">
          <p className="text-xs text-slate-500 mb-1">Divergência</p>
          <p className={cn("text-4xl font-bold", getDivergenceColor(divergence))}>{divergence > 0 ? `+${divergence}` : divergence}</p>
          <p className="text-xs text-slate-400 mt-1">Físico − Teórico</p>
        </div>
        <div className="bg-white/90 rounded-xl p-6 shadow-sm border border-slate-100">
          <p className="text-xs text-slate-500 mb-1">Divergência Absoluta</p>
          <p className={cn("text-4xl font-bold", getDivergenceColor(divergence))}>{Math.abs(divergence)}</p>
          <p className="text-xs text-slate-400 mt-1">|Físico − Teórico|</p>
        </div>
      </div>

      {/* Cards grid - clickable */}
      <div>
        <p className="text-xs text-slate-500 mb-2 ml-1">Clique em qualquer card para ver os selos dessa categoria</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {cards.map(card => (
            <button
              key={card.label}
              onClick={() => openDetail(card.filter, card.label)}
              className={cn("rounded-xl p-4 shadow-sm border border-slate-100 text-left transition-all hover:shadow-md hover:scale-[1.02] hover:border-blue-300 cursor-pointer", card.bg || "bg-white/90")}
            >
              <card.icon className={cn("w-5 h-5 mb-2", card.color)} />
              <p className={cn("text-2xl font-bold", card.color)}>{card.value}</p>
              <p className="text-xs text-slate-500 mt-0.5">{card.label}</p>
            </button>
          ))}
        </div>
      </div>

      {/* Statistics per state */}
      <div className="bg-white/90 rounded-xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="p-4 border-b border-slate-100">
          <h3 className="font-semibold text-slate-800 flex items-center gap-2"><TrendingUp className="w-4 h-4 text-blue-600" />Estatísticas por Estado</h3>
          <p className="text-xs text-slate-500 mt-0.5">Clique nas barras para ver os selos correspondentes</p>
        </div>
        <div className="p-4">
          <StateStatistics onStateClick={openDetail} />
        </div>
      </div>

      {/* Inventory by location - clickable rows */}
      <div className="bg-white/90 rounded-xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="p-4 border-b border-slate-100">
          <h3 className="font-semibold text-slate-800 flex items-center gap-2"><MapPin className="w-4 h-4 text-blue-600" />Inventário por Localização</h3>
        </div>
        {locationStats.length === 0 ? (
          <p className="text-center py-8 text-slate-400 text-sm">Nenhuma localização com selos</p>
        ) : (
          <div className="overflow-x-auto">
            <table>
              <thead>
                <tr>
                  <th className="text-left">Localização</th>
                  <th className="text-right">Teórico</th>
                  <th className="text-right">Físico</th>
                  <th className="text-right">Divergência</th>
                </tr>
              </thead>
              <tbody>
                {locationStats.map(s => (
                  <tr key={s.name} className="cursor-pointer hover:bg-blue-50" onClick={() => openDetail("all", `Localização: ${s.name}`)}>
                    <td className="font-medium text-slate-700">{s.name} <Badge className="ml-1 text-xs bg-slate-100 text-slate-500">{s.type}</Badge></td>
                    <td className="text-right font-mono text-blue-700">{s.teorico}</td>
                    <td className="text-right font-mono text-emerald-700">{s.fisico}</td>
                    <td className={cn("text-right font-mono font-bold", getDivergenceColor(s.div))}>{s.div > 0 ? `+${s.div}` : s.div}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Detail dialog */}
      {detailFilter !== null && (
        <SealDetailDialog
          filter={detailFilter}
          filterLabel={detailLabel}
          onClose={() => { setDetailFilter(null); setDetailLabel(""); }}
        />
      )}
    </div>
  );
}