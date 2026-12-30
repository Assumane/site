import React, { useState, useMemo, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Search,
  Link2,
  Link2Off,
  Loader2,
  AlertTriangle,
  ShieldCheck,
  Mail,
  MapPin,
  User as UserIcon,
  Wrench,
  Check,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const regionFromCorridor = (corridor) => {
  if (corridor === "Norte") return "NORTE";
  if (corridor === "Centro") return "CENTRO";
  if (corridor === "Sul") return "SUL";
  return "GERAL";
};

function Selectable({
  icon: Icon,
  title,
  subtitle,
  meta,
  selected,
  onClick,
  accent = "blue",
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "w-full text-left rounded-xl border p-3 transition-colors flex items-start gap-3",
        selected
          ? "border-blue-500 bg-blue-500/10"
          : "border-white/10 bg-white/5 hover:bg-white/10"
      )}
    >
      <div
        className={cn(
          "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
          selected ? "bg-blue-500/20 text-blue-300" : "bg-white/10 text-slate-300"
        )}
      >
        <Icon className="h-4 w-4" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-white">{title}</p>
        {subtitle && (
          <p className="truncate text-xs text-slate-400">{subtitle}</p>
        )}
        {meta && (
          <div className="mt-1 flex flex-wrap gap-1">{meta}</div>
        )}
      </div>
      {selected && <Check className="h-4 w-4 text-blue-400 mt-0.5 shrink-0" />}
    </button>
  );
}

