import { useState, useEffect, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import {
  LayoutDashboard, Package, Boxes, ArrowLeftRight, Truck,
  DollarSign, Wallet, TrendingDown, AlertTriangle, PiggyBank,
  Plus, Loader2, ChevronRight, Wrench
} from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useEmailAlerts } from "@/hooks/useEmailAlerts";
import { checkAutoRFQForPart } from "@/lib/rfqUtils";

import PartForm from "@/components/parts/PartForm";
import MovementDialog from "@/components/parts/MovementDialog";
import RFQDialog from "@/components/rfq/RFQDialog";
import PullToRefresh from "@/components/shared/PullToRefresh";

import PartsDashboard from "@/components/parts/PartsDashboard";
import PartsCatalog from "@/components/parts/PartsCatalog";
import PartsStock from "@/components/parts/PartsStock";
import PartsMovements from "@/components/parts/PartsMovements";
import PartsSuppliers from "@/components/parts/PartsSuppliers";
import PartsCosts from "@/components/parts/PartsCosts";
import PartsBudget from "@/components/parts/PartsBudget";
import PartsForecast from "@/components/parts/PartsForecast";
import PartsAlerts from "@/components/parts/PartsAlerts";
import PartsSavings from "@/components/parts/PartsSavings";

const NAV_GROUPS = [
  {
    label: "Geral",
    items: [
      { key: "dashboard", label: "Dashboard", icon: LayoutDashboard, color: "text-blue-500", bg: "bg-blue-500" },
      { key: "catalog", label: "Catálogo", icon: Package, color: "text-indigo-500", bg: "bg-indigo-500" },
      { key: "stock", label: "Stock", icon: Boxes, color: "text-cyan-500", bg: "bg-cyan-500" },
    ],
  },
  {
    label: "Operações",
    items: [
      { key: "movements", label: "Movimentações", icon: ArrowLeftRight, color: "text-purple-500", bg: "bg-purple-500" },
      { key: "suppliers", label: "Fornecedores", icon: Truck, color: "text-orange-500", bg: "bg-orange-500" },
    ],
  },
  {
    label: "Financeiro",
    items: [
      { key: "costs", label: "Custos", icon: DollarSign, color: "text-emerald-500", bg: "bg-emerald-500" },
      { key: "budget", label: "Orçamento", icon: Wallet, color: "text-amber-500", bg: "bg-amber-500" },
      { key: "savings", label: "Economia", icon: PiggyBank, color: "text-green-500", bg: "bg-green-500" },
    ],
  },
  {
    label: "Inteligência",
    items: [
      { key: "forecast", label: "Previsão", icon: TrendingDown, color: "text-yellow-500", bg: "bg-yellow-500" },
      { key: "alerts", label: "Alertas", icon: AlertTriangle, color: "text-red-500", bg: "bg-red-500" },
    ],
  },
];

const ALL_ITEMS = NAV_GROUPS.flatMap(g => g.items);

const TAB_COMPONENTS = {
  dashboard: PartsDashboard, catalog: PartsCatalog, stock: PartsStock,
  movements: PartsMovements, suppliers: PartsSuppliers, costs: PartsCosts,
  budget: PartsBudget, forecast: PartsForecast, alerts: PartsAlerts, savings: PartsSavings,
};

