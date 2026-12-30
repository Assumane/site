import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Users,
  UserPlus,
  Search,
  MoreVertical,
  ShieldCheck,
  Wrench,
  User,
  Mail,
  Loader2,
  AlertTriangle,
  Check,
  X,
  Power,
  Trash2,
  Clock,
} from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";
import { pt } from "date-fns/locale";
import { cn } from "@/lib/utils";
import PermissionsDialog from "@/components/users/PermissionsDialog";
import LinkUserTechnicianDialog from "@/components/users/LinkUserTechnicianDialog";
import RecentUsersTable from "@/components/users/RecentUsersTable";
import { useTranslation } from "@/lib/i18n";
import { Link2 } from "lucide-react";

const ROLE_CONFIG = {
  admin: {
    label: "Administrador",
    color: "bg-red-500/20 text-red-300 border-red-500/30",
    icon: ShieldCheck,
  },
  gestor: {
    label: "Gestor",
    color: "bg-amber-500/20 text-amber-300 border-amber-500/30",
    icon: Users,
  },
  tecnico: {
    label: "Técnico",
    color: "bg-blue-500/20 text-blue-300 border-blue-500/30",
    icon: Wrench,
  },
  user: {
    label: "Utilizador",
    color: "bg-slate-500/20 text-slate-300 border-slate-500/30",
    icon: User,
  },
};

const APPROVAL_CONFIG = {
  pending: {
    label: "Pendente de aprovação",
    color: "bg-amber-500/20 text-amber-300 border-amber-500/30",
  },
  approved: {
    label: "Aprovado",
    color: "bg-emerald-500/20 text-emerald-300 border-emerald-500/30",
  },
  rejected: {
    label: "Rejeitado",
    color: "bg-red-500/20 text-red-300 border-red-500/30",
  },
};

const CORRIDOR_COLORS = {
  Norte: "bg-blue-500/20 text-blue-300",
  Centro: "bg-green-500/20 text-green-300",
  Sul: "bg-orange-500/20 text-orange-300",
};

