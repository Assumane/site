import { useState, useMemo, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Plus, Truck, Search, Loader2, Package, User, MapPin, CheckCircle, Clock, XCircle, ShieldCheck, AlertTriangle, FileDown, X, ScanLine, Boxes } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { generateShipmentPDF } from "@/components/logistics/ShipmentPDF";
import QRScannerDialog from "@/components/equipment/QRScannerDialog";
import SealInventorySection from "@/components/logistics/SealInventorySection";
import { findSealByQR, logUnrecognizedQR } from "@/lib/qrValidation";

const STATUS_CONFIG = {
  pendente:  { label: "Pendente",  class: "bg-amber-100 text-amber-700",     icon: Clock },
  aprovado:  { label: "Aprovado",  class: "bg-emerald-100 text-emerald-700", icon: ShieldCheck },
  entregue:  { label: "Entregue",  class: "bg-green-100 text-green-800",     icon: CheckCircle },
  cancelado: { label: "Cancelado", class: "bg-red-100 text-red-700",         icon: XCircle },
};

const APPROVAL_CONFIG = {
  pendente:  { label: "Aguarda Aprovação", class: "bg-amber-50 text-amber-600 border border-amber-200" },
  aprovado:  { label: "Aprovado",          class: "bg-emerald-50 text-emerald-700 border border-emerald-200" },
  rejeitado: { label: "Rejeitado",         class: "bg-red-50 text-red-600 border border-red-200" },
};

const CORRIDOR_COLORS = {
  Norte: "bg-blue-100 text-blue-700",
  Centro: "bg-purple-100 text-purple-700",
  Sul: "bg-orange-100 text-orange-700",
};

