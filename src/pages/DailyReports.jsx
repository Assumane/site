import AutoDailyReportView from "@/components/dailyreport/AutoDailyReportView";
import { RefreshCw } from "lucide-react";

export default function DailyReports() {
  return (
    <div className="min-h-screen bg-transparent">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-white drop-shadow">Relatório Diário</h1>
          <p className="text-slate-300 mt-1 text-sm flex items-center gap-2">
            <RefreshCw className="w-3.5 h-3.5 text-emerald-400" />
            Gerado automaticamente a partir da Gestão de Activos — actualizado em tempo real.
          </p>
        </div>
        <AutoDailyReportView />
      </div>
    </div>
  );
}