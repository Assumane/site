import { useState, useMemo, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Plus, Search, Loader2, UserCheck, MapPin, Phone, Mail, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const CORRIDOR_COLORS = {
  Norte: "bg-blue-100 text-blue-700",
  Centro: "bg-purple-100 text-purple-700",
  Sul: "bg-orange-100 text-orange-700",
};

const CARGOS = ["Supervisor", "Gestor", "Técnico de Economato", "Técnico de Manutenção", "Operador de Sistema"];

const DEFAULT = {
  name: "", cargo: "", corridor: "", site: "", corporate_email: "", phone: "", id_number: "", status: "active", notes: "",
};

function SupervisorForm({ open, onOpenChange, onSubmit, initialData, isLoading }) {
  const [form, setForm] = useState({ ...DEFAULT });

  useState(() => {
    setForm(initialData ? { ...DEFAULT, ...initialData } : { ...DEFAULT });
  }, [initialData, open]);

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{initialData?.id ? "Editar Supervisor" : "Novo Supervisor"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={e => { e.preventDefault(); onSubmit(form); }} className="space-y-4 mt-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1 col-span-2">
              <Label>Nome *</Label>
              <Input value={form.name} onChange={e => set("name", e.target.value)} placeholder="Nome completo" required />
            </div>
            <div className="space-y-1 col-span-2">
              <Label>Cargo *</Label>
              <Select value={form.cargo || "_none"} onValueChange={v => set("cargo", v === "_none" ? "" : v)}>
                <SelectTrigger><SelectValue placeholder="Seleccionar cargo" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="_none">—</SelectItem>
                  {CARGOS.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Corredor *</Label>
              <Input value={form.site} onChange={e => set("site", e.target.value)} placeholder="Ex: Terminal Norte A" />
            </div>
            <div className="space-y-1">
              <Label>Email (para alertas) *</Label>
              <Input type="email" value={form.corporate_email} onChange={e => set("corporate_email", e.target.value)} placeholder="email@mects.com" required />
            </div>
            <div className="space-y-1">
              <Label>Telefone</Label>
              <Input value={form.phone} onChange={e => set("phone", e.target.value)} placeholder="+258 84..." />
            </div>
            <div className="space-y-1">
              <Label>Nº de Identificação / BI</Label>
              <Input value={form.id_number} onChange={e => set("id_number", e.target.value)} placeholder="BI ou ID" />
            </div>
            <div className="space-y-1">
              <Label>Estado</Label>
              <Select value={form.status} onValueChange={v => set("status", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Activo</SelectItem>
                  <SelectItem value="inactive">Inactivo</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1">
            <Label>Observações</Label>
            <Textarea value={form.notes} onChange={e => set("notes", e.target.value)} rows={2} placeholder="Notas..." />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" disabled={isLoading} className="bg-blue-600 hover:bg-blue-700">
              {isLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {initialData?.id ? "Guardar" : "Registar Supervisor"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function Supervisors() {
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [search, setSearch] = useState("");
  const [corridorFilter, setCorridorFilter] = useState("all");
  const [currentUser, setCurrentUser] = useState(null);
  const queryClient = useQueryClient();

  useEffect(() => { base44.auth.me().then(setCurrentUser).catch(() => {}); }, []);
  const isAdmin = currentUser?.role === "admin";

  const { data: supervisors = [], isLoading } = useQuery({
    queryKey: ["supervisors"],
    queryFn: () => base44.entities.Supervisor.list("-created_date"),
  });

  const createMutation = useMutation({
    mutationFn: (data) => base44.entities.Supervisor.create(data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["supervisors"] }); setFormOpen(false); toast.success("Supervisor registado!"); },
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.Supervisor.update(id, data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["supervisors"] }); setFormOpen(false); setEditing(null); toast.success("Supervisor actualizado!"); },
  });
  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Supervisor.delete(id),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["supervisors"] }); toast.success("Supervisor eliminado!"); },
  });

  const handleSubmit = (data) => {
    if (editing?.id) updateMutation.mutate({ id: editing.id, data });
    else createMutation.mutate(data);
  };

  const filtered = useMemo(() => supervisors.filter(s => {
    const matchSearch = s.name?.toLowerCase().includes(search.toLowerCase()) ||
      s.site?.toLowerCase().includes(search.toLowerCase());
    const matchCorridor = corridorFilter === "all" || s.corridor === corridorFilter;
    return matchSearch && matchCorridor;
  }), [supervisors, search, corridorFilter]);

  return (
    <div className="min-h-screen bg-transparent">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
          <div>
            <h1 className="text-2xl font-bold text-white drop-shadow">Supervisores</h1>
            <p className="text-slate-300 mt-1 text-sm">{supervisors.length} supervisor(es) registado(s)</p>
          </div>
          <Button onClick={() => { setEditing(null); setFormOpen(true); }} className="bg-blue-600 hover:bg-blue-700">
            <Plus className="w-4 h-4 mr-2" />Novo Supervisor
          </Button>
        </div>

        <div className="bg-white/10 backdrop-blur-sm rounded-xl border border-white/10 p-4 mb-6">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <Input placeholder="Buscar por nome ou site..." value={search} onChange={e => setSearch(e.target.value)} className="pl-10 bg-white/80" />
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
          </div>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-blue-400" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-20">
            <UserCheck className="w-12 h-12 text-slate-400 mx-auto mb-3" />
            <p className="text-slate-300">Nenhum supervisor encontrado</p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map(s => (
              <Card key={s.id} className="bg-white/95 border-0 shadow-sm hover:shadow-md transition-all">
                <CardContent className="p-5">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center">
                        <UserCheck className="w-5 h-5 text-blue-500" />
                      </div>
                      <div>
                        <p className="font-semibold text-slate-800">{s.name}</p>
                        {s.cargo && <p className="text-xs text-slate-500 mb-0.5">{s.cargo}</p>}
                        <Badge className={cn("text-xs mt-0.5", CORRIDOR_COLORS[s.corridor] || "bg-slate-100 text-slate-600")}>
                          <MapPin className="w-3 h-3 mr-1" />{s.corridor}
                        </Badge>
                      </div>
                    </div>
                    <div className="flex gap-1">
                      <Button size="icon" variant="ghost" className="h-7 w-7 text-slate-400 hover:text-blue-600"
                        onClick={() => { setEditing(s); setFormOpen(true); }}>
                        <Pencil className="w-3.5 h-3.5" />
                      </Button>
                      {isAdmin && (
                        <Button size="icon" variant="ghost" className="h-7 w-7 text-slate-400 hover:text-red-500"
                          onClick={() => { if (confirm("Eliminar supervisor?")) deleteMutation.mutate(s.id); }}>
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>
                  <div className="space-y-1 text-xs text-slate-500">
                    {s.site && <p className="flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5 text-slate-400" />{s.site}</p>}
                    {s.corporate_email && <p className="flex items-center gap-1.5"><Mail className="w-3.5 h-3.5 text-slate-400" />{s.corporate_email}</p>}
                    {s.phone && <p className="flex items-center gap-1.5"><Phone className="w-3.5 h-3.5 text-slate-400" />{s.phone}</p>}
                  </div>
                  {s.status === "inactive" && (
                    <Badge className="mt-2 text-xs bg-red-100 text-red-600">Inactivo</Badge>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        <SupervisorForm
          open={formOpen}
          onOpenChange={setFormOpen}
          onSubmit={handleSubmit}
          initialData={editing}
          isLoading={createMutation.isPending || updateMutation.isPending}
        />
      </div>
    </div>
  );
}