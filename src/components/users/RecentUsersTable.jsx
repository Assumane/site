import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "@/lib/i18n";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Eye,
  Pencil,
  MoreVertical,
  UserPlus,
  ShieldCheck,
  Lock,
  BarChart3,
  Settings2,
  ChevronLeft,
  ChevronRight,
  Power,
  Trash2,
  Link2,
  Check,
  X,
  Clock,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { format } from "date-fns";
import { pt } from "date-fns/locale";
import { cn } from "@/lib/utils";

const ROLE_LABELS = {
  admin: "Administrador",
  gestor: "Gestor",
  tecnico: "Técnico",
  operador: "Operador",
  supervisor: "Supervisor",
  director: "Director",
  user: "Utilizador",
  super_admin: "Super Admin",
};

const ROLE_BADGE = {
  admin: "bg-red-100 text-red-700 border-red-200",
  super_admin: "bg-fuchsia-100 text-fuchsia-700 border-fuchsia-200",
  gestor: "bg-amber-100 text-amber-700 border-amber-200",
  tecnico: "bg-blue-100 text-blue-700 border-blue-200",
  operador: "bg-cyan-100 text-cyan-700 border-cyan-200",
  supervisor: "bg-violet-100 text-violet-700 border-violet-200",
  director: "bg-indigo-100 text-indigo-700 border-indigo-200",
  user: "bg-slate-100 text-slate-700 border-slate-200",
};

const CORRIDOR_BADGE = {
  Norte: "bg-blue-100 text-blue-700",
  Centro: "bg-green-100 text-green-700",
  Sul: "bg-orange-100 text-orange-700",
};

const REGION_LABEL = {
  GERAL: "Geral",
  NORTE: "Nampula",
  CENTRO: "Beira",
  SUL: "Maputo",
};

function lastAccessLabel(user) {
  if (!user.last_login && !user.updated_date && !user.created_date) return "—";
  const dateStr = user.last_login || user.updated_date || user.created_date;
  try {
    const date = new Date(dateStr);
    const today = new Date();
    const isToday = date.toDateString() === today.toDateString();
    if (isToday) return `Hoje, ${format(date, "HH:mm")}`;
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);
    if (date.toDateString() === yesterday.toDateString())
      return `Ontem, ${format(date, "HH:mm")}`;
    return format(date, "dd/MM/yyyy", { locale: pt });
  } catch {
    return "—";
  }
}