// ── Seal Picker Dialog ──────────────────────────────────────────────────────
function SealPickerDialog({ open, onClose, repairedEquipment, selectedNumbers, onConfirm, corridor }) {
  const [search, setSearch] = useState("");
  const [picked, setPicked] = useState([...selectedNumbers]);

  useEffect(() => { setPicked([...selectedNumbers]); }, [open]);

  const available = repairedEquipment.filter(eq =>
    (!corridor || eq.corridor === corridor) &&
    (eq.equipment_number?.toLowerCase().includes(search.toLowerCase()) ||
      eq.name?.toLowerCase().includes(search.toLowerCase()) ||
      eq.seal_type?.toLowerCase().includes(search.toLowerCase()))
  );

  const toggle = (num) => setPicked(prev =>
    prev.includes(num) ? prev.filter(n => n !== num) : [...prev, num]
  );

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg max-h-[80vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Package className="w-5 h-5 text-teal-600" />Seleccionar Selos Reparados
          </DialogTitle>
        </DialogHeader>
        <div className="relative mb-3">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <Input className="pl-9" placeholder="Filtrar por número, nome ou tipo..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <div className="flex-1 overflow-y-auto space-y-1.5 min-h-0">
          {available.length === 0 ? (
            <p className="text-center text-slate-400 py-10 text-sm">Nenhum selo reparado disponível{corridor ? ` no corredor ${corridor}` : ""}.</p>
          ) : available.map(eq => {
            const sel = picked.includes(eq.equipment_number);
            return (
              <button key={eq.id} type="button" onClick={() => toggle(eq.equipment_number)}
                className={cn("w-full text-left rounded-xl border px-4 py-2.5 transition-all flex items-center gap-3",
                  sel ? "bg-teal-50 border-teal-300" : "bg-white border-slate-200 hover:border-teal-200"
                )}>
                <div className={cn("w-5 h-5 rounded border-2 flex items-center justify-center flex-shrink-0",
                  sel ? "bg-teal-500 border-teal-500" : "border-slate-300"
                )}>
                  {sel && <CheckCircle className="w-3.5 h-3.5 text-white" />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-slate-800 font-mono">{eq.equipment_number}</p>
                  <div className="flex gap-1.5 mt-0.5 flex-wrap">
                    {eq.seal_type && <Badge className="text-xs bg-slate-100 text-slate-600">{eq.seal_type}</Badge>}
                    {eq.supplier && <Badge className="text-xs bg-blue-100 text-blue-700">{eq.supplier}</Badge>}
                    {eq.corridor && <Badge className={cn("text-xs", CORRIDOR_COLORS[eq.corridor] || "")}>{eq.corridor}</Badge>}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
        <div className="flex items-center justify-between pt-3 border-t mt-2">
          <p className="text-sm text-slate-600">{picked.length} seleccionado(s)</p>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
            <Button type="button" className="bg-teal-600 hover:bg-teal-700" onClick={() => { onConfirm(picked); onClose(); }}>
              Confirmar Selecção
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ── Shipment Form ───────────────────────────────────────────────────────────
function LogisticsForm({ open, onOpenChange, onSubmit, initialData, isLoading, supervisors, userCorridor, repairedEquipment, currentUser, validateQR }) {
  const [form, setForm] = useState({});
  const [pickerOpen, setPickerOpen] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scanFeedback, setScanFeedback] = useState(null);

  useEffect(() => {
    setForm(initialData ? { ...initialData } : {
      delivery_date: new Date().toISOString().split("T")[0],
      corridor: userCorridor || "",
      equipment_numbers: "",
      equipment_count: "",
      supervisor_id: "",
      site: "",
      seal_type: "Granel",
      status: "pendente",
      approval_status: "pendente",
      notes: "",
    });
  }, [initialData, open, userCorridor]);

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const selectedNumbers = useMemo(() =>
    (form.equipment_numbers || "").split(",").map(s => s.trim()).filter(Boolean),
    [form.equipment_numbers]
  );

  const handlePickerConfirm = (nums) => {
    set("equipment_numbers", nums.join(", "));
    set("equipment_count", nums.length);
  };

  const removeNumber = (num) => {
    const updated = selectedNumbers.filter(n => n !== num);
    set("equipment_numbers", updated.join(", "));
    set("equipment_count", updated.length);
  };

  const handleQRScan = (rawValue) => {
    const eq = findSealByQR(rawValue, repairedEquipment);
    if (!eq) {
      setScanFeedback({ type: "error", msg: "Selo não encontrado no inventário (não está reparado ou disponível)." });
      toast.error("Selo não está reparado ou disponível para envio.");
      return;
    }
    const num = eq.equipment_number;
    if (eq.status !== "reparado") {
      setScanFeedback({ type: "error", msg: `Selo ${num} não está reparado (estado: ${eq.status}).` });
      toast.error(`Selo ${num} não está reparado.`);
      return;
    }
    if (form.corridor && eq.corridor && eq.corridor !== form.corridor) {
      setScanFeedback({ type: "error", msg: `Selo ${num} pertence ao corredor ${eq.corridor}, não ${form.corridor}.` });
      toast.error(`Selo ${num} é do corredor ${eq.corridor}.`);
      return;
    }
    if (selectedNumbers.includes(num)) {
      setScanFeedback({ type: "warning", msg: `Selo ${num} já está na lista.` });
      toast.warning(`Selo ${num} já adicionado.`);
      return;
    }
    const updated = [...selectedNumbers, num];
    set("equipment_numbers", updated.join(", "));
    set("equipment_count", updated.length);
    setScanFeedback({ type: "success", msg: `Selo ${num} validado e adicionado! (${updated.length} total)` });
    toast.success(`Selo ${num} adicionado! Total: ${updated.length}.`);
    // Keep scanner closed — user clicks "+ Adicionar Mais" to continue
  };

  const filteredSupervisors = supervisors.filter(s =>
    s.status === "active" && (!form.corridor || s.corridor === form.corridor)
  );

  const availableByType = useMemo(() => {
    const groups = {};
    repairedEquipment.forEach(eq => {
      if (form.corridor && eq.corridor !== form.corridor) return;
      const key = `${eq.seal_type || "—"}||${eq.supplier || "—"}`;
      if (!groups[key]) groups[key] = { seal_type: eq.seal_type || "—", supplier: eq.supplier || "—", count: 0 };
      groups[key].count++;
    });
    return Object.values(groups).sort((a, b) => a.seal_type.localeCompare(b.seal_type));
  }, [repairedEquipment, form.corridor]);

  const handleCorridorChange = (v) => {
    set("corridor", v === "_none" ? "" : v);
    set("supervisor_id", "");
    set("site", "");
    set("equipment_numbers", "");
    set("equipment_count", "");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold flex items-center gap-2">
            <Truck className="w-5 h-5 text-blue-600" />
            {initialData?.id ? "Editar Envio" : "Novo Envio de Selos"}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={e => { e.preventDefault(); onSubmit(form); }} className="space-y-4 mt-2">

          {/* Responsável automático */}
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 text-xs text-blue-700 flex items-center gap-2">
            <User className="w-3.5 h-3.5 flex-shrink-0" />
            Responsável pelo envio: <strong>{currentUser?.full_name || currentUser?.email || "—"}</strong>
          </div>

          {/* Data + Corredor */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label>Data de Entrega *</Label>
              <Input type="date" value={form.delivery_date || ""} onChange={e => set("delivery_date", e.target.value)} required />
            </div>
            <div className="space-y-1">
              <Label>Corredor *</Label>
              <Select value={form.corridor || "_none"} onValueChange={handleCorridorChange} disabled={!!userCorridor}>
                <SelectTrigger className={userCorridor ? "bg-blue-50 border-blue-200 text-blue-700" : ""}>
                  <SelectValue placeholder="Seleccionar" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="_none">—</SelectItem>
                  {(!userCorridor || userCorridor === "Norte") && <SelectItem value="Norte">Norte</SelectItem>}
                  {(!userCorridor || userCorridor === "Centro") && <SelectItem value="Centro">Centro</SelectItem>}
                  {(!userCorridor || userCorridor === "Sul") && <SelectItem value="Sul">Sul</SelectItem>}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Supervisor + Site */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label>Supervisor de Destino</Label>
              <Select value={form.supervisor_id || "_none"} onValueChange={v => {
                set("supervisor_id", v === "_none" ? "" : v);
                const sup = supervisors.find(s => s.id === v);
                if (sup?.site) set("site", sup.site);
              }}>
                <SelectTrigger><SelectValue placeholder="Seleccionar" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="_none">— Nenhum —</SelectItem>
                  {filteredSupervisors.map(s => (
                    <SelectItem key={s.id} value={s.id}>{s.name} ({s.corridor})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Site / Local</Label>
              <Input value={form.site || ""} onChange={e => set("site", e.target.value)} placeholder="Terminal / Posto" />
            </div>
          </div>

          {/* Selos — picker */}
          <div className="space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label>Selos Reparados *</Label>
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" variant="outline"
                  className="h-7 text-xs text-teal-700 border-teal-300 hover:bg-teal-50"
                  onClick={() => setPickerOpen(true)}>
                  <Search className="w-3 h-3 mr-1" />Pesquisar Selos
                </Button>
                <Button type="button" size="sm" variant="outline"
                  className="h-7 text-xs text-blue-700 border-blue-300 hover:bg-blue-50"
                  onClick={() => { setScanFeedback(null); setScannerOpen(true); }}>
                  <ScanLine className="w-3 h-3 mr-1" />Ler QR Code
                </Button>
                {selectedNumbers.length > 0 && (
                  <Button type="button" size="sm" variant="outline"
                    className="h-7 text-xs text-blue-700 border-blue-300 hover:bg-blue-50"
                    onClick={() => { setScanFeedback(null); setScannerOpen(true); }}>
                    <Plus className="w-3 h-3 mr-1" />Adicionar Mais
                  </Button>
                )}
              </div>
            </div>
            {scanFeedback && (
              <div className={cn("text-xs rounded-lg px-3 py-2 flex items-center gap-2",
                scanFeedback.type === "success" ? "bg-emerald-50 text-emerald-700" :
                scanFeedback.type === "warning" ? "bg-amber-50 text-amber-700" :
                "bg-red-50 text-red-700"
              )}>
                {scanFeedback.type === "success" ? <CheckCircle className="w-3.5 h-3.5" /> :
                 scanFeedback.type === "warning" ? <AlertTriangle className="w-3.5 h-3.5" /> :
                 <XCircle className="w-3.5 h-3.5" />}
                {scanFeedback.msg}
              </div>
            )}
            {selectedNumbers.length > 0 ? (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                <div className="flex flex-wrap gap-1.5">
                  {selectedNumbers.map(num => (
                    <span key={num} className="flex items-center gap-1 bg-teal-100 text-teal-800 text-xs font-mono px-2 py-0.5 rounded-full">
                      {num}
                      <button type="button" onClick={() => removeNumber(num)} className="hover:text-red-600">
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
                <p className="text-xs text-teal-700 font-semibold mt-2">Total: {selectedNumbers.length} selo(s)</p>
              </div>
            ) : (
              <div className="border-2 border-dashed border-slate-200 rounded-xl p-6 text-center">
                <Package className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                <p className="text-xs text-slate-400">Pesquise selos ou leia o QR Code para seleccionar</p>
              </div>
            )}
          </div>

          {/* Tipo de equipamento + disponibilidade */}
          <div className="space-y-2">
            <Label>Tipo de Selos</Label>
            <Select value={form.seal_type || "Granel"} onValueChange={v => set("seal_type", v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Granel">Granel</SelectItem>
                <SelectItem value="Contentor">Contentor</SelectItem>
                <SelectItem value="Combustivel">Combustível</SelectItem>
                <SelectItem value="Misto">Misto</SelectItem>
              </SelectContent>
            </Select>
            {availableByType.length > 0 ? (
              <div className="bg-teal-50 border border-teal-200 rounded-xl p-3">
                <p className="text-xs font-semibold text-teal-800 mb-2 flex items-center gap-1.5">
                  <Package className="w-3.5 h-3.5" />Disponibilidade por Tipo e Fabricante
                  {form.corridor && <span className="text-teal-600">· Corredor {form.corridor}</span>}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {availableByType.map(g => (
                    <span key={`${g.seal_type}-${g.supplier}`}
                      className="text-xs bg-white text-teal-700 border border-teal-200 px-2 py-1 rounded-lg font-medium">
                      {g.seal_type} · {g.supplier}: <strong className="text-teal-900">{g.count}</strong>
                    </span>
                  ))}
                </div>
              </div>
            ) : (
              <p className="text-xs text-amber-600 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                Nenhum selo reparado disponível{form.corridor ? ` no corredor ${form.corridor}` : ""}.
              </p>
            )}
          </div>

          {/* Observações */}
          <div className="space-y-1">
            <Label>Observações</Label>
            <Textarea value={form.notes || ""} onChange={e => set("notes", e.target.value)} rows={2} placeholder="Notas..." />
          </div>

          <div className="flex justify-end gap-3 pt-2 border-t">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" disabled={isLoading || !selectedNumbers.length} className="bg-blue-600 hover:bg-blue-700">
              {isLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {initialData?.id ? "Guardar" : "Registar Envio"}
            </Button>
          </div>
        </form>

        <SealPickerDialog
          open={pickerOpen}
          onClose={() => setPickerOpen(false)}
          repairedEquipment={repairedEquipment}
          selectedNumbers={selectedNumbers}
          onConfirm={handlePickerConfirm}
          corridor={form.corridor}
        />

        <QRScannerDialog
          open={scannerOpen}
          onClose={() => setScannerOpen(false)}
          onScan={(val) => { handleQRScan(val); setScannerOpen(false); }}
          validate={validateQR}
        />
      </DialogContent>
    </Dialog>
  );
}

// ── Main Page ───────────────────────────────────────────────────────────────
export default function Logistics() {
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [corridorFilter, setCorridorFilter] = useState("all");
  const [activeTab, setActiveTab] = useState("envios");
  const [currentUser, setCurrentUser] = useState(null);
  const queryClient = useQueryClient();

  useEffect(() => { base44.auth.me().then(setCurrentUser).catch(() => {}); }, []);

  const userCorridor = currentUser?.role === "tecnico" ? currentUser?.corridor : null;
  // Gestores only see their own corridor
  const gestorCorridor = currentUser?.role === "gestor" ? currentUser?.corridor : null;

  const { data: deliveries = [], isLoading } = useQuery({
    queryKey: ["logistics"],
    queryFn: () => base44.entities.Logistics.list("-delivery_date"),
  });

  const { data: allEquipment = [] } = useQuery({
    queryKey: ["equipment"],
    queryFn: () => base44.entities.Equipment.list(),
  });

  const repairedEquipment = allEquipment.filter(eq => eq.status === "reparado");

  // Validação do QR contra a base de dados de selos (todos os selos registados)
  const validateQR = (raw) => {
    const found = findSealByQR(raw, allEquipment);
    if (found) return { valid: true };
    logUnrecognizedQR(raw, currentUser);
    return { valid: false, message: "Código QR não reconhecido. Contacte o Administrador do Sistema." };
  };

  const { data: supervisors = [] } = useQuery({
    queryKey: ["supervisors"],
    queryFn: () => base44.entities.Supervisor.list(),
  });

  const { data: allUsers = [] } = useQuery({
    queryKey: ["users"],
    queryFn: async () => {
      try { return await base44.entities.User.list(); } catch { return []; }
    },
    enabled: !!currentUser,
  });

  // Send email only to gestors of the same corridor
  const sendGestorEmailAlert = async (data) => {
    const corridor = data.corridor;
    const gestors = allUsers.filter(u =>
      (u.role === "gestor" || u.role === "admin") &&
      (!corridor || u.corridor === corridor || u.role === "admin")
    );
    for (const g of gestors) {
      if (!g.email) continue;
      await base44.integrations.Core.SendEmail({
        to: g.email,
        from_name: 'SIGMA-MECTS, SA',
        subject: `Novo Envio de Selos Aguarda Aprovação — Corredor ${corridor}`,
        body: `Olá ${g.full_name || g.email},\n\nUm novo envio de selos foi registado e aguarda a sua aprovação.\n\nCorredor: ${corridor}\nSelos: ${data.equipment_numbers}\nQuantidade: ${data.equipment_count || "N/A"}\nTipo: ${data.seal_type}\nData de Entrega: ${data.delivery_date}\nResponsável: ${data.maintenance_responsible || "—"}\n${data.notes ? "Notas: " + data.notes + "\n" : ""}\nAceda ao sistema SIGMA-MECTS para aprovar ou rejeitar este envio.\n\nSIGMA-MECTS, SA — Sistema Integrado de Gestão e Manutenção`,
      });
    }
  };

  const createMutation = useMutation({
    mutationFn: (data) => base44.entities.Logistics.create(data),
    onSuccess: (created, variables) => {
      queryClient.invalidateQueries({ queryKey: ["logistics"] });
      setFormOpen(false);
      toast.success("Envio registado! Gestor notificado por email.");
      sendGestorEmailAlert({ ...variables, id: created.id });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.Logistics.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["logistics"] });
      setFormOpen(false); setEditing(null);
      toast.success("Envio actualizado!");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Logistics.delete(id),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["logistics"] }); toast.success("Envio eliminado!"); },
  });

  const approveMutation = useMutation({
    mutationFn: async ({ id, approved, delivery }) => {
      await base44.entities.Logistics.update(id, {
        approval_status: approved ? "aprovado" : "rejeitado",
        approved_by: currentUser?.full_name || currentUser?.email || "Gestor",
        approval_date: new Date().toISOString().split("T")[0],
        status: approved ? "aprovado" : "cancelado",
      });
      // Mark seals as "saida" in inventory when approved
      if (approved && delivery?.equipment_numbers) {
        const nums = delivery.equipment_numbers.split(",").map(s => s.trim()).filter(Boolean);
        for (const num of nums) {
          const eq = allEquipment.find(e => e.equipment_number === num);
          if (eq) await base44.entities.Equipment.update(eq.id, { status: "saida" });
        }
        queryClient.invalidateQueries({ queryKey: ["equipment"] });
      }
    },
    onSuccess: (_, { approved }) => {
      queryClient.invalidateQueries({ queryKey: ["logistics"] });
      toast.success(approved ? "Envio aprovado! Selos marcados como Saída no inventário." : "Envio rejeitado.");
    },
  });

  const handleSubmit = (data) => {
    const enriched = {
      ...data,
      maintenance_responsible: currentUser?.full_name || currentUser?.email || "",
      equipment_count: (data.equipment_numbers || "").split(",").filter(s => s.trim()).length,
    };
    if (userCorridor && data.corridor && data.corridor !== userCorridor) {
      toast.error(`Só pode registar envios para o corredor ${userCorridor}`); return;
    }
    if (editing?.id) updateMutation.mutate({ id: editing.id, data: enriched });
    else createMutation.mutate(enriched);
  };

  const filtered = useMemo(() => deliveries.filter(d => {
    if (userCorridor && d.corridor !== userCorridor) return false;
    if (gestorCorridor && d.corridor !== gestorCorridor) return false;
    const matchSearch = d.equipment_numbers?.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === "all" || d.status === statusFilter;
    const matchCorridor = corridorFilter === "all" || d.corridor === corridorFilter;
    return matchSearch && matchStatus && matchCorridor;
  }), [deliveries, search, statusFilter, corridorFilter, userCorridor, gestorCorridor]);

  const counts = useMemo(() => ({
    total: filtered.length,
    pendente: filtered.filter(d => d.status === "pendente").length,
    entregue: filtered.filter(d => d.status === "entregue").length,
    pendingApproval: filtered.filter(d => d.approval_status === "pendente").length,
  }), [filtered]);

  const isGestor = currentUser?.role === "gestor" || currentUser?.role === "admin";

  const handlePDF = (d) => {
    const sup = supervisors.find(s => s.id === d.supervisor_id);
    generateShipmentPDF(d, sup, d.maintenance_responsible || currentUser?.full_name, allEquipment);
  };

  return (
    <div className="min-h-screen bg-transparent">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
          <div>
            <h1 className="text-2xl font-bold text-white drop-shadow">Logística — Envio de Selos</h1>
            <p className="text-slate-300 mt-1 text-sm">{repairedEquipment.length} selo(s) reparado(s) disponíveis para envio</p>
          </div>
          <Button onClick={() => { setEditing(null); setFormOpen(true); }} className="bg-blue-600 hover:bg-blue-700">
            <Plus className="w-4 h-4 mr-2" />Novo Envio
          </Button>
        </div>

        {/* Tab Switcher */}
        <div className="flex flex-wrap gap-2 bg-white/10 backdrop-blur-sm rounded-xl p-1.5 border border-white/10 w-fit mb-6">
          {[
            { key: "envios", label: "Envios", icon: Truck },
            { key: "entregues", label: "Selos Entregues", icon: CheckCircle },
            { key: "disponiveis", label: "Selos Disponíveis", icon: Boxes },
          ].map(t => (
            <button key={t.key} onClick={() => setActiveTab(t.key)}
              className={cn("flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all",
                activeTab === t.key ? "bg-blue-600 text-white" : "text-slate-300 hover:text-white"
              )}>
              <t.icon className="w-4 h-4" />{t.label}
            </button>
          ))}
        </div>

        {activeTab === "envios" && isGestor && counts.pendingApproval > 0 && (
          <div className="bg-amber-500/20 border border-amber-400/30 rounded-xl p-3 mb-5 text-sm text-amber-200 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 flex-shrink-0" />
            {counts.pendingApproval} envio(s) aguardam a sua aprovação
            {gestorCorridor && <span className="text-amber-300">— Corredor {gestorCorridor}</span>}
          </div>
        )}

        {activeTab === "envios" && (
        <>
        {/* KPIs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
          {[
            { label: "Total", value: counts.total, color: "text-white", bg: "bg-white/10" },
            { label: "Pendente", value: counts.pendente, color: "text-amber-300", bg: "bg-amber-500/10" },
            { label: "Entregue", value: counts.entregue, color: "text-emerald-300", bg: "bg-emerald-500/10" },
            { label: "Aprovação Pendente", value: counts.pendingApproval, color: "text-blue-300", bg: "bg-blue-500/10" },
          ].map(item => (
            <div key={item.label} className={`${item.bg} backdrop-blur-sm rounded-xl p-4 border border-white/10`}>
              <p className={`text-3xl font-bold ${item.color}`}>{item.value}</p>
              <p className="text-xs text-slate-400 mt-1">{item.label}</p>
            </div>
          ))}
        </div>

        {/* Filters */}
        <div className="bg-white/10 backdrop-blur-sm rounded-xl border border-white/10 p-4 mb-6">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <Input placeholder="Buscar por número de selo..." value={search} onChange={e => setSearch(e.target.value)} className="pl-10 bg-white/80" />
            </div>
            {!userCorridor && !gestorCorridor && (
              <Select value={corridorFilter} onValueChange={setCorridorFilter}>
                <SelectTrigger className="w-36 bg-white/80"><SelectValue placeholder="Corredor" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos</SelectItem>
                  <SelectItem value="Norte">Norte</SelectItem>
                  <SelectItem value="Centro">Centro</SelectItem>
                  <SelectItem value="Sul">Sul</SelectItem>
                </SelectContent>
              </Select>
            )}
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-36 bg-white/80"><SelectValue placeholder="Estado" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                <SelectItem value="pendente">Pendente</SelectItem>
                <SelectItem value="aprovado">Aprovado</SelectItem>
                <SelectItem value="entregue">Entregue</SelectItem>
                <SelectItem value="cancelado">Cancelado</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* List */}
        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-blue-400" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-20">
            <Truck className="w-12 h-12 text-slate-500 mx-auto mb-3" />
            <p className="text-slate-400">Nenhum envio encontrado</p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map(d => {
              const StatusIcon = STATUS_CONFIG[d.status]?.icon || Clock;
              const supervisor = supervisors.find(s => s.id === d.supervisor_id);
              const sealList = (d.equipment_numbers || "").split(",").map(s => s.trim()).filter(Boolean);
              // Gestor can only approve their own corridor
              const canApprove = isGestor && d.approval_status === "pendente" &&
                (!gestorCorridor || d.corridor === gestorCorridor);

              return (
                <Card key={d.id} className="border-0 shadow-sm bg-white/95 hover:shadow-md transition-all">
                  <CardContent className="p-5">
                    <div className="flex flex-col sm:flex-row sm:items-start gap-4">
                      <div className="flex items-center gap-3 sm:flex-col sm:items-center sm:w-16 sm:flex-shrink-0">
                        <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center">
                          <Truck className="w-5 h-5 text-blue-500" />
                        </div>
                        {d.delivery_date && (
                          <p className="text-xs text-slate-500 sm:text-center">{format(new Date(d.delivery_date), "dd/MM/yy")}</p>
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 mb-2">
                          <Badge className={cn("text-xs", STATUS_CONFIG[d.status]?.class)}>
                            <StatusIcon className="w-3 h-3 mr-1" />{STATUS_CONFIG[d.status]?.label}
                          </Badge>
                          {d.approval_status && (
                            <Badge className={cn("text-xs", APPROVAL_CONFIG[d.approval_status]?.class)}>
                              <ShieldCheck className="w-3 h-3 mr-1" />{APPROVAL_CONFIG[d.approval_status]?.label}
                            </Badge>
                          )}
                          {d.corridor && (
                            <Badge className={cn("text-xs", CORRIDOR_COLORS[d.corridor] || "bg-slate-100")}>
                              <MapPin className="w-3 h-3 mr-1" />{d.corridor}
                            </Badge>
                          )}
                          {d.seal_type && <Badge className="text-xs bg-slate-100 text-slate-700">{d.seal_type}</Badge>}
                          <span className="text-xs text-slate-500 flex items-center gap-1">
                            <Package className="w-3.5 h-3.5" />{sealList.length} selo(s)
                          </span>
                        </div>

                        {/* Seal tags */}
                        <div className="flex flex-wrap gap-1 mb-2">
                          {sealList.slice(0, 12).map(num => (
                            <span key={num} className="text-xs font-mono bg-slate-100 text-slate-700 px-2 py-0.5 rounded">{num}</span>
                          ))}
                          {sealList.length > 12 && (
                            <span className="text-xs text-slate-400">+{sealList.length - 12} mais</span>
                          )}
                        </div>

                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                          {d.maintenance_responsible && (
                            <span className="flex items-center gap-1">
                              <User className="w-3.5 h-3.5 text-blue-400" />
                              <strong className="text-slate-700">{d.maintenance_responsible}</strong>
                            </span>
                          )}
                          {supervisor && (
                            <span className="flex items-center gap-1">
                              <User className="w-3.5 h-3.5 text-purple-400" />
                              Supervisor: <strong className="text-slate-700">{supervisor.name}</strong>
                            </span>
                          )}
                          {d.site && (
                            <span className="flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5 text-orange-400" />
                              <strong className="text-slate-700">{d.site}</strong>
                            </span>
                          )}
                        </div>
                        {d.approved_by && (
                          <p className="text-xs text-emerald-600 mt-1">
                            <ShieldCheck className="w-3 h-3 inline mr-1" />Aprovado por: {d.approved_by}
                            {d.approval_date && ` — ${format(new Date(d.approval_date), "dd/MM/yyyy")}`}
                          </p>
                        )}
                        {d.notes && <p className="text-xs text-slate-400 mt-1">{d.notes}</p>}
                      </div>

                      {/* Actions */}
                      <div className="flex flex-row sm:flex-col gap-2 sm:flex-shrink-0">
                        {canApprove && (
                          <>
                            <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700 text-xs"
                              onClick={() => approveMutation.mutate({ id: d.id, approved: true, delivery: d })}>
                              <ShieldCheck className="w-3.5 h-3.5 mr-1" />Aprovar
                            </Button>
                            <Button size="sm" variant="outline" className="text-red-500 border-red-200 hover:bg-red-50 text-xs"
                              onClick={() => approveMutation.mutate({ id: d.id, approved: false, delivery: d })}>
                              <XCircle className="w-3.5 h-3.5 mr-1" />Rejeitar
                            </Button>
                          </>
                        )}
                        {d.status === "aprovado" && (
                          <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700 text-xs"
                            onClick={() => updateMutation.mutate({ id: d.id, data: { status: "entregue" } })}>
                            <CheckCircle className="w-3.5 h-3.5 mr-1" />Confirmar Entrega
                          </Button>
                        )}
                        <Button size="sm" variant="outline" className="text-slate-600 border-slate-200 text-xs"
                          onClick={() => handlePDF(d)}>
                          <FileDown className="w-3.5 h-3.5 mr-1" />PDF
                        </Button>
                        <Button size="sm" variant="ghost" className="text-slate-500 text-xs"
                          onClick={() => { setEditing(d); setFormOpen(true); }}>
                          Editar
                        </Button>
                        <Button size="sm" variant="ghost" className="text-red-400 hover:text-red-600 text-xs"
                          onClick={() => { if (confirm("Eliminar?")) deleteMutation.mutate(d.id); }}>
                          Eliminar
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        </>
        )}

        {activeTab === "entregues" && (
          <SealInventorySection
            equipment={allEquipment.filter(e => e.status === "saida")}
            title="Selos Entregues"
            subtitle="Selos enviados para operações"
            accentColor="blue"
          />
        )}

        {activeTab === "disponiveis" && (
          <SealInventorySection
            equipment={repairedEquipment}
            title="Selos Disponíveis"
            subtitle="Selos reparados prontos para envio"
            accentColor="green"
          />
        )}

        <LogisticsForm
          open={formOpen}
          onOpenChange={setFormOpen}
          onSubmit={handleSubmit}
          initialData={editing}
          isLoading={createMutation.isPending || updateMutation.isPending}
          supervisors={supervisors}
          userCorridor={userCorridor}
          repairedEquipment={repairedEquipment}
          currentUser={currentUser}
          validateQR={validateQR}
        />
      </div>
    </div>
  );
}