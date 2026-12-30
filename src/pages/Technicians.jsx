import { useState, useMemo, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Search, Loader2, Users, AlertTriangle, RefreshCw } from "lucide-react";
import TechnicianCard from "@/components/technicians/TechnicianCard";
import TechnicianForm from "@/components/technicians/TechnicianForm";
import LinkUserTechnicianDialog from "@/components/users/LinkUserTechnicianDialog";
import { findAmbiguousEmails, getAssociationStatus } from "@/lib/technicianLink";
import { cn } from "@/lib/utils";

export default function Technicians() {
  const [formOpen, setFormOpen] = useState(false);
  const [editingTechnician, setEditingTechnician] = useState(null);
  const [search, setSearch] = useState("");
  const [corridorFilter, setCorridorFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [currentUser, setCurrentUser] = useState(null);
  const [syncing, setSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState(null);
  const [linkTech, setLinkTech] = useState(null);

  const queryClient = useQueryClient();

  useEffect(() => { base44.auth.me().then(setCurrentUser).catch(() => {}); }, []);
  const userIsAdmin = currentUser?.role === "admin" || currentUser?.role === "super_admin";
  const userCorridor = currentUser?.role === "tecnico" ? currentUser?.corridor : null;

  const { data: technicians = [], isLoading } = useQuery({
    queryKey: ["technicians"],
    queryFn: () => base44.entities.Technician.list("-created_date"),
  });

  const createMutation = useMutation({
    mutationFn: (data) => base44.entities.Technician.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["technicians"] });
      setFormOpen(false);
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.Technician.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["technicians"] });
      setFormOpen(false);
      setEditingTechnician(null);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Technician.delete(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["technicians"] }),
  });

  const handleSubmit = (data) => {
    if (editingTechnician?.id) {
      updateMutation.mutate({ id: editingTechnician.id, data });
    } else {
      createMutation.mutate(data);
    }
  };

  const handleEdit = (tech) => {
    setEditingTechnician(tech);
    setFormOpen(true);
  };

  const ambiguousEmails = useMemo(() => findAmbiguousEmails(technicians), [technicians]);
  const ambiguousIds = useMemo(
    () => new Set(ambiguousEmails.flatMap((a) => a.technicians.map((t) => t.id))),
    [ambiguousEmails]
  );

  // Sincroniza assigned_user_id nas Ordens de Trabalho existentes, espelhando
  // o user_id do técnico atribuído. Acção administrativa (one-time / manutenção).
  const handleSyncAssignments = async () => {
    if (syncing) return;
    setSyncing(true);
    setSyncResult(null);
    try {
      const orders = await base44.entities.WorkOrder.list("-created_date", 500);
      const techMap = new Map(technicians.map((t) => [t.id, t]));
      const toUpdate = orders
        .filter((o) => o.technician_id && !o.assigned_user_id)
        .map((o) => {
          const tech = techMap.get(o.technician_id);
          const uid = tech?.user_id || "";
          return uid ? { id: o.id, assigned_user_id: uid } : null;
        })
        .filter(Boolean);

      if (toUpdate.length === 0) {
        setSyncResult({ ok: true, count: 0 });
      } else {
        await base44.entities.WorkOrder.bulkUpdate(toUpdate);
        setSyncResult({ ok: true, count: toUpdate.length });
        queryClient.invalidateQueries({ queryKey: ["workorders"] });
      }
    } catch (e) {
      setSyncResult({ ok: false, error: e?.message || "Falha ao sincronizar" });
    } finally {
      setSyncing(false);
    }
  };

  const filteredTechnicians = useMemo(() => {
    return technicians.filter((tech) => {
      if (userCorridor && tech.corridor !== userCorridor) return false;
      const matchesSearch = tech.name?.toLowerCase().includes(search.toLowerCase()) ||
        tech.training_area?.toLowerCase().includes(search.toLowerCase());
      const matchesCorridor = corridorFilter === "all" || tech.corridor === corridorFilter;
      const matchesStatus = statusFilter === "all" || tech.status === statusFilter;
      return matchesSearch && matchesCorridor && matchesStatus;
    });
  }, [technicians, search, corridorFilter, statusFilter, userCorridor]);

  return (
    <div className="min-h-screen bg-transparent">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
          <div>
            <h1 className="text-2xl font-bold text-white drop-shadow">Técnicos</h1>
            <p className="text-slate-300 mt-1 text-sm">{technicians.length} técnico(s) registado(s)</p>
          </div>
          <div className="flex items-center gap-2">
            {userIsAdmin && (
              <Button
                variant="outline"
                onClick={handleSyncAssignments}
                disabled={syncing}
                className="border-white/20 text-white hover:bg-white/10"
              >
                <RefreshCw className={cn("w-4 h-4 mr-2", syncing && "animate-spin")} />
                {syncing ? "A sincronizar..." : "Sincronizar associação"}
              </Button>
            )}
            <Button
              onClick={() => {
                setEditingTechnician(null);
                setFormOpen(true);
              }}
              className="bg-blue-600 hover:bg-blue-700"
            >
              <Plus className="w-4 h-4 mr-2" />
              Novo Técnico
            </Button>
          </div>
        </div>

        {/* Sync result / ambiguity warnings */}
        {syncResult && (
          <div className={cn(
            "mb-4 rounded-xl border p-3 text-sm",
            syncResult.ok
              ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-200"
              : "border-red-400/30 bg-red-500/10 text-red-200"
          )}>
            {syncResult.ok
              ? syncResult.count > 0
                ? `Associação sincronizada em ${syncResult.count} ordem(ns) de trabalho.`
                : "Todas as ordens já têm associação atribuída."
              : `Erro: ${syncResult.error}`}
          </div>
        )}

        {ambiguousEmails.length > 0 && (
          <div className="mb-4 rounded-xl border border-amber-400/30 bg-amber-500/10 p-3 text-sm text-amber-200">
            <div className="flex items-center gap-2 font-medium mb-1">
              <AlertTriangle className="w-4 h-4" />
              E-mails duplicados — associação ambígua
            </div>
            <p className="text-xs text-amber-100/80">
              Existem técnicos partilhando o mesmo e-mail corporativo. A associação à conta de utilizador fica ambígua e deve ser corrigida antes de activar tarefas:
            </p>
            <ul className="mt-2 space-y-1 text-xs">
              {ambiguousEmails.map((a) => (
                <li key={a.email}>
                  <span className="font-mono text-amber-100">{a.email}</span> —{" "}
                  {a.technicians.map((t) => t.name).join(", ")}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Filters */}
        <div className="bg-white/10 backdrop-blur-sm rounded-xl border border-white/10 p-4 mb-6">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <Input placeholder="Buscar por nome ou área..." value={search} onChange={e => setSearch(e.target.value)} className="pl-10 bg-white/80" />
            </div>
            <Select value={corridorFilter} onValueChange={setCorridorFilter}>
              <SelectTrigger className="w-36 bg-white/80"><SelectValue placeholder="Corredor" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                <SelectItem value="Norte">Norte</SelectItem>
                <SelectItem value="Centro">Centro</SelectItem>
                <SelectItem value="Sul">Sul</SelectItem>
              </SelectContent>
            </Select>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-36 bg-white/80"><SelectValue placeholder="Estado" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                <SelectItem value="available">Disponível</SelectItem>
                <SelectItem value="busy">Ocupado</SelectItem>
                <SelectItem value="off_duty">Folga</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Technicians List */}
        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-blue-400" />
          </div>
        ) : filteredTechnicians.length === 0 ? (
          <div className="text-center py-20">
            <Users className="w-12 h-12 text-slate-400 mx-auto mb-3" />
            <p className="text-slate-300">Nenhum técnico encontrado</p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {filteredTechnicians.map((tech) => {
              const supervisor = technicians.find(t => t.id === tech.supervisor_id);
              return (
                <TechnicianCard
                  key={tech.id}
                  technician={tech}
                  onEdit={handleEdit}
                  onDelete={id => deleteMutation.mutate(id)}
                  onLinkUser={setLinkTech}
                  supervisorName={supervisor?.name}
                  isAdmin={userIsAdmin}
                  association={getAssociationStatus(tech, ambiguousEmails)}
                />
              );
            })}
          </div>
        )}

        <TechnicianForm
          open={formOpen}
          onOpenChange={setFormOpen}
          onSubmit={handleSubmit}
          initialData={editingTechnician}
          isLoading={createMutation.isPending || updateMutation.isPending}
          allTechnicians={technicians}
        />

        <LinkUserTechnicianDialog
          open={!!linkTech}
          onOpenChange={(open) => {
            if (!open) setLinkTech(null);
          }}
          presetTechnician={linkTech}
        />
      </div>
    </div>
  );
}