export default function LinkUserTechnicianDialog({
  open,
  onOpenChange,
  presetUser = null,
  presetTechnician = null,
}) {
  const queryClient = useQueryClient();
  const [searchUser, setSearchUser] = useState("");
  const [searchTech, setSearchTech] = useState("");
  const [selectedUserId, setSelectedUserId] = useState(null);
  const [selectedTechId, setSelectedTechId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) {
      setSearchUser("");
      setSearchTech("");
      setSelectedUserId(null);
      setSelectedTechId(null);
      setLoading(false);
      setError("");
    }
  }, [open]);

  useEffect(() => {
    if (open && presetUser) setSelectedUserId(presetUser.id);
  }, [open, presetUser]);

  useEffect(() => {
    if (open && presetTechnician) setSelectedTechId(presetTechnician.id);
  }, [open, presetTechnician]);

  const { data: users = [] } = useQuery({
    queryKey: ["users"],
    queryFn: () => base44.entities.User.list(),
    enabled: open,
  });

  const { data: technicians = [] } = useQuery({
    queryKey: ["technicians"],
    queryFn: () => base44.entities.Technician.list("-created_date"),
    enabled: open,
  });

  const selectedUser = useMemo(
    () => users.find((u) => u.id === selectedUserId) || null,
    [users, selectedUserId]
  );
  const selectedTech = useMemo(
    () => technicians.find((t) => t.id === selectedTechId) || null,
    [technicians, selectedTechId]
  );

  const userLinkedElsewhere = useMemo(() => {
    if (!selectedUserId) return null;
    return (
      technicians.find(
        (t) => t.user_id === selectedUserId && t.id !== selectedTechId
      ) || null
    );
  }, [technicians, selectedUserId, selectedTechId]);

  const techLinkedElsewhere = useMemo(() => {
    if (!selectedTech) return null;
    if (!selectedTech.user_id) return null;
    if (selectedUserId && selectedTech.user_id === selectedUserId) return null;
    return selectedTech.user_id;
  }, [selectedTech, selectedUserId]);

  const isAlreadyLinked =
    selectedTech &&
    selectedUserId &&
    selectedTech.user_id === selectedUserId;

  const canLink =
    selectedUser &&
    selectedTech &&
    !userLinkedElsewhere &&
    !techLinkedElsewhere &&
    !loading;

  const filteredUsers = useMemo(() => {
    const q = searchUser.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        (u.full_name || "").toLowerCase().includes(q) ||
        (u.email || "").toLowerCase().includes(q)
    );
  }, [users, searchUser]);

  const filteredTechs = useMemo(() => {
    const q = searchTech.trim().toLowerCase();
    if (!q) return technicians;
    return technicians.filter(
      (t) =>
        (t.name || "").toLowerCase().includes(q) ||
        (t.corporate_email || "").toLowerCase().includes(q)
    );
  }, [technicians, searchTech]);

  const refreshAll = () => {
    queryClient.invalidateQueries({ queryKey: ["technicians"] });
    queryClient.invalidateQueries({ queryKey: ["users"] });
    queryClient.invalidateQueries({ queryKey: ["workorders"] });
  };

  const handleLink = async () => {
    if (!canLink) return;
    setLoading(true);
    setError("");
    try {
      const res = await base44.functions.invoke("linkUserTechnician", {
        action: "link",
        technician_id: selectedTech.id,
        user_id: selectedUser.id,
      });
      if (res?.data?.conflict) {
        setError(res.data.error);
        return;
      }
      if (res?.data?.error) {
        setError(res.data.error);
        return;
      }
      toast.success(
        `Conta vinculada: ${selectedUser.full_name || selectedUser.email} ↔ ${selectedTech.name}`
      );
      refreshAll();
      onOpenChange(false);
    } catch (err) {
      setError(err?.message || "Não foi possível efectuar a vinculação.");
    } finally {
      setLoading(false);
    }
  };

  const handleUnlink = async () => {
    if (!selectedTech || !selectedTech.user_id) return;
    setLoading(true);
    setError("");
    try {
      const res = await base44.functions.invoke("linkUserTechnician", {
        action: "unlink",
        technician_id: selectedTech.id,
      });
      if (res?.data?.error) {
        setError(res.data.error);
        return;
      }
      toast.success(`Vinculação removida do técnico ${selectedTech.name}.`);
      refreshAll();
      onOpenChange(false);
    } catch (err) {
      setError(err?.message || "Não foi possível desvincular.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Link2 className="w-5 h-5 text-blue-500" />
            Vincular Conta de Utilizador
          </DialogTitle>
        </DialogHeader>

        <div className="grid gap-4 sm:grid-cols-2 py-2">
          {/* Utilizador */}
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-300">
              <UserIcon className="w-3.5 h-3.5" /> Conta de Utilizador
              {presetUser && (
                <Badge className="bg-blue-500/20 text-blue-300 text-[10px]">
                  predefinida
                </Badge>
              )}
            </div>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <Input
                placeholder="Buscar utilizador..."
                value={searchUser}
                onChange={(e) => setSearchUser(e.target.value)}
                className="pl-9 bg-white/80"
                disabled={!!presetUser}
              />
            </div>
            <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
              {filteredUsers.slice(0, 30).map((u) => {
                const initials =
                  (u.full_name || "")
                    .split(" ")
                    .map((n) => n[0])
                    .join("")
                    .toUpperCase()
                    .slice(0, 2) || "U";
                return (
                  <Selectable
                    key={u.id}
                    icon={UserIcon}
                    title={u.full_name || "—"}
                    subtitle={u.email}
                    selected={selectedUserId === u.id}
                    onClick={() => !presetUser && setSelectedUserId(u.id)}
                    meta={
                      <>
                        {u.role && (
                          <Badge className="bg-slate-500/20 text-slate-200 text-[10px]">
                            {u.role}
                          </Badge>
                        )}
                        {(u.corridor || u.region) && (
                          <Badge className="bg-slate-500/20 text-slate-200 text-[10px]">
                            <MapPin className="w-2.5 h-2.5 mr-1" />
                            {u.corridor || u.region}
                          </Badge>
                        )}
                      </>
                    }
                  />
                );
              })}
              {filteredUsers.length === 0 && (
                <p className="py-4 text-center text-xs text-slate-500">
                  Nenhum utilizador encontrado.
                </p>
              )}
            </div>
          </div>

          {/* Técnico */}
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-300">
              <Wrench className="w-3.5 h-3.5" /> Ficha de Técnico
              {presetTechnician && (
                <Badge className="bg-blue-500/20 text-blue-300 text-[10px]">
                  predefinida
                </Badge>
              )}
            </div>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <Input
                placeholder="Buscar técnico..."
                value={searchTech}
                onChange={(e) => setSearchTech(e.target.value)}
                className="pl-9 bg-white/80"
                disabled={!!presetTechnician}
              />
            </div>
            <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
              {filteredTechs.slice(0, 30).map((t) => {
                const linked = !!t.user_id;
                return (
                  <Selectable
                    key={t.id}
                    icon={Wrench}
                    title={t.name}
                    subtitle={t.corporate_email || "Sem e-mail corporativo"}
                    selected={selectedTechId === t.id}
                    onClick={() =>
                      !presetTechnician && setSelectedTechId(t.id)
                    }
                    meta={
                      <>
                        {t.corridor && (
                          <Badge className="bg-slate-500/20 text-slate-200 text-[10px]">
                            <MapPin className="w-2.5 h-2.5 mr-1" />
                            {t.corridor}
                          </Badge>
                        )}
                        <Badge
                          className={cn(
                            "text-[10px]",
                            linked
                              ? "bg-emerald-500/20 text-emerald-300"
                              : "bg-amber-500/20 text-amber-300"
                          )}
                        >
                          {linked ? "Associado" : "Sem conta"}
                        </Badge>
                      </>
                    }
                  />
                );
              })}
              {filteredTechs.length === 0 && (
                <p className="py-4 text-center text-xs text-slate-500">
                  Nenhum técnico encontrado.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Pré-visualização + conflitos */}
        {selectedUser && selectedTech && (
          <div className="rounded-xl border border-white/10 bg-white/5 p-4 space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-300">
              Pré-visualização da associação
            </p>
            <div className="grid gap-2 text-xs sm:grid-cols-2">
              <div className="rounded-lg bg-white/5 p-2">
                <p className="text-slate-400">Utilizador</p>
                <p className="font-medium text-white">
                  {selectedUser.full_name || "—"}
                </p>
                <p className="text-slate-400">{selectedUser.email}</p>
                <p className="text-slate-400">
                  Região: {selectedUser.region || regionFromCorridor(selectedUser.corridor) || "GERAL"}
                </p>
              </div>
              <div className="rounded-lg bg-white/5 p-2">
                <p className="text-slate-400">Técnico</p>
                <p className="font-medium text-white">{selectedTech.name}</p>
                <p className="text-slate-400">
                  {selectedTech.corporate_email || "—"}
                </p>
                <p className="text-slate-400">
                  Corredor: {selectedTech.corridor || "—"}
                </p>
              </div>
            </div>

            {isAlreadyLinked && (
              <div className="flex items-center gap-2 text-xs text-emerald-300">
                <Check className="w-4 h-4" />
                Esta conta já está vinculada a este técnico.
              </div>
            )}

            {userLinkedElsewhere && (
              <div className="flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-2 text-xs text-red-200">
                <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>
                  Esta conta já está vinculada ao técnico{" "}
                  <strong>{userLinkedElsewhere.name}</strong>. Desvincule-o
                  primeiro.
                </span>
              </div>
            )}

            {techLinkedElsewhere && (
              <div className="flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-2 text-xs text-red-200">
                <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>
                  Este técnico já está vinculado a outra conta. Desvincule-o
                  primeiro (botão abaixo).
                </span>
              </div>
            )}
          </div>
        )}

        {error && (
          <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-2 text-xs text-red-200">
            {error}
          </div>
        )}

        <DialogFooter className="flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-[11px] text-slate-400">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            Associação permanente por ID · registada no auditoria
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={loading}
            >
              Cancelar
            </Button>
            {selectedTech?.user_id && !isAlreadyLinked && (
              <Button
                variant="outline"
                onClick={handleUnlink}
                disabled={loading}
                className="border-red-500/30 text-red-300 hover:bg-red-500/10"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <Link2Off className="w-4 h-4 mr-2" />
                )}
                Desvincular
              </Button>
            )}
            <Button
              onClick={handleLink}
              disabled={!canLink || loading || isAlreadyLinked}
              className="bg-blue-600 hover:bg-blue-700"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Link2 className="w-4 h-4 mr-2" />
              )}
              Confirmar Vinculação
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}