export default function Parts() {
  const [activeTab, setActiveTab] = useState("dashboard");
  const [currentUser, setCurrentUser] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [selectedPart, setSelectedPart] = useState(null);
  const [movementOpen, setMovementOpen] = useState(false);
  const [movementPreset, setMovementPreset] = useState(null);
  const [rfqPart, setRfqPart] = useState(null);
  const [rfqOpen, setRfqOpen] = useState(false);
  const queryClient = useQueryClient();

  useEffect(() => { base44.auth.me().then(setCurrentUser).catch(() => {}); }, []);

  const { data: parts = [], isLoading: loadingParts } = useQuery({ queryKey: ["parts"], queryFn: () => base44.entities.Part.list() });
  const { data: movements = [], isLoading: loadingMov } = useQuery({ queryKey: ["partMovements"], queryFn: () => base44.entities.PartMovement.list("-date") });
  const { data: equipment = [] } = useQuery({ queryKey: ["equipment"], queryFn: () => base44.entities.Equipment.list() });
  const { data: suppliers = [] } = useQuery({ queryKey: ["suppliers"], queryFn: () => base44.entities.Supplier.list() });
  const { data: priceHistory = [] } = useQuery({ queryKey: ["priceHistory"], queryFn: () => base44.entities.PriceHistory.list("-date") });
  const { data: costs = [] } = useQuery({ queryKey: ["partCosts"], queryFn: () => base44.entities.PartCost.list("-date") });
  const { data: budgets = [] } = useQuery({ queryKey: ["budgets"], queryFn: () => base44.entities.Budget.list() });
  const { data: purchaseRequests = [] } = useQuery({ queryKey: ["purchaseRequests"], queryFn: () => base44.entities.PurchaseRequest.list("-created_date") });

  useEmailAlerts({ parts, equipment });

  const createPart = useMutation({
    mutationFn: (data) => base44.entities.Part.create(data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["parts"] }); setFormOpen(false); toast.success("Peça cadastrada!"); },
  });
  const updatePart = useMutation({
    mutationFn: ({ id, data }) => base44.entities.Part.update(id, data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["parts"] }); queryClient.invalidateQueries({ queryKey: ["seal-maintenance-finance"] }); setFormOpen(false); setSelectedPart(null); toast.success("Peça actualizada!"); },
  });
  const deletePart = useMutation({
    mutationFn: (id) => base44.entities.Part.delete(id),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["parts"] }); toast.success("Peça eliminada!"); },
  });
  const movementMutation = useMutation({
    mutationFn: async (data) => {
      await base44.entities.PartMovement.create(data);
      const part = parts.find(p => p.id === data.part_id);
      const newStock = data.movement_type === "entrada"
        ? (part.current_stock || 0) + data.quantity
        : Math.max(0, (part.current_stock || 0) - data.quantity);
      await base44.entities.Part.update(data.part_id, { current_stock: newStock });
      return { part, newStock };
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["parts"] });
      queryClient.invalidateQueries({ queryKey: ["partMovements"] });
      setMovementOpen(false); setMovementPreset(null);
      toast.success("Movimentação registada!");
      if (result?.part && result.newStock <= (result.part.min_stock || 0) && (result.part.min_stock || 0) > 0) {
        toast.warning(`⚠️ Stock baixo: "${result.part.name}" — ${result.newStock} un.`, { duration: 8000 });
        if (currentUser) checkAutoRFQForPart({ ...result.part, current_stock: result.newStock }, currentUser).then(res => {
          if (res?.rfq) toast.info(`📋 RFQ automática gerada para "${result.part.name}" (nº ${res.rfq.rfq_number}).`, { duration: 10000 });
        });
      }
    },
    onError: (err) => toast.error(err.message || "Erro ao registar movimentação"),
  });

  const handleEdit = (part) => { setSelectedPart(part); setFormOpen(true); };
  const handleNew = () => { setSelectedPart(null); setFormOpen(true); };
  const handleMovement = (part, type) => { setMovementPreset({ part, type }); setMovementOpen(true); };
  const handleRFQ = (part) => { setRfqPart(part); setRfqOpen(true); };

  const sharedProps = {
    parts, movements, equipment, suppliers, priceHistory, costs, budgets, purchaseRequests,
    currentUser, onEdit: handleEdit, onDelete: (id) => { if (confirm("Eliminar peça?")) deletePart.mutate(id); },
    onMovement: handleMovement, onRFQ: handleRFQ, onNew: handleNew, setActiveTab,
  };

  const ActiveComponent = TAB_COMPONENTS[activeTab];
  const activeItem = ALL_ITEMS.find(t => t.key === activeTab);
  const ActiveIcon = activeItem?.icon;
  const activeGroup = NAV_GROUPS.find(g => g.items.some(i => i.key === activeTab));
  const isLoading = loadingParts || loadingMov;

  return (
    <div className="min-h-screen bg-transparent">
      <PullToRefresh onRefresh={() => {
        queryClient.invalidateQueries({ queryKey: ["parts"] });
        queryClient.invalidateQueries({ queryKey: ["partMovements"] });
        queryClient.invalidateQueries({ queryKey: ["suppliers"] });
        queryClient.invalidateQueries({ queryKey: ["priceHistory"] });
        queryClient.invalidateQueries({ queryKey: ["partCosts"] });
        queryClient.invalidateQueries({ queryKey: ["budgets"] });
      }}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-white drop-shadow flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center shadow-lg">
                  <Wrench className="w-5 h-5 text-white" />
                </div>
                Centro Inteligente de Peças
              </h1>
              <p className="text-slate-300 text-sm mt-1 ml-12">Procurement, custos, stock e consumo com rastreabilidade total</p>
            </div>
            <button onClick={handleNew} className="hidden sm:flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium shadow-lg transition-colors">
              <Plus className="w-4 h-4" />Nova Peça
            </button>
          </div>

          <div className="flex gap-4">
            <aside className="w-56 flex-shrink-0 hidden lg:block">
              <nav className="bg-white/95 backdrop-blur rounded-2xl shadow-lg border border-slate-100 p-2.5 sticky top-20">
                {NAV_GROUPS.map((group, gi) => (
                  <div key={group.label} className={cn(gi > 0 && "mt-3 pt-3 border-t border-slate-100")}>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-3 mb-1.5">{group.label}</p>
                    {group.items.map(item => {
                      const isActive = activeTab === item.key;
                      return (
                        <button key={item.key} onClick={() => setActiveTab(item.key)}
                          className={cn("w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium transition-all duration-150 group",
                            isActive ? "bg-slate-100 text-slate-900 shadow-sm" : "text-slate-600 hover:bg-slate-50")}>
                          <div className={cn("w-7 h-7 rounded-lg flex items-center justify-center transition-all",
                            isActive ? `${item.bg} text-white shadow-sm` : "bg-slate-100 text-slate-500 group-hover:bg-slate-200")}>
                            <item.icon className="w-3.5 h-3.5" />
                          </div>
                          <span className="flex-1 text-left">{item.label}</span>
                          {isActive && <ChevronRight className="w-3.5 h-3.5 text-slate-400" />}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </nav>
            </aside>

            <div className="lg:hidden w-full">
              <div className="bg-white/95 rounded-2xl shadow-lg border border-slate-100 mb-4 overflow-x-auto">
                <div className="flex p-1.5 gap-1 min-w-max">
                  {ALL_ITEMS.map(item => {
                    const isActive = activeTab === item.key;
                    return (
                      <button key={item.key} onClick={() => setActiveTab(item.key)}
                        className={cn("flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium transition-all whitespace-nowrap",
                          isActive ? "bg-slate-900 text-white shadow" : "text-slate-600 hover:bg-slate-100")}>
                        <item.icon className="w-3.5 h-3.5" />{item.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex-1 min-w-0">
              <div className="bg-white/95 backdrop-blur rounded-2xl shadow-lg border border-slate-100 mb-4 px-5 py-3 flex items-center gap-3">
                <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center text-white shadow-sm", activeItem?.bg)}>
                  {ActiveIcon && <ActiveIcon className="w-4 h-4" />}
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-800">{activeItem?.label}</h2>
                  <p className="text-xs text-slate-400">{activeGroup?.label}</p>
                </div>
              </div>
              <div className="bg-white/95 backdrop-blur rounded-2xl shadow-lg border border-slate-100 p-4">
                {isLoading ? (
                  <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-blue-400" /></div>
                ) : (
                  <ActiveComponent {...sharedProps} />
                )}
              </div>
            </div>
          </div>

          <PartForm part={selectedPart} open={formOpen}
            onClose={() => { setFormOpen(false); setSelectedPart(null); }}
            onSubmit={data => selectedPart ? updatePart.mutate({ id: selectedPart.id, data }) : createPart.mutate(data)}
            isLoading={createPart.isPending || updatePart.isPending} />
          <MovementDialog open={movementOpen}
            onClose={() => { setMovementOpen(false); setMovementPreset(null); }}
            onSubmit={data => movementMutation.mutate(data)}
            isLoading={movementMutation.isPending}
            parts={parts} equipment={equipment} preset={movementPreset} />
          <RFQDialog open={rfqOpen}
            onClose={() => { setRfqOpen(false); setRfqPart(null); }}
            part={rfqPart} currentUser={currentUser} />
        </div>
      </PullToRefresh>
    </div>
  );
}