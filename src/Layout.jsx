import Footer from "@/components/Footer";
import ChatPanel from "@/components/chat/ChatPanel";
import SystemBanner from "@/components/SystemBanner";
import OfflineBanner from "@/components/layout/OfflineBanner";
import AgendaFloatingButton from "@/components/dashboard/AgendaFloatingButton";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useUserPermissions } from "@/lib/permissions";
import { useAuditTracking } from "@/hooks/useAuditTracking";
import { endSession } from "@/lib/auditTracker";
import { useAutomationEngine } from "@/hooks/useAutomationEngine";
import { useInactivityControl } from "@/hooks/useInactivityControl";
import InactivityOverlay from "@/components/layout/InactivityOverlay";
import DailyAssistant from "@/components/dashboard/DailyAssistant";
import SupportButton from "@/components/support/SupportButton";
import SmartScanButton from "@/components/scan/SmartScanButton";
import PwaInstallPrompt from "@/components/layout/PwaInstallPrompt";
import TeamsFloatingButton from "@/components/communication/TeamsFloatingButton";
import SyncStatusIndicator from "@/components/layout/SyncStatusIndicator";
import OtpVerification from "@/components/auth/OtpVerification";
import { useOtpAuth } from "@/hooks/useOtpAuth";
import SearchTrigger from "@/components/search/SearchTrigger";
import { Gauge, Columns, BarChart3 } from "lucide-react";
import { useStockMonitor } from "@/hooks/useStockMonitor";
import { useNotifications } from "@/hooks/useNotifications";
import { useSealReliabilityAlerts } from "@/hooks/useSealReliabilityAlerts";
import { useRealtimeGPS } from "@/hooks/useRealtimeGPS";
import {
  LayoutDashboard,
  Wrench,
  Users,
  HardDrive,
  FileText,
  Package,
  CalendarClock,
  Truck,
  UserCheck,
  ShieldCheck,
  Bell,
  Boxes,
  ClipboardList,
  Crown,
  Menu,
  X,
  LogOut,
  Settings2,
  ChevronRight,
  Database,
  SlidersHorizontal,
  Mail,
  Radar,
  Workflow,
  LifeBuoy,
  Plug,
  Fingerprint,
  MessageSquare,
  Building2,
  ClipboardCheck } from
"lucide-react";
import { cn } from "@/lib/utils";
import { clearOtpSession } from "@/lib/otpSession";
import { useTranslation } from "@/lib/i18n";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger } from
"@/components/ui/dropdown-menu";

