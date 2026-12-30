import { useState, useMemo, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, Search, Loader2, Box, BarChart2, Wrench, ScanLine, Activity, Coins } from "lucide-react";
import EquipmentCard from "@/components/equipment/EquipmentCard";
import EquipmentForm from "@/components/equipment/EquipmentForm";
import EquipmentStatsCharts from "@/components/equipment/EquipmentStatsCharts";
import EquipmentSealSummary from "@/components/equipment/EquipmentSealSummary";
import RepairDialog from "@/components/equipment/RepairDialog";
import EquipmentExport from "@/components/equipment/EquipmentExport";
import QRScannerDialog from "@/components/equipment/QRScannerDialog";
import SealHistoryDialog from "@/components/equipment/SealHistoryDialog";
import SealDetailDialog from "@/components/seals/SealDetailDialog";
import SealMaintenanceDialog from "@/components/seals/SealMaintenanceDialog";
import SealReliabilityPanel from "@/components/seals/SealReliabilityPanel";
import EquipmentExcelTable from "@/components/equipment/EquipmentExcelTable";
import SealMaintenanceFinancialDashboard from "@/components/seals/SealMaintenanceFinancialDashboard";
import { findSealByQR, logUnrecognizedQR } from "@/lib/qrValidation";
import { toast } from "sonner";
import { useEmailAlerts } from "@/hooks/useEmailAlerts";
import { useRealtimeSync } from "@/hooks/useRealtimeSync";
import PullToRefresh from "@/components/shared/PullToRefresh";

