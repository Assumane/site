import { useState, useEffect } from "react";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import { base44 } from "@/api/base44Client";
import { useUserPermissions } from "@/lib/permissions";
import { Plus, Loader2, Filter, Columns } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import KanbanCard from "@/components/kanban/KanbanCard";
import WorkOrderDialog from "@/components/kanban/WorkOrderDialog";

const COLUMNS = [
  { id: "pendente", title: "Pendentes", color: "border-slate-500", bg: "bg-slate-800/30" },
  { id: "em_execucao", title: "Em Execução", color: "border-blue-500", bg: "bg-blue-900/20" },
  { id: "concluida", title: "Concluídas", color: "border-emerald-500", bg: "bg-emerald-900/20" },
  { id: "cancelada", title: "Canceladas", color: "border-red-500", bg: "bg-red-900/20" },
];

const CORRIDORS = ["", "Norte", "Centro", "Sul"];

export default function KanbanBoardPage() {
  const { user, authLoading } = useUserPermissions();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState(null);
  const [filterCorridor, setFilterCorridor] = useState("");

  const loadOrders = async () => {
    try {
      const data = await base44.entities.WorkOrder.list("-created_date", 200);
      setOrders(data);
    } catch {}
    setLoading(false);
  };

  useEffect(() => {
    loadOrders();
    const unsub = base44.entities.WorkOrder.subscribe(e => {
      if (e.type === "create") setOrders(prev => [e.data, ...prev]);
      if (e.type === "update") setOrders(prev => prev.map(o => o.id === e.data.id ? e.data : o));
      if (e.type === "delete") setOrders(prev => prev.filter(o => o.id !== e.data.id));
    });
    return unsub;
  }, []);

  const handleDragEnd = async (result) => {
    const { destination, source, draggableId } = result;
    if (!destination || (destination.droppableId === source.droppableId && destination.index === source.index)) return;
    const order = orders.find(o => o.id === draggableId);
    const newStatus = destination.droppableId;
    setOrders(prev => prev.map(o => o.id === draggableId ? { ...o, status: newStatus } : o));
    const updates = { status: newStatus };
    if (newStatus === "em_execucao" && !order.started_at) updates.started_at = new Date().toISOString();
    if (newStatus === "concluida") updates.completed_at = new Date().toISOString();
    try { await base44.entities.WorkOrder.update(draggableId, updates); }
    catch { loadOrders(); }
  };

  const filteredOrders = filterCorridor ? orders.filter(o => o.corridor === filterCorridor) : orders;

  if (authLoading) return <div className="flex items-center justify-center min-h-[400px]"><Loader2 className="w-8 h-8 animate-spin text-blue-400" /></div>;

  return (
    <div className="p-4 lg:p-6 space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center"><Columns className="w-5 h-5 text-white" /></div>
          <div><h1 className="text-xl font-bold text-white">Quadro Kanban</h1><p className="text-sm text-slate-400">Ordens de serviço — arraste para mudar o estado</p></div>
        </div>
        <div className="flex items-center gap-2">
          <Select value={filterCorridor || "_all"} onValueChange={v => setFilterCorridor(v === "_all" ? "" : v)}>
            <SelectTrigger className="w-44 bg-slate-800 border-slate-600 text-white"><SelectValue placeholder="Todos os corredores" /></SelectTrigger>
            <SelectContent className="bg-slate-800 border-slate-600">
              <SelectItem value="_all" className="text-white">Todos os corredores</SelectItem>
              {CORRIDORS.filter(c => c).map(c => <SelectItem key={c} value={c} className="text-white">{c}</SelectItem>)}
            </SelectContent>
          </Select>
          <button onClick={() => { setEditingOrder(null); setDialogOpen(true); }} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium"><Plus className="w-4 h-4" /> Nova Ordem</button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-blue-400" /></div>
      ) : (
        <DragDropContext onDragEnd={handleDragEnd}>
          <div className="flex gap-3 overflow-x-auto pb-4 min-h-[500px]">
            {COLUMNS.map(col => {
              const colOrders = filteredOrders.filter(o => o.status === col.id);
              return (
                <Droppable key={col.id} droppableId={col.id}>
                  {(provided, snapshot) => (
                    <div ref={provided.innerRef} {...provided.droppableProps} className={cn("flex-1 min-w-[260px] max-w-[320px] rounded-xl border-t-4", col.color, col.bg, snapshot.isDraggingOver && "ring-2 ring-blue-500/50")}>
                      <div className="flex items-center justify-between px-3 py-2.5">
                        <span className="text-sm font-semibold text-white">{col.title}</span>
                        <span className="text-xs bg-slate-700/50 text-slate-300 px-2 py-0.5 rounded-full">{colOrders.length}</span>
                      </div>
                      <div className="space-y-2 px-2 pb-2 min-h-[100px]">
                        {colOrders.map((order, index) => (
                          <Draggable key={order.id} draggableId={order.id} index={index}>
                            {(prov, snap) => (
                              <div ref={prov.innerRef} {...prov.draggableProps} {...prov.dragHandleProps} className={cn(snap.isDragging && "shadow-2xl rotate-1")}>
                                <KanbanCard order={order} onClick={(o) => { setEditingOrder(o); setDialogOpen(true); }} />
                              </div>
                            )}
                          </Draggable>
                        ))}
                        {provided.placeholder}
                        {colOrders.length === 0 && <p className="text-xs text-slate-600 text-center py-4">Sem ordens</p>}
                      </div>
                    </div>
                  )}
                </Droppable>
              );
            })}
          </div>
        </DragDropContext>
      )}

      <WorkOrderDialog open={dialogOpen} onClose={() => setDialogOpen(false)} editingOrder={editingOrder} user={user} />
    </div>
  );
}