// roles: undefined = todos, ou array de roles permitidas
const navigation = [
{ name: "Dashboard", tKey: "nav.dashboard", href: "Dashboard", icon: LayoutDashboard },
{ name: "Dashboard Executivo", tKey: "nav.executive_dashboard", href: "ExecutiveDashboard", icon: Crown, roles: ["admin", "gestor"] },
{ name: "Relatório Diário", tKey: "nav.daily_reports", href: "DailyReports", icon: FileText },
{ name: "Peças", tKey: "nav.parts", href: "Parts", icon: Package },
{ name: "Gestão de Activos", tKey: "nav.equipment", href: "Equipment", icon: Wrench },
{ name: "Técnicos", tKey: "nav.technicians", href: "Technicians", icon: Users },
{ name: "Manutenção Preventiva", tKey: "nav.preventive_maintenance", href: "PreventiveMaintenance", icon: CalendarClock },
{ name: "Logística", tKey: "nav.logistics", href: "Logistics", icon: Truck },
{ name: "Supervisores", tKey: "nav.supervisors", href: "Supervisors", icon: UserCheck, roles: ["admin", "gestor"] },
{ name: "Utilizadores", tKey: "nav.users", href: "Users", icon: ShieldCheck, roles: ["admin"] },
{ name: "Base de Dados de Selos", tKey: "nav.seal_database", href: "SealDatabase", icon: Database },
{ name: "Reconciliação de Selos", tKey: "nav.seal_reconciliation", href: "SealReconciliation", icon: ClipboardCheck },
{ name: "Configuração de Alertas", tKey: "nav.alert_settings", href: "AlertSettings", icon: Bell, roles: ["admin", "gestor"] },
{ name: "Stock de Componentes", tKey: "nav.stock_components", href: "StockComponents", icon: Boxes, roles: ["admin", "gestor"] },
{ name: "Relatório Mensal", tKey: "nav.monthly_report", href: "MonthlyReport", icon: ClipboardList, roles: ["admin", "gestor"] },
{ name: "Gestão de BD", tKey: "nav.data_management", href: "DataManagement", icon: HardDrive, roles: ["admin"] },
{ name: "Solicitações de Cotação", tKey: "nav.rfq_list", href: "RFQList", icon: Mail },
{ name: "Centro de Auditoria", tKey: "nav.audit_center", href: "AuditCenter", icon: Radar, roles: ["admin", "auditor"] },
{ name: "Centro de Automação", tKey: "nav.automation_center", href: "AutomationCenter", icon: Workflow, roles: ["admin"] },
{ name: "Central de Suporte", tKey: "nav.support_center", href: "SupportCenter", icon: LifeBuoy, roles: ["admin", "gestor"] },
{ name: "Central de Segurança", tKey: "nav.security_center", href: "SecurityCenter", icon: Fingerprint, roles: ["admin", "auditor"] },
{ name: "Performance e Disponibilidade", tKey: "nav.performance_center", href: "PerformanceCenter", icon: Gauge, roles: ["admin"] },
{ name: "Quadro Kanban", tKey: "nav.kanban_board", href: "KanbanBoard", icon: Columns },
{ name: "Centro de Relatórios", tKey: "nav.reports_center", href: "ReportsCenter", icon: BarChart3 },
{ name: "Comunicação e Colaboração", tKey: "nav.communication_center", href: "CommunicationCenter", icon: MessageSquare },
{ name: "Gestão de Cabines", tKey: "nav.cabin_management", href: "CabinManagement", icon: Building2 },
{ name: "Relatórios Admin", tKey: "nav.admin_reports", href: "AdminReports", icon: BarChart3, roles: ["admin"] },
{ name: "Definições", tKey: "nav.settings", href: "Settings", icon: Settings2, roles: ["admin"] }];


