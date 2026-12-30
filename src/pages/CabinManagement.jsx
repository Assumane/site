import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import {
  LayoutDashboard, Home, Boxes, CalendarClock, ClipboardList,
  Plus, Loader2, ChevronRight, Building2, QrCode, ShieldAlert
} from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

import CabinDashboard from "@/components/cabins/CabinDashboard";
import CabinList from "@/components/cabins/CabinList";
import CabinComponents from "@/components/cabins/CabinComponents";
import CabinSchedule from "@/components/cabins/CabinSchedule";
import CabinWorkOrders from "@/components/cabins/CabinWorkOrders";
import WorkOrderDetail from "@/components/cabins/WorkOrderDetail";
import CabinForm from "@/components/cabins/CabinForm";
import QRScannerDialog from "@/components/cabins/QRScannerDialog";
import InspectionPanel from "@/components/cabins/InspectionPanel";
import CabinQRDialog from "@/components/cabins/CabinQRDialog";
import SupervisorMonitor from "@/components/cabins/SupervisorMonitor";
import PullToRefresh from "@/components/shared/PullToRefresh";
import CabinDigitalRecord from "@/components/cabins/CabinDigitalRecord";

const NAV = [
  { key: "dashboard", label: "Dashboard", icon: LayoutDashboard, bg: "bg-blue-500" },
  { key: "cabines", label: "Cabines", icon: Home, bg: "bg-indigo-500" },
  { key: "componentes", label: "Componentes", icon: Boxes, bg: "bg-cyan-500" },
  { key: "cronograma", label: "Cronograma", icon: CalendarClock, bg: "bg-purple-500" },
  { key: "ordens", label: "Ordens de Manutenção", icon: ClipboardList, bg: "bg-orange-500" },
  { key: "supervisor", label: "Supervisão", icon: ShieldAlert, bg: "bg-red-500", roles: ["admin", "gestor"] },
];

const TAB_COMPONENTS = {
  dashboard: CabinDashboard, cabines: CabinList, componentes: CabinComponents,
  cronograma: CabinSchedule, ordens: CabinWorkOrders, supervisor: SupervisorMonitor,
};