export default function Equipment() {
  const [formOpen, setFormOpen] = useState(false);
  const [repairOpen, setRepairOpen] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannedEquipment, setScannedEquipment] = useState(null);
  const [editingEquipment, setEditingEquipment] = useState(null);
  const [search, setSearch] = useState("");
  const [corridorFilter, setCorridorFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [activeTab, setActiveTab] = useState("list");
  const [currentUser, setCurrentUser] = useState(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [maintenanceSeal, setMaintenanceSeal] = useState(null);
  const [reliabilitySeal, setReliabilitySeal] = useState(null);

  const queryClient = useQueryClient();

  useEffect(() => { base44.auth.me().then(setCurrentUser).catch(() => {}); }, []);

  const userCorridor = currentUser?.role === "tecnico" ? currentUser?.corridor : null;
  const isTechnician = currentUser?.role === "tecnico";

  const { data: equipment = [], isLoading } = useQuery({
    queryKey: ["equipment"],
    queryFn: () => base44.entities.Equipment.list("-created_date"),
  });
  useRealtimeSync("Equipment", ["equipment"]);

  const { data: parts = [] } = useQuery({
    queryKey: ["parts"],
    queryFn: () => base44.entities.Part.list(),
  });

  const { data: partMovements = [] } = useQuery({
    queryKey: ["partMovements"],
    queryFn: () => base44.entities.PartMovement.list("-date"),
  });

  const createMutation = useMutation({
    mutationFn: (data) => base44.entities.Equipment.create(data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["equipment"] }); setFormOpen(false); toast.success("Selo registado!"); },
    onError: (e) => { toast.error(e?.message || "Erro ao registar selo"); },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.Equipment.update(id, data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["equipment"] }); setFormOpen(false); setEditingEquipment(null); toast.success("Selo actualizado!"); },
    onError: (e) => { toast.error(e?.message || "Erro ao actualizar selo"); },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Equipment.delete(id),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["equipment"] }); toast.success("Selo eliminado!"); },
  });

  const inlineUpdateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.Equipment.update(id, data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["equipment"] }); },
    onError: () => { toast.error("Erro ao actualizar selo"); },
  });

  const repairMutation = useMutation({
    mutationFn: async ({ equipment: eq, damageType, repairParts, notes, repairDate }) => {
      // Registo de reparação via função de backend (service role) — garante que o técnico
      // só escreve campos de reparação, sem acesso directo ao update do activo/stock.
      const res = await base44.functions.invoke("registerRepair", {
        equipment_id: eq.id,
        damage_type: damageType || eq.damage_type,
        repair_parts: repairParts.filter(p => p.part_id),
        notes,
        repair_date: repairDate,
      });
      if (res?.data?.error) throw new Error(res.data.error);
      if (res?.data?.low_stock?.length) {
        res.data.low_stock.forEach(ls => toast.warning(`⚠️ Stock baixo: "${ls.name}" — ${ls.stock} un.`));
      }
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["equipment"] });
      queryClient.invalidateQueries({ queryKey: ["parts"] });
      queryClient.invalidateQueries({ queryKey: ["partMovements"] });
      queryClient.invalidateQueries({ queryKey: ["seal-maintenance-finance"] });
      setRepairOpen(false);
      toast.success("Reparação registada! Selo marcado como Reparado.");
    },
    onError: (e) => { toast.error(e.message || "Erro ao registar reparação"); },
  });

  const deductPartStock = async (repairParts, eqId) => {
    for (const rp of repairParts) {
      if (!rp.part_id || !rp.quantity) continue;
      const part = parts.find(p => p.id === rp.part_id);
      if (!part) continue;
      const newStock = Math.max(0, (part.current_stock || 0) - rp.quantity);
      await base44.entities.Part.update(rp.part_id, { current_stock: newStock });
      await base44.entities.PartMovement.create({
        part_id: rp.part_id, movement_type: "saida", quantity: rp.quantity,
        date: new Date().toISOString().split("T")[0], equipment_id: eqId,
        reason: "Usado na reparação de equipamento",
      });
      if (newStock <= (part.min_stock || 0)) toast.warning(`⚠️ Stock baixo: "${part.name}" — ${newStock} un.`);
    }
    queryClient.invalidateQueries({ queryKey: ["parts"] });
    queryClient.invalidateQueries({ queryKey: ["partMovements"] });
  };

  const handleSubmit = async (data, repairParts = []) => {
    if (userCorridor && data.corridor && data.corridor !== userCorridor) {
      toast.error(`Só pode gerir selos do corredor ${userCorridor}`); return;
    }
    // Unicidade do número do selo — cada selo tem um único estado/registo.
    const norm = (s) => (s || "").trim().toLowerCase();
    const dup = equipment.find(eq =>
      norm(eq.equipment_number) === norm(data.equipment_number) &&
      eq.id !== editingEquipment?.id
    );
    if (dup) {
      toast.error(`Já existe um selo com o número "${data.equipment_number}". Cada selo deve ter um registo único.`);
      return;
    }
    if (editingEquipment?.id) {
      updateMutation.mutate({ id: editingEquipment.id, data });
    } else {
      createMutation.mutate(data);
    }
    if (repairParts.length > 0) {
      await deductPartStock(repairParts, editingEquipment?.id || "");
    }
  };

  const handleEdit = (eq) => {
    if (userCorridor && eq.corridor !== userCorridor) {
      toast.error(`Não pode editar selos do corredor ${eq.corridor}`); return;
    }
    setEditingEquipment(eq); setFormOpen(true);
  };

  const handleDelete = (id) => {
    const eq = equipment.find(e => e.id === id);
    if (userCorridor && eq?.corridor !== userCorridor) {
      toast.error(`Não pode eliminar selos do corredor ${eq?.corridor}`); return;
    }
    if (confirm("Eliminar este selo?")) deleteMutation.mutate(id);
  };

  // Email alerts to gestors
  useEmailAlerts({ parts, equipment });

  // Validação do QR contra a base de dados de selos
  const validateQR = (raw) => {
    const found = findSealByQR(raw, equipment);
    if (found) return { valid: true };
    logUnrecognizedQR(raw, currentUser);
    return { valid: false, message: "Código QR não reconhecido. Contacte o Administrador do Sistema." };
  };

  const handleQRScan = (raw) => {
    setScannerOpen(false);
    const found = findSealByQR(raw, equipment);
    if (found) setScannedEquipment(found);
  };

  const filteredEquipment = useMemo(() => equipment.filter(eq => {
    if (userCorridor && eq.corridor !== userCorridor) return false;
    const matchSearch = eq.name?.toLowerCase().includes(search.toLowerCase()) || eq.equipment_number?.toLowerCase().includes(search.toLowerCase());
    const matchCorridor = corridorFilter === "all" || eq.corridor === corridorFilter;
    const matchStatus = statusFilter === "all" || eq.status === statusFilter;
    return matchSearch && matchCorridor && matchStatus;
  }), [equipment, search, corridorFilter, statusFilter, userCorridor]);

  // Selos pendentes de reparação: apenas "entrada" (por reparar) e "sob-manutencao"
  const pendingRepairEquipment = useMemo(() =>
    equipment.filter(eq =>
      (eq.status === "entrada" || eq.status === "por-reparar" || eq.status === "sob-manutencao") &&
      (!userCorridor || eq.corridor === userCorridor)
    ),
    [equipment, userCorridor]
  );

  return (
    <div className="min-h-screen bg-transparent">
      <PullToRefresh onRefresh={() => { queryClient.invalidateQueries({ queryKey: ["equipment"] }); queryClient.invalidateQueries({ queryKey: ["parts"] }); queryClient.invalidateQueries({ queryKey: ["partMovements"] }); }}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-bold text-white drop-shadow">Gestão de Activos</h1>
            <p className="text-slate-300 mt-1 text-sm">{filteredEquipment.length} activo(s){userCorridor ? ` — corredor ${userCorridor}` : ""}</p>
          </div>
          <div className="flex gap-2 flex-wrap">
            <Button onClick={() => setScannerOpen(true)} variant="outline"
              className="bg-purple-600/20 border-purple-400/30 text-purple-200 hover:bg-purple-600/30 text-sm">
              <ScanLine className="w-4 h-4 mr-2" />Ler QR Code
            </Button>
            <Button onClick={() => setRepairOpen(true)} variant="outline"
              className="bg-emerald-600/20 border-emerald-400/30 text-emerald-200 hover:bg-emerald-600/30 text-sm">
              <Wrench className="w-4 h-4 mr-2" />Registar Reparação
            </Button>
            <Button onClick={() => setHistoryOpen(true)} variant="outline"
              className="bg-indigo-600/20 border-indigo-400/30 text-indigo-200 hover:bg-indigo-600/30 text-sm">
              <Activity className="w-4 h-4 mr-2" />Histórico & Manutenção
            </Button>
            {!isTechnician && (
              <Button onClick={() => { setEditingEquipment(null); setFormOpen(true); }} className="bg-blue-600 hover:bg-blue-700">
                <Plus className="w-4 h-4 mr-2" />Novo Selo
              </Button>
            )}
          </div>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="mb-6 bg-white/10 border border-white/10">
            <TabsTrigger value="list" className="data-[state=active]:bg-white data-[state=active]:text-slate-900 text-slate-300">
              <Box className="w-4 h-4 mr-2" />Lista
            </TabsTrigger>
            <TabsTrigger value="reparados" className="data-[state=active]:bg-white data-[state=active]:text-slate-900 text-slate-300">
              <Wrench className="w-4 h-4 mr-2" />Por Reparar
              {pendingRepairEquipment.length > 0 && (
                <span className="ml-1.5 text-xs bg-amber-500 text-white rounded-full px-1.5 py-0.5">{pendingRepairEquipment.length}</span>
              )}
            </TabsTrigger>
            <TabsTrigger value="stats" className="data-[state=active]:bg-white data-[state=active]:text-slate-900 text-slate-300">
              <BarChart2 className="w-4 h-4 mr-2" />Estatísticas
            </TabsTrigger>
            <TabsTrigger value="financeiro" className="data-[state=active]:bg-white data-[state=active]:text-slate-900 text-slate-300">
              <Coins className="w-4 h-4 mr-2" />Financeiro
            </TabsTrigger>
          </TabsList>

          {/* LIST TAB */}
          <TabsContent value="list">
            <EquipmentSealSummary equipment={filteredEquipment} corridorFilter={userCorridor || corridorFilter} />
            <EquipmentExcelTable
              equipment={equipment}
              isLoading={isLoading}
              onEdit={handleEdit}
              onDelete={handleDelete}
              onInlineUpdate={(id, data) => inlineUpdateMutation.mutate({ id, data })}
              userCorridor={userCorridor}
              currentUser={currentUser}
              parts={parts}
              partMovements={partMovements}
            />
          </TabsContent>

          {/* POR REPARAR TAB */}
          <TabsContent value="reparados">
            <div className="flex justify-between items-center mb-4">
              <div>
                <p className="text-slate-300 text-sm font-medium">
                  {pendingRepairEquipment.length} selo(s) pendente(s) de reparação
                </p>
                <p className="text-slate-400 text-xs mt-0.5">
                  Inclui selos com estado "Entrada" e "Sob Manutenção" — registados via Novo Selo
                </p>
              </div>
            </div>
            <EquipmentExcelTable
              equipment={pendingRepairEquipment}
              isLoading={isLoading}
              onEdit={handleEdit}
              onDelete={handleDelete}
              onInlineUpdate={(id, data) => inlineUpdateMutation.mutate({ id, data })}
              userCorridor={userCorridor}
              currentUser={currentUser}
              parts={parts}
              partMovements={partMovements}
            />
          </TabsContent>

          {/* STATS TAB */}
          <TabsContent value="stats">
            <div className="flex justify-end mb-4">
              <EquipmentExport equipment={filteredEquipment} label="Exportar Todos" />
            </div>
            <EquipmentStatsCharts equipment={filteredEquipment} />
          </TabsContent>

          {/* FINANCEIRO TAB */}
          <TabsContent value="financeiro">
            <SealMaintenanceFinancialDashboard />
          </TabsContent>
        </Tabs>

        <EquipmentForm
          open={formOpen}
          onOpenChange={setFormOpen}
          onSubmit={handleSubmit}
          initialData={editingEquipment}
          isLoading={createMutation.isPending || updateMutation.isPending}
          defaultCorridor={userCorridor}
        />

        <RepairDialog
          open={repairOpen}
          onClose={() => setRepairOpen(false)}
          onSubmit={(data) => repairMutation.mutate(data)}
          isLoading={repairMutation.isPending}
          equipment={equipment.filter(eq =>
            (eq.status === "entrada" || eq.status === "por-reparar" || eq.status === "sob-manutencao") &&
            (!userCorridor || eq.corridor === userCorridor)
          )}
          parts={parts}
        />

        <QRScannerDialog
          open={scannerOpen}
          onClose={() => setScannerOpen(false)}
          onScan={handleQRScan}
          validate={validateQR}
        />

        {scannedEquipment && (
          <SealHistoryDialog
            open={!!scannedEquipment}
            onClose={() => setScannedEquipment(null)}
            equipment={scannedEquipment}
            movements={partMovements}
            parts={parts}
          />
        )}

        {historyOpen && (
          <SealDetailDialog filter="all" filterLabel="Selos — Histórico & Manutenção" onClose={() => setHistoryOpen(false)} />
        )}
        {maintenanceSeal && (
          <SealMaintenanceDialog open={!!maintenanceSeal} onClose={() => setMaintenanceSeal(null)} equipment={maintenanceSeal} parts={parts} />
        )}
        {reliabilitySeal && (
          <SealReliabilityPanel equipment={reliabilitySeal} onClose={() => setReliabilitySeal(null)} />
        )}
      </div>
      </PullToRefresh>
    </div>
  );
}