function InviteDialog({ open, onOpenChange, currentUserRole }) {
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("user");
  const [appRole, setAppRole] = useState("tecnico");
  const [corridor, setCorridor] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) {
      setEmail("");
      setRole("user");
      setAppRole("tecnico");
      setCorridor("");
    }
  }, [open]);

  const handleInvite = async () => {
    if (!email.trim()) {
      toast.error(t("users.enter_valid_email"));
      return;
    }

    setLoading(true);

    try {
      const inviteSystemRole = role === "admin" ? "admin" : "user";

      await base44.users.inviteUser(
        email.trim(),
        inviteSystemRole
      );

      // Marcar o utilizador como pendente para validar o convite ao definir a palavra-passe.
      try {
        await base44.functions.invoke("markInvitedPending", {
          email: email.trim().toLowerCase(),
        });
      } catch (e) {
        // Não bloqueia o convite; o administrador pode definir o estado manualmente.
      }

      toast.success(
        t("users.invite_sent", { email: email.trim() })
      );

      onOpenChange(false);
    } catch (error) {
      toast.error(
        t("users.invite_error", { error: error?.message || "" })
      );
    } finally {
      setLoading(false);
    }
  };

  const availableRoles =
    currentUserRole === "admin" ||
    currentUserRole === "super_admin"
      ? Object.entries(ROLE_CONFIG)
      : Object.entries(ROLE_CONFIG).filter(
          ([key]) => key !== "admin"
        );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserPlus className="w-5 h-5 text-blue-500" />
            {t("users.invite")}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label>{t("users.email")}</Label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <Input
                type="email"
                placeholder="email@exemplo.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="pl-9"
                onKeyDown={(event) => {
                  if (event.key === "Enter") handleInvite();
                }}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>{t("users.role_label")}</Label>
            <Select value={role} onValueChange={setRole}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {availableRoles.map(([key, value]) => (
                  <SelectItem key={key} value={key}>
                    <div className="flex items-center gap-2">
                      <value.icon className="w-4 h-4" />
                      {value.label}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <p className="text-xs text-slate-500">
              {t("users.invite_hint")}
            </p>
          </div>

          {(role === "tecnico" || role === "gestor") && (
            <div className="space-y-1.5">
              <Label>{t("users.corridor_optional")}</Label>
              <Select
                value={corridor}
                onValueChange={setCorridor}
              >
                <SelectTrigger>
                  <SelectValue placeholder={t("corridor.norte") + " / " + t("corridor.centro") + " / " + t("corridor.sul")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Norte">Norte</SelectItem>
                  <SelectItem value="Centro">Centro</SelectItem>
                  <SelectItem value="Sul">Sul</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={loading}
          >
            {t("common.cancel")}
          </Button>
          <Button
            onClick={handleInvite}
            disabled={loading}
            className="bg-blue-600 hover:bg-blue-700"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin mr-2" />
            ) : (
              <UserPlus className="w-4 h-4 mr-2" />
            )}
            {t("users.send_invite")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function EditRoleDialog({
  user,
  open,
  onOpenChange,
  onSave,
  currentUserRole,
}) {
  const { t } = useTranslation();
  const [role, setRole] = useState(user?.role || "user");
  const [corridor, setCorridor] = useState(user?.corridor || "");
  const [region, setRegion] = useState(user?.region || "GERAL");
  const [loading, setLoading] = useState(false);

  const REGION_CORRIDOR_MAP = {
    SUL: "Sul",
    CENTRO: "Centro",
    NORTE: "Norte",
    GERAL: "",
  };

  useEffect(() => {
    if (user) {
      setRole(user.role || "user");
      setCorridor(user.corridor || "");
      setRegion(user.region || "GERAL");
    }
  }, [user]);

  const handleSave = async () => {
    if (!user) return;

    setLoading(true);

    try {
      const mappedCorridor =
        REGION_CORRIDOR_MAP[region] || corridor;

      await onSave(user.id, {
        role,
        region,
        corridor: mappedCorridor || undefined,
      });

      onOpenChange(false);
    } finally {
      setLoading(false);
    }
  };

  const availableRoles =
    currentUserRole === "admin" ||
    currentUserRole === "super_admin"
      ? Object.entries(ROLE_CONFIG)
      : Object.entries(ROLE_CONFIG).filter(
          ([key]) => key !== "admin"
        );

  if (!user) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {t("users.edit_role_title", { name: user.full_name })}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label>{t("users.role_label")}</Label>
            <Select value={role} onValueChange={setRole}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {availableRoles.map(([key, value]) => (
                  <SelectItem key={key} value={key}>
                    <div className="flex items-center gap-2">
                      <value.icon className="w-4 h-4" />
                      {value.label}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>{t("users.access_region")}</Label>
            <Select
              value={region}
              onValueChange={(value) => {
                setRegion(value);
                setCorridor(REGION_CORRIDOR_MAP[value] || "");
              }}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="SUL">SUL</SelectItem>
                <SelectItem value="CENTRO">CENTRO</SelectItem>
                <SelectItem value="NORTE">NORTE</SelectItem>
                <SelectItem value="GERAL">
                  {t("region.geral_full")}
                </SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-slate-500">
              {t("users.region_desc")}
            </p>
          </div>

          {region !== "GERAL" &&
            (role === "tecnico" || role === "gestor") && (
              <div className="space-y-1.5">
                <Label>{t("users.col.corridor")}</Label>
                <Select
                  value={corridor}
                  onValueChange={setCorridor}
                >
                  <SelectTrigger>
                    <SelectValue placeholder={t("users.no_corridor")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Norte">Norte</SelectItem>
                    <SelectItem value="Centro">Centro</SelectItem>
                    <SelectItem value="Sul">Sul</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

          <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 flex gap-2 text-sm text-amber-300">
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>
              {t("users.warning_role_change")}
            </span>
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={loading}
          >
            {t("common.cancel")}
          </Button>
          <Button
            onClick={handleSave}
            disabled={loading}
            className="bg-blue-600 hover:bg-blue-700"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin mr-2" />
            ) : (
              <Check className="w-4 h-4 mr-2" />
            )}
            {t("common.save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function UserRow({
  user,
  currentUser,
  onEditRole,
  onToggleActive,
  onPermissions,
  onDelete,
  onApproval,
  onLinkTechnician,
}) {
  const { t } = useTranslation();
  const role = ROLE_CONFIG[user.role] || ROLE_CONFIG.user;
  const RoleIcon = role.icon;

  const initials =
    user.full_name
      ?.split(" ")
      .map((name) => name[0])
      .join("")
      .toUpperCase()
      .slice(0, 2) || "U";

  const isMe = currentUser?.id === user.id;
  const isActive = user.active !== false;
  const isPrivileged =
    user.role === "admin" || user.role === "super_admin";

  const approvalStatus =
    APPROVAL_CONFIG[user.approval_status]
      ? user.approval_status
      : "pending";

  const approval = APPROVAL_CONFIG[approvalStatus];

  return (
    <div
      className={cn(
        "flex flex-col sm:flex-row sm:items-center gap-4 px-5 py-4 rounded-xl border transition-colors",
        isActive
          ? "bg-white/5 border-white/10 hover:bg-white/10"
          : "bg-red-500/5 border-red-500/20"
      )}
    >
      <Avatar className="w-10 h-10 shrink-0">
        <AvatarFallback
          className={cn(
            "text-white text-sm font-semibold",
            isActive ? "bg-blue-700" : "bg-slate-500"
          )}
        >
          {initials}
        </AvatarFallback>
      </Avatar>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span
            className={cn(
              "font-medium text-sm truncate",
              isActive
                ? "text-white"
                : "text-slate-400 line-through"
            )}
          >
            {user.full_name || "—"}
          </span>

          {isMe && (
            <span className="text-xs text-blue-400 font-medium">
              {t("users.me")}
            </span>
          )}

          {!isActive && (
            <Badge className="bg-red-500/20 text-red-300 border border-red-500/30 text-xs">
              {t("users.disabled_badge")}
            </Badge>
          )}
        </div>

        <span className="text-slate-400 text-xs truncate block">
          {user.email || "Email não disponível"}
        </span>

        <div className="flex gap-2 flex-wrap mt-2">
          <Badge className={`${approval.color} border text-xs`}>
            {approvalStatus === "pending" && (
              <Clock className="w-3 h-3 mr-1" />
            )}
            {approval.label}
          </Badge>
        </div>
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        <Badge
          className={`${role.color} border text-xs flex items-center gap-1`}
        >
          <RoleIcon className="w-3 h-3" />
          {role.label}
        </Badge>

        {user.region && (
          <Badge
            className={`text-xs ${
              user.region === "GERAL"
                ? "bg-purple-500/20 text-purple-300"
                : user.region === "NORTE"
                ? "bg-blue-500/20 text-blue-300"
                : user.region === "CENTRO"
                ? "bg-green-500/20 text-green-300"
                : "bg-orange-500/20 text-orange-300"
            }`}
          >
            {user.region}
          </Badge>
        )}

        {user.corridor && (
          <Badge
            className={`${
              CORRIDOR_COLORS[user.corridor] ||
              "bg-slate-500/20 text-slate-300"
            } text-xs`}
          >
            {user.corridor}
          </Badge>
        )}

        {user.created_date && (
          <span className="text-slate-500 text-xs hidden md:block">
            desde{" "}
            {format(new Date(user.created_date), "MMM yyyy", {
              locale: pt,
            })}
          </span>
        )}
      </div>

      {!isMe && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="text-slate-400 hover:text-white shrink-0"
            >
              <MoreVertical className="w-4 h-4" />
            </Button>
          </DropdownMenuTrigger>

          <DropdownMenuContent align="end">
            {(currentUser?.role === "admin" ||
              currentUser?.role === "super_admin") && (
              <>
                {approvalStatus !== "approved" && (
                  <DropdownMenuItem
                    onClick={() => onApproval(user, "approved")}
                    className="text-emerald-400"
                  >
                    <Check className="w-4 h-4 mr-2" />
                    {t("users.approve_access")}
                  </DropdownMenuItem>
                )}

                {approvalStatus !== "rejected" && (
                  <DropdownMenuItem
                    onClick={() => onApproval(user, "rejected")}
                    className="text-red-400"
                  >
                    <X className="w-4 h-4 mr-2" />
                    {t("users.reject_access")}
                  </DropdownMenuItem>
                )}

                <DropdownMenuSeparator />
              </>
            )}

            <DropdownMenuItem onClick={() => onEditRole(user)}>
              <Wrench className="w-4 h-4 mr-2" />
              {t("users.edit_role")}
            </DropdownMenuItem>

            <DropdownMenuItem onClick={() => onPermissions(user)}>
              <ShieldCheck className="w-4 h-4 mr-2" />
              {t("users.permissions_module")}
            </DropdownMenuItem>

            {(currentUser?.role === "admin" ||
              currentUser?.role === "super_admin") && (
              <DropdownMenuItem onClick={() => onLinkTechnician(user)}>
                <Link2 className="w-4 h-4 mr-2" />
                {t("users.link_technician")}
              </DropdownMenuItem>
            )}

            {!isPrivileged && (
              <>
                <DropdownMenuItem
                  className={
                    isActive ? "text-red-400" : "text-emerald-400"
                  }
                  onClick={() => onToggleActive(user, !isActive)}
                >
                  <Power className="w-4 h-4 mr-2" />
                  {isActive ? t("users.deactivate") : t("users.activate")}
                </DropdownMenuItem>

                <DropdownMenuItem
                  className="text-red-400 focus:text-red-400"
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
  );
}

export default function UsersPage() {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [approvalFilter, setApprovalFilter] = useState("all");
  const [inviteOpen, setInviteOpen] = useState(false);
  const [editUser, setEditUser] = useState(null);
  const [permsUser, setPermsUser] = useState(null);
  const [deleteUser, setDeleteUser] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [linkUser, setLinkUser] = useState(null);

  const queryClient = useQueryClient();

  useEffect(() => {
    base44.auth.me().then(setCurrentUser).catch(() => {});
  }, []);

  const {
    data: users = [],
    isLoading,
  } = useQuery({
    queryKey: ["users"],
    queryFn: () => base44.entities.User.list(),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) =>
      base44.entities.User.update(id, data),

    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["users"] });
    },

    onError: (error) => {
      toast.error(
        t("users.update_error", { error: error?.message || "" })
      );
    },
  });

  const handleSaveRole = async (id, data) => {
    await updateMutation.mutateAsync({ id, data });
    toast.success(t("users.profile_updated"));
  };

  const handleToggleActive = (user, active) => {
    updateMutation.mutate(
      { id: user.id, data: { active } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: ["users"] });
          toast.success(
            active
              ? t("users.activated")
              : t("users.deactivated")
          );
        },
      }
    );
  };

  const handleApproval = (user, approval_status) => {
    const isAdmin =
      currentUser?.role === "admin" ||
      currentUser?.role === "super_admin";

    if (!isAdmin) {
      toast.error(t("users.only_admin_approve"));
      return;
    }

    updateMutation.mutate(
      {
        id: user.id,
        data: { approval_status },
      },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: ["users"] });

          toast.success(
            approval_status === "approved"
              ? t("users.approval_success", { name: user.full_name || user.email })
              : t("users.rejection_success", { name: user.full_name || user.email })
          );
        },
      }
    );
  };

  const handleDeleteUser = async () => {
    if (!deleteUser) return;

    setDeleting(true);

    try {
      await base44.entities.User.delete(deleteUser.id);

      await queryClient.invalidateQueries({
        queryKey: ["users"],
      });

      toast.success(t("users.deleted", { name: deleteUser.full_name }));

      setDeleteUser(null);
    } catch (error) {
      toast.error(
        t("users.delete_error", { error: error?.message || "" })
      );
    } finally {
      setDeleting(false);
    }
  };

  const filtered = users.filter((user) => {
    const matchesSearch =
      user.full_name?.toLowerCase().includes(search.toLowerCase()) ||
      user.email?.toLowerCase().includes(search.toLowerCase());

    const matchesRole =
      roleFilter === "all" || user.role === roleFilter;

    const status =
      APPROVAL_CONFIG[user.approval_status]
        ? user.approval_status
        : "pending";

    const matchesApproval =
      approvalFilter === "all" || status === approvalFilter;

    return matchesSearch && matchesRole && matchesApproval;
  });

  const stats = Object.entries(ROLE_CONFIG).map(([key, config]) => ({
    key,
    ...config,
    count: users.filter(
      (user) => (user.role || "user") === key
    ).length,
  }));

  const pendingCount = users.filter(
    (user) =>
      !user.approval_status ||
      user.approval_status === "pending"
  ).length;

  const approvedCount = users.filter(
    (user) => user.approval_status === "approved"
  ).length;

  const rejectedCount = users.filter(
    (user) => user.approval_status === "rejected"
  ).length;

  const isAdmin =
    currentUser?.role === "admin" ||
    currentUser?.role === "super_admin";

  return (
    <div className="min-h-screen bg-transparent">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white drop-shadow">
              {t("users.title")}
            </h1>
            <p className="text-slate-300 text-sm mt-1">
              {t("users.registered_count", { count: users.length })}
            </p>
          </div>

          {isAdmin && (
            <Button
              onClick={() => setInviteOpen(true)}
              className="bg-blue-600 hover:bg-blue-700"
            >
              <UserPlus className="w-4 h-4 mr-2" />
              {t("users.invite")}
            </Button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {stats.map((stat) => {
            const Icon = stat.icon;

            return (
              <div
                key={stat.key}
                className="bg-white/10 backdrop-blur-sm border border-white/10 rounded-xl p-4 flex items-center gap-3"
              >
                <div className="w-9 h-9 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5 text-slate-300" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-white">
                    {stat.count}
                  </p>
                  <p className="text-xs text-slate-400">
                    {stat.label}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={() => setApprovalFilter("pending")}
            className="text-left bg-amber-500/10 border border-amber-500/20 rounded-xl p-4 hover:bg-amber-500/15"
          >
            <p className="text-sm text-amber-300">
              {t("users.pending_approval")}
            </p>
            <p className="text-2xl font-bold text-white mt-1">
              {pendingCount}
            </p>
          </button>

          <button
            type="button"
            onClick={() => setApprovalFilter("approved")}
            className="text-left bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-4 hover:bg-emerald-500/15"
          >
            <p className="text-sm text-emerald-300">
              {t("users.approved")}
            </p>
            <p className="text-2xl font-bold text-white mt-1">
              {approvedCount}
            </p>
          </button>

          <button
            type="button"
            onClick={() => setApprovalFilter("rejected")}
            className="text-left bg-red-500/10 border border-red-500/20 rounded-xl p-4 hover:bg-red-500/15"
          >
            <p className="text-sm text-red-300">
              {t("users.rejected_count")}
            </p>
            <p className="text-2xl font-bold text-white mt-1">
              {rejectedCount}
            </p>
          </button>
        </div>

        <div className="bg-white/10 backdrop-blur-sm rounded-xl border border-white/10 p-4 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <Input
              placeholder={t("users.search_placeholder")}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="pl-9 bg-white/80"
            />
          </div>

          <Select
            value={roleFilter}
            onValueChange={setRoleFilter}
          >
            <SelectTrigger className="w-full sm:w-44 bg-white/80">
                <SelectValue placeholder={t("users.all_roles")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("users.all_roles")}</SelectItem>
              {Object.entries(ROLE_CONFIG).map(([key, config]) => (
                <SelectItem key={key} value={key}>
                  {config.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={approvalFilter}
            onValueChange={setApprovalFilter}
          >
            <SelectTrigger className="w-full sm:w-52 bg-white/80">
                <SelectValue placeholder={t("users.all_statuses")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("users.all_statuses")}</SelectItem>
                <SelectItem value="pending">{t("users.pending_approval")}</SelectItem>
                <SelectItem value="approved">{t("users.approved")}</SelectItem>
                <SelectItem value="rejected">{t("users.rejected_count")}</SelectItem>
              </SelectContent>
          </Select>
        </div>

        <div className="bg-white/5 border border-white/10 rounded-xl p-4">
          <h2 className="text-sm font-semibold text-slate-300 mb-1 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-blue-400" />
            {t("users.permission_matrix")}
          </h2>

          <p className="text-xs text-slate-400 mb-3">
            {t("users.permission_matrix_desc")}
          </p>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-slate-400">
              <thead>
                <tr className="border-b border-white/10">
                  <th className="text-left py-2 pr-4 text-slate-300 font-medium">
                    {t("users.feature")}
                  </th>
                  {Object.entries(ROLE_CONFIG).map(([key, config]) => (
                    <th
                      key={key}
                      className="text-center py-2 px-3 text-slate-300 font-medium"
                    >
                      {config.label}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody className="divide-y divide-white/5">
                {[
                  { label: t("users.permission_matrix.rows.dashboard"), admin: true, gestor: true, tecnico: true, user: true },
                  { label: t("users.permission_matrix.rows.daily_report"), admin: true, gestor: true, tecnico: true, user: false },
                  { label: t("users.permission_matrix.rows.equipment"), admin: true, gestor: true, tecnico: true, user: false },
                  { label: t("users.permission_matrix.rows.parts_stock"), admin: true, gestor: true, tecnico: true, user: false },
                  { label: t("users.permission_matrix.rows.technicians"), admin: true, gestor: true, tecnico: false, user: false },
                  { label: t("users.permission_matrix.rows.preventive"), admin: true, gestor: true, tecnico: true, user: false },
                  { label: t("users.permission_matrix.rows.logistics"), admin: true, gestor: true, tecnico: true, user: false },
                  { label: t("users.permission_matrix.rows.supervisors"), admin: true, gestor: true, tecnico: false, user: false },
                  { label: t("users.permission_matrix.rows.users"), admin: true, gestor: false, tecnico: false, user: false },
                  { label: t("users.permission_matrix.rows.approve_logistics"), admin: true, gestor: true, tecnico: false, user: false },
                  { label: t("users.permission_matrix.rows.delete_reports"), admin: true, gestor: false, tecnico: false, user: false },
                ].map((row) => (
                  <tr key={row.label}>
                    <td className="py-2 pr-4 text-slate-300">
                      {row.label}
                    </td>
                    {["admin", "gestor", "tecnico", "user"].map(
                      (key) => (
                        <td
                          key={key}
                          className="text-center py-2 px-3"
                        >
                          {row[key] ? (
                            <Check className="w-4 h-4 text-green-400 mx-auto" />
                          ) : (
                            <X className="w-4 h-4 text-slate-600 mx-auto" />
                          )}
                        </td>
                      )
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-blue-400" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16">
            <Users className="w-12 h-12 text-slate-500 mx-auto mb-3" />
            <p className="text-slate-400">
              {t("users.no_users")}
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {filtered.map((user) => (
              <UserRow
                key={user.id}
                user={user}
                currentUser={currentUser}
                onEditRole={setEditUser}
                onToggleActive={handleToggleActive}
                onPermissions={setPermsUser}
                onDelete={setDeleteUser}
                onApproval={handleApproval}
                onLinkTechnician={setLinkUser}
              />
            ))}
          </div>
        )}

        {/* Tabela de Utilizadores Recentes + barra de acções (estilo dashboard) */}
        <RecentUsersTable
          users={filtered}
          currentUser={currentUser}
          onInvite={() => setInviteOpen(true)}
          onEditRole={setEditUser}
          onToggleActive={handleToggleActive}
          onPermissions={setPermsUser}
          onDelete={setDeleteUser}
          onApproval={handleApproval}
          onLinkTechnician={setLinkUser}
        />
      </div>

      <InviteDialog
        open={inviteOpen}
        onOpenChange={setInviteOpen}
        currentUserRole={currentUser?.role}
      />

      <EditRoleDialog
        user={editUser}
        open={!!editUser}
        onOpenChange={(open) => {
          if (!open) setEditUser(null);
        }}
        onSave={handleSaveRole}
        currentUserRole={currentUser?.role}
      />

      <PermissionsDialog
        user={permsUser}
        open={!!permsUser}
        onOpenChange={(open) => {
          if (!open) setPermsUser(null);
        }}
      />

      <LinkUserTechnicianDialog
        open={!!linkUser}
        onOpenChange={(open) => {
          if (!open) setLinkUser(null);
        }}
        presetUser={linkUser}
      />

      <AlertDialog
        open={!!deleteUser}
        onOpenChange={(open) => {
          if (!open && !deleting) setDeleteUser(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-red-400">
              <AlertTriangle className="w-5 h-5" />
              {t("users.delete_title")}
            </AlertDialogTitle>

            <AlertDialogDescription>
              {t("users.delete_confirm", {
                name: deleteUser?.full_name,
                email: deleteUser?.email,
              })}
              <br />
              <br />
              {t("common.irreversible")} {t("common.confirm")}.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>
              {t("common.cancel")}
            </AlertDialogCancel>

            <AlertDialogAction
              onClick={handleDeleteUser}
              disabled={deleting}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              {deleting ? (
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
              ) : (
                <Trash2 className="w-4 h-4 mr-2" />
              )}
              {t("users.delete_definitive")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}