export default function RecentUsersTable({
  users,
  currentUser,
  onInvite,
  onEditRole,
  onToggleActive,
  onPermissions,
  onDelete,
  onApproval,
  onLinkTechnician,
}) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const pageSize = 5;

  const sorted = useMemo(() => {
    return [...users].sort((a, b) => {
      const da = new Date(a.updated_date || a.created_date || 0).getTime();
      const db = new Date(b.updated_date || b.created_date || 0).getTime();
      return db - da;
    });
  }, [users]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const start = (currentPage - 1) * pageSize;
  const pageItems = sorted.slice(start, start + pageSize);

  const isAdmin =
    currentUser?.role === "admin" || currentUser?.role === "super_admin";

  const initials = (name) =>
    (name || "U")
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2) || "U";

  const pageNumbers = useMemo(() => {
    const pages = [];
    const maxButtons = 5;
    let startPage = Math.max(1, currentPage - 2);
    const endPage = Math.min(totalPages, startPage + maxButtons - 1);
    if (endPage - startPage < maxButtons - 1) {
      startPage = Math.max(1, endPage - maxButtons + 1);
    }
    for (let i = startPage; i <= endPage; i++) pages.push(i);
    return pages;
  }, [currentPage, totalPages]);

  const handlePermissionsShortcut = () => {
    if (pageItems[0]) onPermissions(pageItems[0]);
  };

  const handleBlockShortcut = () => {
    const target = pageItems.find((u) => u.active !== false && u.id !== currentUser?.id);
    if (target) onToggleActive(target, false);
  };

  return (
    <div className="space-y-4">
      {/* Tabela de Utilizadores Recentes */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <h3 className="text-base font-semibold text-slate-800">
            {t("users.recent")}
          </h3>
          <button
            type="button"
            onClick={() => setPage(1)}
            className="text-sm text-blue-600 hover:text-blue-700 font-medium"
          >
            {t("users.view_all")}
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wide">
                <th className="text-left font-semibold px-4 py-3">{t("users.col.photo")}</th>
                <th className="text-left font-semibold px-4 py-3">{t("users.col.full_name")}</th>
                <th className="text-left font-semibold px-4 py-3 hidden md:table-cell">{t("users.col.email")}</th>
                <th className="text-left font-semibold px-4 py-3">{t("users.col.role")}</th>
                <th className="text-left font-semibold px-4 py-3 hidden lg:table-cell">{t("users.col.corridor")}</th>
                <th className="text-left font-semibold px-4 py-3 hidden lg:table-cell">{t("users.col.region")}</th>
                <th className="text-left font-semibold px-4 py-3">{t("users.col.status")}</th>
                <th className="text-left font-semibold px-4 py-3 hidden md:table-cell">{t("users.col.last_access")}</th>
                <th className="text-right font-semibold px-4 py-3">{t("users.col.actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pageItems.length === 0 ? (
                <tr>
                  <td colSpan={9} className="text-center text-slate-400 py-8">
                    {t("users.no_users")}
                  </td>
                </tr>
              ) : (
                pageItems.map((user) => {
                  const isActive = user.active !== false;
                  const isPrivileged =
                    user.role === "admin" || user.role === "super_admin";
                  const approvalStatus = user.approval_status || "pending";
                  const isMe = currentUser?.id === user.id;

                  return (
                    <tr
                      key={user.id}
                      className={cn(
                        "hover:bg-slate-50 transition-colors",
                        !isActive && "bg-red-50/40"
                      )}
                    >
                      <td className="px-4 py-3">
                        <Avatar className="w-9 h-9">
                          <AvatarFallback
                            className={cn(
                              "text-white text-xs font-semibold",
                              isActive ? "bg-blue-600" : "bg-slate-400"
                            )}
                          >
                            {initials(user.full_name)}
                          </AvatarFallback>
                        </Avatar>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span
                            className={cn(
                              "font-medium text-slate-800 truncate max-w-[160px]",
                              !isActive && "line-through text-slate-400"
                            )}
                          >
                            {user.full_name || "—"}
                          </span>
                          {isMe && (
                            <span className="text-xs text-blue-500 font-medium">
                              (eu)
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 hidden md:table-cell">
                        <span className="text-slate-600 truncate max-w-[180px] block">
                          {user.email || "—"}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          variant="outline"
                          className={cn(
                            "text-xs font-medium",
                            ROLE_BADGE[user.role] || ROLE_BADGE.user
                          )}
                        >
                          {ROLE_LABELS[user.role] || "Utilizador"}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 hidden lg:table-cell">
                        {user.corridor ? (
                          <span
                            className={cn(
                              "text-xs px-2 py-1 rounded-full font-medium",
                              CORRIDOR_BADGE[user.corridor] ||
                                "bg-slate-100 text-slate-600"
                            )}
                          >
                            {user.corridor}
                          </span>
                        ) : (
                          <span className="text-slate-300 text-xs">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 hidden lg:table-cell">
                        <span className="text-slate-600 text-xs">
                          {REGION_LABEL[user.region] || user.region || "Geral"}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {approvalStatus === "pending" ? (
                          <span className="inline-flex items-center gap-1.5 text-xs text-amber-600">
                            <span className="w-2 h-2 rounded-full bg-amber-500" />
                            {t("users.status.pending")}
                          </span>
                        ) : approvalStatus === "rejected" ? (
                          <span className="inline-flex items-center gap-1.5 text-xs text-red-600">
                            <span className="w-2 h-2 rounded-full bg-red-500" />
                            {t("users.status.rejected")}
                          </span>
                        ) : isActive ? (
                          <span className="inline-flex items-center gap-1.5 text-xs text-green-600">
                            <span className="w-2 h-2 rounded-full bg-green-500" />
                            {t("users.status.active")}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                            <span className="w-2 h-2 rounded-full bg-slate-400" />
                            {t("users.status.blocked")}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 hidden md:table-cell">
                        <span className="text-slate-500 text-xs">
                          {lastAccessLabel(user)}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-slate-500 hover:text-blue-600"
                            onClick={() => onPermissions(user)}
                            title={t("users.permissions_module")}
                          >
                            <Eye className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-slate-500 hover:text-blue-600"
                            onClick={() => onEditRole(user)}
                            title={t("users.edit_role")}
                          >
                            <Pencil className="w-4 h-4" />
                          </Button>
                          {!isMe && (
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-slate-500 hover:text-slate-700"
                                >
                                  <MoreVertical className="w-4 h-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                {isAdmin && (
                                  <>
                                    {approvalStatus !== "approved" && (
                                      <DropdownMenuItem
                                        onClick={() => onApproval(user, "approved")}
                                        className="text-emerald-600"
                                      >
                                        <Check className="w-4 h-4 mr-2" />
                                        {t("users.approve_access")}
                                      </DropdownMenuItem>
                                    )}
                                    {approvalStatus !== "rejected" && (
                                      <DropdownMenuItem
                                        onClick={() => onApproval(user, "rejected")}
                                        className="text-red-600"
                                      >
                                        <X className="w-4 h-4 mr-2" />
                                        {t("users.reject_access")}
                                      </DropdownMenuItem>
                                    )}
                                    <DropdownMenuSeparator />
                                  </>
                                )}
                                <DropdownMenuItem onClick={() => onEditRole(user)}>
                                  <Pencil className="w-4 h-4 mr-2" />
                                  {t("users.edit_role")}
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => onPermissions(user)}>
                                  <ShieldCheck className="w-4 h-4 mr-2" />
                                  {t("users.permissions_module")}
                                </DropdownMenuItem>
                                {isAdmin && (
                                  <DropdownMenuItem onClick={() => onLinkTechnician(user)}>
                                    <Link2 className="w-4 h-4 mr-2" />
                                    {t("users.link_technician")}
                                  </DropdownMenuItem>
                                )}
                                {!isPrivileged && (
                                  <>
                                    <DropdownMenuItem
                                      className={isActive ? "text-red-600" : "text-emerald-600"}
                                      onClick={() => onToggleActive(user, !isActive)}
                                    >
                                      <Power className="w-4 h-4 mr-2" />
                                      {isActive ? t("users.deactivate") : t("users.activate")}
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                      className="text-red-600 focus:text-red-600"
                                      onClick={() => onDelete(user)}
                                    >
                                      <Trash2 className="w-4 h-4 mr-2" />
                                      {t("users.delete")}
                                    </DropdownMenuItem>
                                  </>
                                )}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Rodapé com paginação */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-5 py-3 border-t border-slate-100">
          <span className="text-xs text-slate-500">
            {t("common.showing", {
              start: sorted.length === 0 ? 0 : start + 1,
              end: Math.min(start + pageSize, sorted.length),
              total: sorted.length,
            })}
          </span>
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8"
              disabled={currentPage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft className="w-4 h-4" />
            </Button>
            {pageNumbers.map((p) => (
              <Button
                key={p}
                variant={p === currentPage ? "default" : "outline"}
                size="icon"
                className={cn(
                  "h-8 w-8 text-xs",
                  p === currentPage && "bg-blue-600 hover:bg-blue-700 text-white"
                )}
                onClick={() => setPage(p)}
              >
                {p}
              </Button>
            ))}
            {totalPages > pageNumbers[pageNumbers.length - 1] && (
              <span className="px-1 text-slate-400 text-xs">…</span>
            )}
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8"
              disabled={currentPage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* Barra de botões de acção */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <button
          type="button"
          onClick={onInvite}
          disabled={!isAdmin}
          className="group relative overflow-hidden rounded-xl p-4 text-left text-white shadow-md transition-transform hover:scale-[1.02] disabled:opacity-50 disabled:cursor-not-allowed"
          style={{ background: "linear-gradient(135deg, #2563eb 0%, #3b82f6 100%)" }}
        >
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-white/20 flex items-center justify-center backdrop-blur-sm">
              <UserPlus className="w-5 h-5" />
            </div>
            <div>
              <p className="font-semibold text-sm">{t("users.action.invite")}</p>
              <p className="text-xs text-white/80 mt-0.5">{t("users.action.invite_desc")}</p>
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={handlePermissionsShortcut}
          className="group relative overflow-hidden rounded-xl p-4 text-left text-white shadow-md transition-transform hover:scale-[1.02]"
          style={{ background: "linear-gradient(135deg, #1d4ed8 0%, #4f46e5 100%)" }}
        >
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-white/20 flex items-center justify-center backdrop-blur-sm">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <p className="font-semibold text-sm">{t("users.action.permissions")}</p>
              <p className="text-xs text-white/80 mt-0.5">{t("users.action.permissions_desc")}</p>
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={handleBlockShortcut}
          className="group relative overflow-hidden rounded-xl p-4 text-left text-white shadow-md transition-transform hover:scale-[1.02]"
          style={{ background: "linear-gradient(135deg, #7c3aed 0%, #a855f7 100%)" }}
        >
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-white/20 flex items-center justify-center backdrop-blur-sm">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <p className="font-semibold text-sm">{t("users.action.block")}</p>
              <p className="text-xs text-white/80 mt-0.5">{t("users.action.block_desc")}</p>
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => navigate("/ReportsCenter")}
          className="group relative overflow-hidden rounded-xl p-4 text-left text-white shadow-md transition-transform hover:scale-[1.02]"
          style={{ background: "linear-gradient(135deg, #059669 0%, #10b981 100%)" }}
        >
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-white/20 flex items-center justify-center backdrop-blur-sm">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div>
              <p className="font-semibold text-sm">{t("users.action.reports")}</p>
              <p className="text-xs text-white/80 mt-0.5">{t("users.action.reports_desc")}</p>
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => navigate("/Settings")}
          className="group relative overflow-hidden rounded-xl p-4 text-left text-white shadow-md transition-transform hover:scale-[1.02]"
          style={{ background: "linear-gradient(135deg, #334155 0%, #475569 100%)" }}
        >
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-white/20 flex items-center justify-center backdrop-blur-sm">
              <Settings2 className="w-5 h-5" />
            </div>
            <div>
              <p className="font-semibold text-sm">{t("users.action.settings")}</p>
              <p className="text-xs text-white/80 mt-0.5">{t("users.action.settings_desc")}</p>
            </div>
          </div>
        </button>
      </div>
    </div>
  );
}