export default function Layout({ children, currentPageName }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
  const { user, authLoading, authError, hasModuleAccess } = useUserPermissions();
  const { t, lang, setLang, syncFromUser } = useTranslation();
  const { checking: otpChecking, otpRequired, otpVerified, sending: otpSending, expiresAt: otpExpiresAt, retryAt: otpRetryAt, error: otpError, sendCode: otpSendCode, verifyCode: otpVerifyCode, logout: otpLogout } = useOtpAuth(user);
  useAuditTracking(otpVerified ? user : null);
  useAutomationEngine(otpVerified ? user : null);
  const { state: inactivityState, countdown: inactivityCountdown, unlock: unlockInactivity } = useInactivityControl(otpVerified ? user : null);
  useStockMonitor(otpVerified ? user : null);
  useNotifications(otpVerified ? user : null);
  useSealReliabilityAlerts(otpVerified ? user : null);
  useRealtimeGPS(otpVerified ? user : null);

  // Impor desactivação de utilizadores (active === false)
  useEffect(() => {
    if (user && user.active === false) {
      endSession().catch(() => {});
      clearOtpSession(user.id);
      base44.auth.logout();
    }
  }, [user]);

  // Restaurar idioma preferido do utilizador autenticado (preferência da conta tem prioridade).
  // Só aplica se a conta tiver uma preferência explícita; caso contrário mantém a escolha do login (localStorage).
  useEffect(() => {
    if (!user) return;
    const saved = user.data?.language || user.language;
    if (saved === "pt" || saved === "en") {
      syncFromUser(saved);
    }
  }, [user]);

  // Persistir a preferência de idioma na conta do utilizador autenticado.
  useEffect(() => {
    if (!user) return;
    const current = user.data?.language || user.language;
    if (lang && current !== lang) {
      base44.auth.updateMe({ language: lang }).catch(() => {});
    }
  }, [lang, user]);

  // Lock body scroll when mobile sidebar is open (prevents background scroll)
  useEffect(() => {
    if (sidebarOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => { document.body.style.overflow = ''; };
  }, [sidebarOpen]);

  const initials = user?.full_name?.
  split(" ").
  map((n) => n[0]).
  join("").
  toUpperCase().
  slice(0, 2) || "U";

  const roleLabel = user?.role === "tecnico" ? t("role.tecnico") :
  user?.role === "gestor" ? t("role.gestor") :
  user?.role === "supervisor" ? t("role.supervisor") :
  user?.role === "operador" ? t("role.operador") :
  user?.role === "auditor" ? t("role.auditor") :
  user?.role === "diretor" ? t("role.diretor") :
  t("role.admin");
  const regionLabel = user?.region || user?.data?.region || "GERAL";

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="bg-white rounded-2xl shadow-lg p-8 text-center">
          <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-sm text-slate-500 font-medium">{t("common.loading")}</p>
        </div>
      </div>);

  }

  if (authError || !user) {
    base44.auth.redirectToLogin(window.location.href);
    return null;
  }

  // Conta desactivada
  if (user.active === false) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="bg-white rounded-2xl shadow-lg p-8 text-center max-w-sm">
          <p className="text-sm text-slate-500 font-medium">{t("account.disabled")}</p>
        </div>
      </div>);

  }

  // Conta pendente ou rejeitada (não aprovada) — sem acesso ao SIGMA
  if (user.approval_status === "pending" || user.approval_status === "rejected") {
    const msg = user.approval_status === "rejected" ? t("account.rejected") : t("account.pending");
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="bg-white rounded-2xl shadow-lg p-8 text-center max-w-sm">
          <p className="text-sm text-slate-500 font-medium">{msg}</p>
          <button
            onClick={() => { endSession().catch(() => {}); clearOtpSession(user.id); base44.auth.logout(); }}
            className="mt-4 px-4 py-2 bg-slate-800 text-white rounded-lg text-sm font-medium hover:bg-slate-700"
          >
            Sair
          </button>
        </div>
      </div>);

  }

  // Bloqueia tudo até o servidor confirmar o estado MFA — sem confiança optimista.
  if (otpChecking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="bg-white rounded-2xl shadow-lg p-8 text-center">
          <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-sm text-slate-500 font-medium">{t("common.loading")}</p>
        </div>
      </div>
    );
  }

  if (otpRequired && !otpVerified) {
    return (
      <OtpVerification
        user={user}
        expiresAt={otpExpiresAt}
        retryAt={otpRetryAt}
        sending={otpSending}
        error={otpError}
        onVerify={otpVerifyCode}
        onResend={otpSendCode}
        onLogout={otpLogout}
      />
    );
  }

  const currentNav = navigation.find((n) => n.href === currentPageName);
  const currentPageLabel = currentNav ? t(currentNav.tKey) : currentPageName;
  const visibleNav = navigation.filter((item) => hasModuleAccess(item));

  return (
    <div className="min-h-screen flex" style={{ background: "transparent" }}>

      {/* Mobile sidebar backdrop */}
      {sidebarOpen &&
      <div
        className="fixed inset-0 bg-black/40 z-40 lg:hidden"
        onClick={() => setSidebarOpen(false)} />

      }

      {/* Sidebar */}
      <aside className={cn(
        "fixed top-0 left-0 h-full w-64 z-50 transform transition-transform duration-300 flex flex-col",
        "bg-slate-900 border-r border-slate-800",
        sidebarOpen ? "translate-x-0" : "-translate-x-full",
        desktopSidebarOpen ? "lg:translate-x-0" : "lg:-translate-x-full"
      )}>
        {/* Logo */}
        <div className="h-16 flex items-center justify-between px-5 border-b border-slate-800 flex-shrink-0 rounded-[32px] bg-[#213773] safe-area-top">
          <Link to={createPageUrl("Dashboard")} className="flex items-center gap-3" onClick={() => setSidebarOpen(false)}>
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center flex-shrink-0">
              <Wrench className="w-4 h-4 text-white" />
            </div>
            <div className="leading-tight">
              <p className="font-semibold text-white text-sm">SIGMA-MECTS, SA</p>
              
            </div>
          </Link>
          <button
            className="lg:hidden text-slate-400 hover:text-white p-1"
            onClick={() => setSidebarOpen(false)}>
            
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto text-[hsl(var(--destructive))] bg-[#21386e] rounded-[14px]">
          {visibleNav.map((item) => {
            const isActive = currentPageName === item.href;
            return (
              <Link
                key={item.name}
                to={createPageUrl(item.href)}
                className={cn(
                  "flex items-center gap-3 px-3 py-2 text-sm transition-all duration-150 [font-family:'Literata',_serif] font-normal text-[hsl(var(--card))] opacity-100 rounded-xl",
                  isActive ?
                  "bg-blue-600 text-white" :
                  "hover:text-white hover:bg-slate-800"
                )}
                onClick={() => setSidebarOpen(false)}>
                
                <item.icon className="w-4 h-4 flex-shrink-0" />
                <span className="truncate capitalize opacity-100 [font-family:'Literata',_serif] font-normal">{t(item.tKey)}</span>
                {isActive && <ChevronRight className="w-3 h-3 ml-auto opacity-60" />}
              </Link>);

          })}
        </nav>

        {/* User section */}
        {user &&
        <div className="p-3 border-t border-slate-800 flex-shrink-0 rounded-[32px] bg-[#161269]">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-slate-800 transition-colors">
                  <Avatar className="w-8 h-8 flex-shrink-0">
                    <AvatarFallback className="text-xs font-semibold bg-blue-600 text-white">
                      {initials}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 text-left min-w-0">
                    <p className="text-white truncate text-base [font-family:'Literata',_serif] font-light">{user.full_name}</p>
                    <p className="truncate text-[hsl(var(--chart-5))] text-sm font-bold [font-family:'Literata',_serif]">{roleLabel}</p>
                    <p className="truncate text-purple-300 text-xs font-bold [font-family:'Literata',_serif]">{t("common.region")}: {regionLabel}</p>
                  </div>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuItem onClick={() => {endSession().catch(() => {});clearOtpSession(user?.id);window.history.pushState(null, '', window.location.href);base44.auth.logout();}}>
                  <LogOut className="w-4 h-4 mr-2" />
                  Sair
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        }
      </aside>

      {/* Main content */}
      <div className={cn("flex-1 flex flex-col min-h-screen w-full transition-all duration-300", desktopSidebarOpen ? "lg:pl-64" : "lg:pl-0")} style={{ background: "rgba(15,23,42,0.55)" }}>
        {/* Top bar */}
        <header className="h-14 flex items-center justify-between px-4 lg:px-6 border-b border-slate-200 sticky top-0 z-30 flex-shrink-0 text-[hsl(var(--card))] rounded-[64px] bg-[#213773] safe-area-top">
          <div className="flex items-center gap-3">
            <button
              className="lg:hidden p-2 -ml-1 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100"
              onClick={() => setSidebarOpen(true)}>
              
              <Menu className="w-5 h-5" />
            </button>
            <button
              className="hidden lg:flex p-2 -ml-1 text-slate-300 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
              onClick={() => setDesktopSidebarOpen(!desktopSidebarOpen)}
              title={desktopSidebarOpen ? "Ocultar menu" : "Mostrar menu"}>
              
              {desktopSidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <h1 className="text-[hsl(var(--background))] text-lg uppercase [font-family:'Literata',_serif] font-bold">
              {currentPageLabel}
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <LanguageSwitcher />
            <SearchTrigger />
            <SyncStatusIndicator />
          </div>
        </header>

        {/* Offline Banner */}
        <OfflineBanner />

        {/* Page content */}
        <SystemBanner user={user} />
        <main key={currentPageName} className="flex-1 pb-8 safe-area-bottom page-enter">
          {children}
        </main>
        <Footer />
        <ChatPanel />
        <SupportButton user={user} currentPageName={currentPageName} />
        <SmartScanButton />
        <PwaInstallPrompt />
        <AgendaFloatingButton user={user} />
        <TeamsFloatingButton user={user} />
        <DailyAssistant user={user} />
        <InactivityOverlay state={inactivityState} countdown={inactivityCountdown} onUnlock={unlockInactivity} user={user} />

      </div>
    </div>);

}