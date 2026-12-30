import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";

// Módulos da aplicação (devem coincidir com a navegação do Layout)
export const MODULES = [
  { key: "Dashboard", label: "Dashboard" },
  { key: "ExecutiveDashboard", label: "Dashboard Executivo" },
  { key: "DailyReports", label: "Relatório Diário" },
  { key: "Parts", label: "Peças" },
  { key: "Equipment", label: "Gestão de Activos" },
  { key: "Technicians", label: "Técnicos" },
  { key: "PreventiveMaintenance", label: "Manutenção Preventiva" },
  { key: "Logistics", label: "Logística" },
  { key: "Supervisors", label: "Supervisores" },
  { key: "SealDatabase", label: "Base de Dados de Selos" },
  { key: "AlertSettings", label: "Configuração de Alertas" },
  { key: "StockComponents", label: "Stock de Componentes" },
  { key: "MonthlyReport", label: "Relatório Mensal" },
  { key: "DataManagement", label: "Gestão de BD" },
  { key: "Settings", label: "Definições" },
  { key: "Users", label: "Utilizadores" },
  { key: "CustomizationCenter", label: "Centro de Personalização" },
  { key: "RFQList", label: "Solicitações de Cotação" },
  { key: "AuditCenter", label: "Centro de Auditoria" },
  { key: "AutomationCenter", label: "Centro de Automação" },
  { key: "SupportCenter", label: "Central de Suporte" },
  { key: "CommunicationCenter", label: "Comunicação e Colaboração" },
  { key: "CabinManagement", label: "Gestão de Cabines" },
  { key: "SealReconciliation", label: "Reconciliação de Selos" },
  { key: "SecurityCenter", label: "Central de Segurança" },
  { key: "PerformanceCenter", label: "Performance e Disponibilidade" },
  { key: "KanbanBoard", label: "Quadro Kanban" },
  { key: "ReportsCenter", label: "Centro de Relatórios" },
  { key: "Meetings", label: "Reuniões" },
];

export const ACCESS_LEVELS = [
  { key: "none", label: "Sem Acesso", color: "bg-slate-500/20 text-slate-300 border-slate-500/30", rank: 0 },
  { key: "consult", label: "Consultar", color: "bg-blue-500/20 text-blue-300 border-blue-500/30", rank: 1 },
  { key: "edit", label: "Editar", color: "bg-amber-500/20 text-amber-300 border-amber-500/30", rank: 2 },
  { key: "delete", label: "Eliminar", color: "bg-red-500/20 text-red-300 border-red-500/30", rank: 3 },
];

export const ACCESS_RANK = { none: 0, consult: 1, edit: 2, delete: 3 };

// Hook que devolve as permissões do utilizador actual
export function useUserPermissions() {
  const { data: user, isLoading: authLoading, isError: authError } = useQuery({
    queryKey: ["me"],
    queryFn: () => base44.auth.me(),
    retry: false,
    refetchInterval: false, // auth não refresca a cada 2s
  });

  const { data: perms = [], isLoading: permsLoading } = useQuery({
    queryKey: ["userPermissions", user?.id],
    queryFn: () => base44.entities.UserPermission.filter({ user_id: user.id }),
    enabled: !!user?.id,
    refetchInterval: 60000, // permissões mudam raramente
  });

  const isAdmin = user?.role === "admin";
  const permMap = {};
  perms.forEach(p => { permMap[p.module] = p.access_level; });

  // can(module, level) — verifica se o utilizador tem pelo menos `level` no módulo
  const can = (module, level = "consult") => {
    if (isAdmin) return true;
    if (module in permMap) return ACCESS_RANK[permMap[module]] >= ACCESS_RANK[level];
    return false; // sem registo explícito: sem acesso (exceto admin)
  };

  // hasModuleAccess(item) — usado no Layout; considera fallback por role quando não há registo
  const hasModuleAccess = (item) => {
    if (isAdmin) return true;
    if (item.href in permMap) return ACCESS_RANK[permMap[item.href]] >= 1;
    // fallback: regras por role existentes
    return !item.roles || item.roles.includes(user?.role);
  };

  // === REGIÃO / CORREDOR ===
  const REGION_CORRIDORS = {
    SUL: ["Sul"],
    CENTRO: ["Centro"],
    NORTE: ["Norte"],
    GERAL: ["Norte", "Centro", "Sul"],
  };

  const region = user?.region || user?.data?.region || "GERAL";
  const allowedCorridors = REGION_CORRIDORS[region] || ["Norte", "Centro", "Sul"];
  const canAccessCorridor = (corridor) => region === "GERAL" || allowedCorridors.includes(corridor);
  const filterByRegion = (items, field = "corridor") => {
    if (region === "GERAL") return items;
    return items.filter(item => !item[field] || allowedCorridors.includes(item[field]));
  };

  return {
    user,
    permMap,
    can,
    hasModuleAccess,
    isAdmin,
    authLoading,
    authError,
    permsLoading,
    region,
    allowedCorridors,
    canAccessCorridor,
    filterByRegion,
  };
}