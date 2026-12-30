import { useState } from "react";
import { useUserPermissions } from "@/lib/permissions";
import { Radar, Globe, Activity, LayoutGrid, MonitorSmartphone, History, Play, Cpu, Database, Wifi, ShieldAlert, MapPin, Brain, Gauge, RefreshCw, Server, AlertTriangle, BarChart3, Stethoscope, FileSearch, Users, Maximize2, Loader2, Monitor } from "lucide-react";
import { cn } from "@/lib/utils";
import { Link } from "react-router-dom";
import SOCLivePanel from "@/components/audit/SOCLivePanel";
import ActiveUsersMonitor from "@/components/audit/ActiveUsersMonitor";
import ActivityTimeline from "@/components/audit/ActivityTimeline";
import AuditLogsTable from "@/components/audit/AuditLogsTable";
import UserDetailDialog from "@/components/audit/UserDetailDialog";
import SessionHistoryTable from "@/components/audit/SessionHistoryTable";
import SecurityAlertsPanel from "@/components/audit/SecurityAlertsPanel";
import AuditDashboard from "@/components/audit/AuditDashboard";
import GlobalStatsPanel from "@/components/ops/GlobalStatsPanel";
import ModuleMonitor from "@/components/ops/ModuleMonitor";
import PageMonitor from "@/components/ops/PageMonitor";
import SessionReplay from "@/components/ops/SessionReplay";
import ResourceMonitor from "@/components/ops/ResourceMonitor";
import DatabaseMonitor from "@/components/ops/DatabaseMonitor";
import NetworkMonitor from "@/components/ops/NetworkMonitor";
import SecurityMonitor from "@/components/ops/SecurityMonitor";
import WorldAccessMap from "@/components/ops/WorldAccessMap";
import AIPanel from "@/components/ops/AIPanel";
import PerformancePanel from "@/components/ops/PerformancePanel";
import UpdateStatsPanel from "@/components/ops/UpdateStatsPanel";
import ServicesMonitor from "@/components/ops/ServicesMonitor";
import RealtimeStats from "@/components/ops/RealtimeStats";
import DiagnosticsPanel from "@/components/ops/DiagnosticsPanel";
import LoginLocationsMap from "@/components/audit/LoginLocationsMap";
import { Navigation } from "lucide-react";

const TABS = [
  { key: "soc", label: "SOC Live", icon: Radar },
  { key: "global", label: "Visão Global", icon: Globe },
  { key: "gps", label: "GPS Logins", icon: Navigation },
  { key: "activity", label: "Atividade", icon: Activity },
  { key: "modules", label: "Módulos", icon: LayoutGrid },
  { key: "pages", label: "Páginas", icon: MonitorSmartphone },
  { key: "users", label: "Utilizadores", icon: Users },
  { key: "sessions", label: "Sessões", icon: History },
  { key: "replay", label: "Replay", icon: Play },
  { key: "resources", label: "Recursos", icon: Cpu },
  { key: "database", label: "Base de Dados", icon: Database },
  { key: "network", label: "Rede", icon: Wifi },
  { key: "security", label: "Segurança", icon: ShieldAlert },
  { key: "map", label: "Mapa", icon: MapPin },
  { key: "ai", label: "IA", icon: Brain },
  { key: "performance", label: "Performance", icon: Gauge },
  { key: "updates", label: "Atualizações", icon: RefreshCw },
  { key: "services", label: "Serviços", icon: Server },
  { key: "alerts", label: "Alertas", icon: AlertTriangle },
  { key: "realtime", label: "Estatísticas", icon: BarChart3 },
  { key: "diagnostics", label: "Diagnóstico", icon: Stethoscope },
  { key: "dashboard", label: "Dashboard", icon: Monitor },
  { key: "logs", label: "Logs", icon: FileSearch },
];

export default function AuditCenter() {
  const { user, authLoading } = useUserPermissions();
  const [tab, setTab] = useState("soc");
  const [selectedActivity, setSelectedActivity] = useState(null);

  if (authLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="w-8 h-8 animate-spin text-blue-400" />
      </div>
    );
  }

  if (!user || (user.role !== "admin" && user.role !== "auditor")) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center max-w-sm">
          <ShieldAlert className="w-12 h-12 text-red-400 mx-auto mb-3" />
          <p className="text-lg font-medium text-white">Acesso Negado</p>
          <p className="text-sm text-slate-400 mt-1">Apenas Administradores e Auditores podem aceder ao Centro de Operações.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 lg:p-6 space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center">
            <Radar className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">Centro de Operações</h1>
            <p className="text-sm text-slate-400">Monitorização total do sistema em tempo real</p>
          </div>
        </div>
        <Link to="/NOC" className="flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium transition-colors">
          <Maximize2 className="w-4 h-4" /> NOC/SOC Ecrã Inteiro
        </Link>
      </div>

      <div className="flex gap-1 p-1 bg-slate-800/50 rounded-xl overflow-x-auto">
        {TABS.map(t => (
          <button key={t.key} onClick={() => setTab(t.key)} className={cn("flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors", tab === t.key ? "bg-blue-600 text-white" : "text-slate-400 hover:text-white hover:bg-slate-700")}>
            <t.icon className="w-4 h-4" />{t.label}
          </button>
        ))}
      </div>

      {tab === "soc" && <SOCLivePanel onUserClick={setSelectedActivity} />}
      {tab === "global" && <GlobalStatsPanel />}
      {tab === "gps" && <LoginLocationsMap />}
      {tab === "activity" && <ActivityTimeline />}
      {tab === "modules" && <ModuleMonitor onUserClick={setSelectedActivity} />}
      {tab === "pages" && <PageMonitor onUserClick={setSelectedActivity} />}
      {tab === "users" && <ActiveUsersMonitor onUserClick={setSelectedActivity} />}
      {tab === "sessions" && <SessionHistoryTable />}
      {tab === "replay" && <SessionReplay />}
      {tab === "resources" && <ResourceMonitor />}
      {tab === "database" && <DatabaseMonitor />}
      {tab === "network" && <NetworkMonitor />}
      {tab === "security" && <SecurityMonitor />}
      {tab === "map" && <WorldAccessMap />}
      {tab === "ai" && <AIPanel />}
      {tab === "performance" && <PerformancePanel />}
      {tab === "updates" && <UpdateStatsPanel />}
      {tab === "services" && <ServicesMonitor />}
      {tab === "alerts" && <SecurityAlertsPanel user={user} />}
      {tab === "realtime" && <RealtimeStats />}
      {tab === "diagnostics" && <DiagnosticsPanel />}
      {tab === "dashboard" && <AuditDashboard />}
      {tab === "logs" && <AuditLogsTable />}

      <UserDetailDialog activity={selectedActivity} open={!!selectedActivity} onClose={() => setSelectedActivity(null)} />
    </div>
  );
}