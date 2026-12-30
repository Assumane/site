export function isOnline(lastSeen) {
  if (!lastSeen) return false;
  return (Date.now() - new Date(lastSeen).getTime()) / 1000 < 90;
}

export function idleSeconds(lastActionTime) {
  if (!lastActionTime) return 0;
  return Math.max(0, Math.floor((Date.now() - new Date(lastActionTime).getTime()) / 1000));
}

export function sessionSeconds(loginTime) {
  if (!loginTime) return 0;
  return Math.max(0, Math.floor((Date.now() - new Date(loginTime).getTime()) / 1000));
}

export function formatDuration(seconds) {
  if (seconds < 60) return `${seconds}s`;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  if (m < 60) return `${m}m ${s}s`;
  const h = Math.floor(m / 60);
  return `${h}h ${m % 60}m`;
}

export function getUserStatus(activity) {
  if (!isOnline(activity?.last_seen)) return { label: "Offline", color: "text-slate-500", dot: "bg-slate-500" };
  const idle = idleSeconds(activity?.last_action_time);
  if (idle > 300) return { label: "Ausente", color: "text-amber-400", dot: "bg-amber-500" };
  return { label: "Online", color: "text-emerald-400", dot: "bg-emerald-500" };
}

export const ACTION_LABELS = {
  login: "Login", logout: "Logout", create: "Criação", update: "Alteração", delete: "Eliminação",
  approve: "Aprovação", print: "Impressão", export: "Exportação", upload: "Upload", download: "Download",
  password_change: "Alteração de Palavra-passe", permission_change: "Alteração de Permissões",
  page_view: "Visualização de Página", search: "Pesquisa",
};

export const ACTION_VERBS = {
  login: "iniciou sessão", logout: "terminou sessão", create: "criou", update: "editou",
  delete: "eliminou", approve: "aprovou", print: "imprimiu", export: "exportou",
  upload: "carregou", download: "descarregou", password_change: "alterou palavra-passe",
  permission_change: "alterou permissões", page_view: "abriu", search: "pesquisou",
};

export const ACTION_COLORS = {
  login: "text-emerald-400 bg-emerald-500/10", logout: "text-slate-400 bg-slate-500/10",
  create: "text-blue-400 bg-blue-500/10", update: "text-amber-400 bg-amber-500/10",
  delete: "text-red-400 bg-red-500/10", approve: "text-purple-400 bg-purple-500/10",
  print: "text-cyan-400 bg-cyan-500/10", export: "text-indigo-400 bg-indigo-500/10",
  upload: "text-teal-400 bg-teal-500/10", download: "text-pink-400 bg-pink-500/10",
  password_change: "text-orange-400 bg-orange-500/10", permission_change: "text-red-400 bg-red-500/10",
  page_view: "text-slate-400 bg-slate-500/10", search: "text-yellow-400 bg-yellow-500/10",
};

export const ACTION_DOT_COLORS = {
  login: "bg-emerald-500", logout: "bg-slate-500", create: "bg-blue-500",
  update: "bg-amber-500", delete: "bg-red-500", approve: "bg-purple-500",
  print: "bg-cyan-500", export: "bg-indigo-500", upload: "bg-teal-500",
  download: "bg-pink-500", password_change: "bg-orange-500",
  permission_change: "bg-red-500", page_view: "bg-slate-500", search: "bg-yellow-500",
};

export const SEVERITY_CONFIG = {
  low: { label: "Baixa", color: "text-blue-400", bg: "bg-blue-500/10", border: "border-blue-500/30", icon: "🛈" },
  medium: { label: "Média", color: "text-amber-400", bg: "bg-amber-500/10", border: "border-amber-500/30", icon: "⚠" },
  high: { label: "Alta", color: "text-orange-400", bg: "bg-orange-500/10", border: "border-orange-500/30", icon: "⚠" },
  critical: { label: "Crítica", color: "text-red-400", bg: "bg-red-500/10", border: "border-red-500/30", icon: "⛔" },
};

export const ALERT_TYPE_LABELS = {
  mass_deletion: "Eliminação Massiva", permission_change: "Alteração de Permissões",
  multiple_logins: "Múltiplos Logins", off_hours_login: "Login Fora de Horário",
  unusual_location: "Localização Incomum", failed_logins: "Logins Falhados",
  mass_export: "Exportação Massiva", critical_config_change: "Configuração Crítica",
};

export const END_REASON_LABELS = {
  manual_logout: "Logout Manual", session_expired: "Sessão Expirada",
  forced_logout: "Logout Forçado", connection_lost: "Conexão Perdida", unknown: "Desconhecido",
};

export const ROLE_LABELS = {
  admin: "Administrador", gestor: "Gestor", tecnico: "Técnico", auditor: "Auditor", user: "Utilizador",
};

export const DEVICE_ICONS = {
  PC: "🖥️", Tablet: "📋", Smartphone: "📱",
};