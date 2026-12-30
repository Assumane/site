import { useState } from "react";
import { BarChart3, ClipboardCheck, AlertTriangle, ArrowLeftRight, MapPin, ScanLine, AlertCircle, FileText, Crown, FileBarChart } from "lucide-react";
import { cn } from "@/lib/utils";
import InventoryDashboard from "@/components/seals/InventoryDashboard";
import DailyInventoryPanel from "@/components/seals/DailyInventoryPanel";
import InventorySessionsTab from "@/components/seals/InventorySessionsTab";
import GhostSealsPanel from "@/components/seals/GhostSealsPanel";
import DivergenceList from "@/components/seals/DivergenceList";
import TransferDialog from "@/components/seals/TransferDialog";
import LocationManagement from "@/components/seals/LocationManagement";
import InventoryReports from "@/components/seals/InventoryReports";
import InventoryHistoryTab from "@/components/seals/InventoryHistoryTab";
import ReconciliationExecutivePanel from "@/components/seals/ReconciliationExecutivePanel";
import ReconciliationReportPanel from "@/components/seals/ReconciliationReportPanel";
import { History } from "lucide-react";

const TABS = [
  { key: "executive", label: "Painel Executivo", icon: Crown },
  { key: "dashboard", label: "Dashboard", icon: BarChart3 },
  { key: "daily", label: "Inventário Diário", icon: ScanLine },
  { key: "inventories", label: "Inventário Geral", icon: ClipboardCheck },
  { key: "history", label: "Histórico", icon: History },
  { key: "ghosts", label: "Selos Pendentes", icon: AlertCircle },
  { key: "divergences", label: "Divergências", icon: AlertTriangle },
  { key: "transfers", label: "Transferências", icon: ArrowLeftRight },
  { key: "locations", label: "Localizações", icon: MapPin },
  { key: "reports", label: "Relatórios", icon: FileText },
  { key: "execReport", label: "Relatório Executivo", icon: FileBarChart },
];

export default function SealReconciliation() {
  const [activeTab, setActiveTab] = useState("executive");

  return (
    <div className="min-h-screen">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold text-white drop-shadow flex items-center gap-2">
            <ClipboardCheck className="w-6 h-6 text-blue-400" />Reconciliação e Controlo de Selos
          </h1>
          <p className="text-slate-300 text-sm mt-1">Reconciliação Avançada de Selos e Gestão de Activos — Painel Executivo e Relatórios</p>
        </div>

        {/* Tabs */}
        <div className="bg-white/90 rounded-xl shadow-sm border border-slate-100 overflow-hidden">
          <div className="flex border-b border-slate-200 overflow-x-auto">
            {TABS.map(tab => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={cn(
                  "flex items-center gap-2 px-5 py-3 text-sm font-medium transition-colors border-b-2 whitespace-nowrap",
                  activeTab === tab.key
                    ? "border-blue-600 text-blue-700 bg-blue-50/60"
                    : "border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-50"
                )}
              >
                <tab.icon className="w-4 h-4" />{tab.label}
              </button>
            ))}
          </div>
          <div className="p-4">
            {activeTab === "executive" && <ReconciliationExecutivePanel />}
            {activeTab === "dashboard" && <InventoryDashboard />}
            {activeTab === "daily" && <DailyInventoryPanel />}
            {activeTab === "inventories" && <InventorySessionsTab />}
            {activeTab === "history" && <InventoryHistoryTab />}
            {activeTab === "ghosts" && <GhostSealsPanel />}
            {activeTab === "divergences" && <DivergenceList />}
            {activeTab === "transfers" && <TransferDialog />}
            {activeTab === "locations" && <LocationManagement />}
            {activeTab === "reports" && <InventoryReports />}
            {activeTab === "execReport" && <ReconciliationReportPanel />}
          </div>
        </div>
      </div>
    </div>
  );
}