export default function CabinManagement() {
  const [activeTab, setActiveTab] = useState("dashboard");
  const [currentUser, setCurrentUser] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingCabin, setEditingCabin] = useState(null);
  const [selectedOM, setSelectedOM] = useState(null);
  const [qrOpen, setQrOpen] = useState(false);
  const [inspectionCabin, setInspectionCabin] = useState(null);
  const [qrCabin, setQrCabin] = useState(null);
  const [digitalRecordCabin, setDigitalRecordCabin] = useState(null);
  const queryClient = useQueryClient();

  useEffect(() => { base44.auth.me().then(setCurrentUser).catch(() => {}); }, []);

  const { data: cabins = [], isLoading: loadingCabins } = useQuery({ queryKey: ["cabins"], queryFn: () => base44.entities.Cabin.list() });
  const { data: components = [] } = useQuery({ queryKey: ["cabinComponents"], queryFn: () => base44.entities.CabinComponent.list() });
  const { data: workOrders = [], isLoading: loadingOM } = useQuery({ queryKey: ["cabinWorkOrders"], queryFn: () => base44.entities.CabinWorkOrder.list("-opened_at") });
  const { data: tasks = [] } = useQuery({ queryKey: ["cabinTasks"], queryFn: () => base44.entities.CabinTask.list() });
  const { data: maintenances = [] } = useQuery({ queryKey: ["cabinMaintenances"], queryFn: () => base44.entities.CabinMaintenance.list("-scheduled_date") });
  const { data: parts = [] } = useQuery({ queryKey: ["parts"], queryFn: () => base44.entities.Part.list() });
  const { data: technicians = [] } = useQuery({ queryKey: ["technicians"], queryFn: () => base44.entities.Technician.list() });
  const { data: inspections = [] } = useQuery({ queryKey: ["cabinInspections"], queryFn: () => base44.entities.CabinInspection.list("-inspection_date") });
  const { data: transfers = [] } = useQuery({ queryKey: ["cabinTransfers"], queryFn: () => base44.entities.CabinMaintenanceTransfer.list("-transfer_date") });

  // Keep selectedOM in sync with latest data after mutations
  useEffect(() => {
    if (selectedOM && workOrders.length > 0) {
      const updated = workOrders.find(o => o.id === selectedOM.id);
      if (updated && JSON.stringify(updated) !== JSON.stringify(selectedOM)) {
        setSelectedOM(updated);
      }
    }
  }, [workOrders]);

  const createCabin = useMutation({
    mutationFn: (data) => base44.entities.Cabin.create({ ...data, qr_code: data.qr_code || data.code }),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ["cabins"] });
      setFormOpen(false);
      setQrCabin(created);
      toast.success("Cabine criada com QR Code gerado!");
    },
  });
  const updateCabin = useMutation({
    mutationFn: ({ id, data }) => base44.entities.Cabin.update(id, data),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["cabins"] }); setFormOpen(false); setEditingCabin(null); toast.success("Cabine actualizada!"); },
  });
  const deleteCabin = useMutation({
    mutationFn: (id) => base44.entities.Cabin.delete(id),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["cabins"] }); toast.success("Cabine eliminada!"); },
  });

  const generateOMNumber = () => {
    const year = new Date().getFullYear();
    const count = (workOrders?.length || 0) + 1;
    return `OM-CB-${year}-${String(count).padStart(4, "0")}`;
  };

  const createWorkOrder = useMutation({
    mutationFn: async (data) => {
      const om = await base44.entities.CabinWorkOrder.create({
        ...data,
        order_number: generateOMNumber(),
        opened_at: new Date().toISOString(),
        status: data.responsible_id ? "atribuida" : "aberta",
      });
      return om;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["cabinWorkOrders"] });
      queryClient.invalidateQueries({ queryKey: ["cabinTasks"] });
      queryClient.invalidateQueries({ queryKey: ["cabinTransfers"] });
      toast.success("Ordem de Manutenção criada!");
    },
  });

  const sharedProps = {
    cabins, components, workOrders, tasks, maintenances, parts, technicians, inspections, transfers, currentUser,
    onEditCabin: (cabin) => { setEditingCabin(cabin); setFormOpen(true); },
    onDeleteCabin: (id) => { if (confirm("Eliminar cabine?")) deleteCabin.mutate(id); },
    onNewCabin: () => { setEditingCabin(null); setFormOpen(true); },
    onOpenOM: (om) => setSelectedOM(om),
    onCreateOM: (data) => createWorkOrder.mutate(data),
    onInspectCabin: (cabin) => setInspectionCabin(cabin),
    onOpenQR: () => setQrOpen(true),
    onPrintQR: (cabin) => setQrCabin(cabin),
    setActiveTab,
  };

  const visibleNav = NAV.filter(item => {
    if (!item.roles) return true;
    return item.roles.includes(currentUser?.role);
  });

  const ActiveComponent = TAB_COMPONENTS[activeTab];
  const activeItem = NAV.find(t => t.key === activeTab);
  const ActiveIcon = activeItem?.icon;
  const isLoading = loadingCabins || loadingOM;

  return (
    <div className="min-h-screen bg-transparent">
      <PullToRefresh onRefresh={() => {
        queryClient.invalidateQueries({ queryKey: ["cabins"] });
        queryClient.invalidateQueries({ queryKey: ["cabinComponents"] });
        queryClient.invalidateQueries({ queryKey: ["cabinWorkOrders"] });
        queryClient.invalidateQueries({ queryKey: ["cabinTasks"] });
        queryClient.invalidateQueries({ queryKey: ["cabinMaintenances"] });
        queryClient.invalidateQueries({ queryKey: ["cabinInspections"] });
        queryClient.invalidateQueries({ queryKey: ["cabinTransfers"] });
      }}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-white drop-shadow flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-blue-600 flex items-center justify-center shadow-lg">
                  <Building2 className="w-5 h-5 text-white" />
                </div>
                Gestão de Cabines
              </h1>
              <p className="text-slate-300 text-sm mt-1 ml-12">Manutenção colaborativa, rastreável e orientada por fases</p>
            </div>
            <div className="flex gap-2">
              <button onClick={() => setQrOpen(true)} className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 text-white text-sm font-bold shadow-lg transition-all ring-2 ring-blue-400/50">
                <QrCode className="w-5 h-5" />Scanear QR da Cabine
              </button>
              {currentUser?.role !== "tecnico" && (
                <button onClick={() => { setEditingCabin(null); setFormOpen(true); }} className="hidden sm:flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-sm font-medium shadow-lg transition-colors">
                  <Plus className="w-4 h-4" />Nova Cabine
                </button>
              )}
            </div>
          </div>

          <div className="flex gap-4">
            <aside className="w-56 flex-shrink-0 hidden lg:block">
              <nav className="bg-white/95 backdrop-blur rounded-2xl shadow-lg border border-slate-100 p-2.5 sticky top-20">
                {visibleNav.map(item => {
                  const isActive = activeTab === item.key;
                  return (
                    <button key={item.key} onClick={() => setActiveTab(item.key)}
                      className={cn("w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium transition-all duration-150 group mb-0.5",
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
              </nav>
            </aside>

            <div className="lg:hidden w-full mb-4">
              <div className="bg-white/95 rounded-2xl shadow-lg border border-slate-100 overflow-x-auto">
                <div className="flex p-1.5 gap-1 min-w-max">
                  {visibleNav.map(item => {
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

            <div className="flex-1 min-w-0 lg:mt-0 -mt-4">
              <div className="bg-white/95 backdrop-blur rounded-2xl shadow-lg border border-slate-100 mb-4 px-5 py-3 flex items-center gap-3">
                <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center text-white shadow-sm", activeItem?.bg)}>
                  {ActiveIcon && <ActiveIcon className="w-4 h-4" />}
                </div>
                <h2 className="text-base font-bold text-slate-800">{activeItem?.label}</h2>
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

          <CabinForm cabin={editingCabin} open={formOpen}
            onClose={() => { setFormOpen(false); setEditingCabin(null); }}
            onSubmit={data => {
              if (editingCabin) {
                updateCabin.mutate({ id: editingCabin.id, data });
              } else {
                const { external_qr_code, ...cabinData } = data;
                createCabin.mutate(cabinData, {
                  onSuccess: async (created) => {
                    if (external_qr_code) {
                      try {
                        await base44.entities.CabinIdentifier.create({
                          cabin_id: created.id, cabin_name: created.name, cabin_code: created.code,
                          identifier_type: "external_qr", value: external_qr_code, source: "Cadastro manual",
                        });
                      } catch {}
                    }
                  },
                });
              }
            }}
            isLoading={createCabin.isPending || updateCabin.isPending} />

          {selectedOM && (
            <WorkOrderDetail om={selectedOM} onClose={() => setSelectedOM(null)}
              cabins={cabins} components={components} tasks={tasks} parts={parts} technicians={technicians}
              currentUser={currentUser} />
          )}

          <QRScannerDialog open={qrOpen} onClose={() => setQrOpen(false)}
            onFoundCabin={(cabin) => { setDigitalRecordCabin(cabin); }} />

          {inspectionCabin && (
            <InspectionPanel cabin={inspectionCabin} currentUser={currentUser}
              onClose={() => setInspectionCabin(null)}
              existingInspections={inspections.filter(i => i.cabin_id === inspectionCabin.id)}
              onGenerateOM={(problem) => createWorkOrder.mutate({
                cabin_id: inspectionCabin.id,
                cabin_name: inspectionCabin.name,
                cabin_code: inspectionCabin.code,
                corridor: inspectionCabin.corridor,
                problem_description: problem.problem,
                description: problem.notes,
                priority: "alta",
              })} />
          )}

          <CabinQRDialog cabin={qrCabin} open={!!qrCabin} onClose={() => setQrCabin(null)} />

          {digitalRecordCabin && (
            <CabinDigitalRecord
              cabin={digitalRecordCabin}
              currentUser={currentUser}
              onClose={() => setDigitalRecordCabin(null)}
              onOpenMaintenance={(cabin) => {
                setDigitalRecordCabin(null);
                setInspectionCabin(cabin);
              }}
              onRegisterInspection={(cabin) => {
                setDigitalRecordCabin(null);
                setInspectionCabin(cabin);
              }}
              onViewSchedule={() => {
                setDigitalRecordCabin(null);
                setActiveTab("cronograma");
              }}
              onOpenOM={(om) => {
                setDigitalRecordCabin(null);
                setSelectedOM(om);
              }}
            />
          )}
        </div>
      </PullToRefresh>
    </div>
  );
}