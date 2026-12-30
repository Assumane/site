import { useState, useMemo } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import * as XLSX from "xlsx";
import { toast } from "sonner";
import { format, parseISO, isValid } from "date-fns";
import {
  Search, ArrowUp, ArrowDown, ArrowUpDown, Download, Upload, Printer,
  Pencil, Trash2, Eye, ChevronLeft, ChevronRight, X,
  MapPin, Wrench, ArrowRightLeft, Filter, Loader2, Package
} from "lucide-react";
import { cn } from "@/lib/utils";
import { escapeHtml } from "@/lib/escapeHtml";
import { isSealFieldProtected } from "@/lib/sealFieldGuard";
import SealHistoryDialog from "./SealHistoryDialog";
import EquipmentImportDialog from "./EquipmentImportDialog";

const STATUS_CONFIG = {
  normal:                   { label: "Normal",            badge: "bg-green-100 text-green-700",     row: "border-l-green-400" },
  entrada:                  { label: "Entrada",           badge: "bg-blue-100 text-blue-700",       row: "border-l-blue-400" },
  "por-reparar":            { label: "Por Reparar",        badge: "bg-amber-100 text-amber-700",     row: "border-l-amber-400" },
  "sob-manutencao":         { label: "Manutenção",        badge: "bg-orange-100 text-orange-700",   row: "border-l-orange-400" },
  saida:                    { label: "Saída",              badge: "bg-emerald-100 text-emerald-700", row: "border-l-emerald-400" },
  reparado:                 { label: "Reparado",          badge: "bg-teal-100 text-teal-700",       row: "border-l-teal-400" },
  "danificados-totalidade": { label: "Danificado",        badge: "bg-red-100 text-red-700",         row: "border-l-red-400" },
  backlog:                  { label: "Backlog",           badge: "bg-orange-100 text-orange-700",   row: "border-l-orange-400" },
  disponivel:               { label: "Disponível",        badge: "bg-green-100 text-green-700",     row: "border-l-green-400" },
  em_uso:                   { label: "Em Uso",            badge: "bg-blue-100 text-blue-700",       row: "border-l-blue-400" },
  em_transito:              { label: "Em Trânsito",       badge: "bg-cyan-100 text-cyan-700",       row: "border-l-cyan-400" },
  em_manutencao:            { label: "Em Manutenção",     badge: "bg-amber-100 text-amber-700",     row: "border-l-amber-400" },
  danificado:               { label: "Danificado",        badge: "bg-red-100 text-red-700",         row: "border-l-red-400" },
  perdido:                  { label: "Perdido",            badge: "bg-slate-200 text-slate-700",     row: "border-l-slate-400" },
  furtado:                  { label: "Furtado",            badge: "bg-purple-100 text-purple-700",   row: "border-l-purple-400" },
  inutilizado:              { label: "Inutilizado",       badge: "bg-slate-200 text-slate-600",     row: "border-l-slate-400" },
  destruido:                { label: "Destruído",          badge: "bg-red-200 text-red-800",         row: "border-l-red-500" },
  transferido:              { label: "Transferido",       badge: "bg-indigo-100 text-indigo-700",   row: "border-l-indigo-400" },
  sem_confirmacao:          { label: "Sem Confirmação",   badge: "bg-yellow-100 text-yellow-700",   row: "border-l-yellow-400" },
  bloqueado:                { label: "Bloqueado",          badge: "bg-slate-300 text-slate-800",     row: "border-l-slate-500" },
  reservado:                { label: "Reservado",          badge: "bg-violet-100 text-violet-700",   row: "border-l-violet-400" },
};

const CORRIDOR_COLORS = {
  Norte:  "bg-blue-50 text-blue-600",
  Centro: "bg-purple-50 text-purple-600",
  Sul:    "bg-orange-50 text-orange-600",
};

const SEAL_TYPES = ["Granel", "Contentor", "Combustivel", "Master", "Slave"];
const SUPPLIERS = ["NUCTECH", "JOINTECH"];
const CORRIDORS = ["Norte", "Centro", "Sul"];

const COLUMNS = [
  { key: "model",            label: "Modelo",          width: 120, sortable: true,  filterable: true,  editable: true,  type: "text" },
  { key: "seal_type",        label: "Tipo",            width: 110, sortable: true,  filterable: true,  editable: true,  type: "select", options: SEAL_TYPES },
  { key: "supplier",         label: "Fabricante",      width: 100, sortable: true,  filterable: true,  editable: true,  type: "select", options: SUPPLIERS },
  { key: "equipment_number", label: "Número do Selo",  width: 130, sortable: true,  filterable: true,  editable: false },
  { key: "corridor",         label: "Corredor",        width: 90,  sortable: true,  filterable: true,  editable: true,  type: "select", options: CORRIDORS },
  { key: "status",           label: "Estado",          width: 130, sortable: true,  filterable: true,  editable: true,  type: "select", options: Object.keys(STATUS_CONFIG) },
  { key: "current_location", label: "Localização",    width: 140, sortable: true,  filterable: true,  editable: true,  type: "text" },
  { key: "entry_date",       label: "Data de Registo", width: 120, sortable: true,  filterable: true,  editable: false },
  { key: "notes",            label: "Observação",      width: 200, sortable: false, filterable: true,  editable: true,  type: "text" },
];

const PAGE_SIZES = [25, 50, 100, 250, -1];

const getField = (eq, key) => {
  if (key === "current_location") return eq.current_location || eq.location || "";
  if (key === "entry_date") return eq.entry_date || (eq.created_date ? eq.created_date.split("T")[0] : "");
  return eq[key] || "";
};

const fmtDate = (val) => {
  if (!val) return "—";
  try {
    const d = parseISO(val);
    return isValid(d) ? format(d, "dd/MM/yyyy") : val;
  } catch { return val; }
};

const exportXLSX = (data, filename) => {
  const rows = data.map(eq => ({
    "Modelo": getField(eq, "model"),
    "Tipo": getField(eq, "seal_type"),
    "Fabricante": getField(eq, "supplier"),
    "Número do Selo": getField(eq, "equipment_number"),
    "Corredor": getField(eq, "corridor"),
    "Estado": STATUS_CONFIG[eq.status]?.label || eq.status || "",
    "Localização": getField(eq, "current_location"),
    "Data de Registo": getField(eq, "entry_date"),
    "Observação": getField(eq, "notes"),
  }));
  if (!rows.length) { toast.error("Sem dados para exportar"); return; }
  const ws = XLSX.utils.json_to_sheet(rows);
  ws["!cols"] = Object.keys(rows[0]).map(() => ({ wch: 18 }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Selos");
  XLSX.writeFile(wb, `${filename}.xlsx`);
};

const printItems = (items) => {
  const win = window.open("", "_blank", "width=900,height=650");
  win.document.write(`<html><head><title>SIGMA - Selos</title>
    <style>body{font-family:Arial,sans-serif;padding:20px}
    h2{color:#1e3a8a}table{width:100%;border-collapse:collapse;margin-top:10px}
    th{background:#e2e8f0;padding:6px 10px;border:1px solid #cbd5e1;font-size:11px;text-align:left}
    td{padding:6px 10px;border:1px solid #cbd5e1;font-size:11px}
    tr:nth-child(even){background:#f8fafc}</style></head><body>
    <h2>SIGMA — Gestão de Activos</h2><p>${items.length} registo(s)</p>
    <table><thead><tr>
    <th>Nº</th><th>Modelo</th><th>Tipo</th><th>Fabricante</th><th>Nº Selo</th>
    <th>Corredor</th><th>Estado</th><th>Localização</th><th>Data Registo</th><th>Observação</th>
    </tr></thead><tbody>
    ${items.map((eq, i) => `<tr><td>${i + 1}</td><td>${escapeHtml(getField(eq,"model"))}</td><td>${escapeHtml(getField(eq,"seal_type"))}</td>
    <td>${escapeHtml(getField(eq,"supplier"))}</td><td>${escapeHtml(getField(eq,"equipment_number"))}</td>
    <td>${escapeHtml(getField(eq,"corridor"))}</td><td>${escapeHtml(STATUS_CONFIG[eq.status]?.label || eq.status || "")}</td>
    <td>${escapeHtml(getField(eq,"current_location"))}</td><td>${escapeHtml(fmtDate(getField(eq,"entry_date")))}</td>
    <td>${escapeHtml(getField(eq,"notes"))}</td></tr>`).join("")}
    </tbody></table></body></html>`);
  win.document.close();
  win.focus();
  setTimeout(() => { win.print(); }, 300);
};

function ColumnFilterPopover({ columnKey, allData, selectedValues, onChange }) {
  const [search, setSearch] = useState("");
  const uniqueValues = useMemo(() => {
    const set = new Set();
    allData.forEach(eq => set.add(getField(eq, columnKey)));
    return Array.from(set).sort();
  }, [allData, columnKey]);

  const filtered = uniqueValues.filter(v => String(v || "").toLowerCase().includes(search.toLowerCase()));
  const active = selectedValues.size > 0;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button className="ml-1 p-0.5 rounded hover:bg-slate-200 transition-colors" onClick={(e) => e.stopPropagation()}>
          <Filter className={cn("w-3 h-3", active ? "text-blue-600" : "text-slate-400")} />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-56 p-2" align="start" onClick={(e) => e.stopPropagation()}>
        <Input placeholder="Pesquisar..." value={search} onChange={(e) => setSearch(e.target.value)} className="h-7 text-xs mb-2" />
        <div className="flex gap-1 mb-2">
          <Button size="sm" variant="outline" className="h-6 text-xs flex-1" onClick={() => onChange(new Set(uniqueValues))}>Todos</Button>
          <Button size="sm" variant="outline" className="h-6 text-xs flex-1" onClick={() => onChange(new Set())}>Limpar</Button>
        </div>
        <div className="max-h-48 overflow-y-auto space-y-0.5">
          {filtered.map(v => (
            <label key={v || "__empty__"} className="flex items-center gap-2 text-xs py-0.5 hover:bg-slate-50 rounded px-1 cursor-pointer">
              <Checkbox
                checked={selectedValues.has(v)}
                onCheckedChange={(c) => {
                  const next = new Set(selectedValues);
                  if (c) next.add(v); else next.delete(v);
                  onChange(next);
                }}
              />
              <span className="truncate">{v || "(vazio)"}</span>
            </label>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

export default function EquipmentExcelTable({
  equipment = [], isLoading = false, onEdit, onDelete, onInlineUpdate,
  userCorridor = null, currentUser = null, parts = [], partMovements = [],
}) {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [columnFilters, setColumnFilters] = useState({});
  const [sortKey, setSortKey] = useState(null);
  const [sortDir, setSortDir] = useState(null);
  const [selected, setSelected] = useState(new Set());
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(50);
  const [editing, setEditing] = useState(null);
  const [editValue, setEditValue] = useState("");
  const [detailEquipment, setDetailEquipment] = useState(null);
  const [importOpen, setImportOpen] = useState(false);
  const [bulkDialog, setBulkDialog] = useState(null);
  const [bulkLocationValue, setBulkLocationValue] = useState("");
  const [bulkMovementType, setBulkMovementType] = useState("transferencia");
  const [bulkMovementReason, setBulkMovementReason] = useState("");
  const [bulkLoading, setBulkLoading] = useState(false);

  const isAdmin = currentUser?.role === "admin";
  const isTechnician = currentUser?.role === "tecnico";
  const canManageRow = !isTechnician;
  // Campos protegidos (identificação do selo) só são editáveis inline por admin.
  const canEditField = (key) => isSealFieldProtected(key) ? isAdmin : canManageRow;

  const baseFiltered = useMemo(() =>
    userCorridor ? equipment.filter(eq => eq.corridor === userCorridor) : equipment,
    [equipment, userCorridor]
  );

  const searchedData = useMemo(() => {
    if (!search) return baseFiltered;
    const s = search.toLowerCase();
    return baseFiltered.filter(eq =>
      getField(eq, "equipment_number").toLowerCase().includes(s) ||
      getField(eq, "model").toLowerCase().includes(s) ||
      getField(eq, "supplier").toLowerCase().includes(s) ||
      getField(eq, "seal_type").toLowerCase().includes(s) ||
      getField(eq, "corridor").toLowerCase().includes(s) ||
      getField(eq, "status").toLowerCase().includes(s) ||
      getField(eq, "current_location").toLowerCase().includes(s)
    );
  }, [baseFiltered, search]);

  const filteredData = useMemo(() => {
    let result = searchedData;
    for (const [key, valueSet] of Object.entries(columnFilters)) {
      if (valueSet.size > 0) result = result.filter(eq => valueSet.has(getField(eq, key)));
    }
    return result;
  }, [searchedData, columnFilters]);

  const sortedData = useMemo(() => {
    if (!sortKey || !sortDir) return filteredData;
    return [...filteredData].sort((a, b) => {
      const av = getField(a, sortKey);
      const bv = getField(b, sortKey);
      return sortDir === "asc"
        ? String(av || "").localeCompare(String(bv || ""))
        : String(bv || "").localeCompare(String(av || ""));
    });
  }, [filteredData, sortKey, sortDir]);

  const total = sortedData.length;
  const effPageSize = pageSize === -1 ? total : pageSize;
  const totalPages = Math.max(1, Math.ceil(total / effPageSize));
  const currentPage = Math.min(page, totalPages - 1);
  const startIdx = currentPage * effPageSize;
  const endIdx = Math.min(startIdx + effPageSize, total);
  const paginatedData = useMemo(() => sortedData.slice(startIdx, endIdx), [sortedData, startIdx, endIdx]);

  const handleSort = (key) => {
    if (sortKey !== key) { setSortKey(key); setSortDir("asc"); }
    else if (sortDir === "asc") setSortDir("desc");
    else { setSortKey(null); setSortDir(null); }
  };

  const handleSelectAll = (checked) => {
    setSelected(checked ? new Set(paginatedData.map(eq => eq.id)) : new Set());
  };

  const handleSelectRow = (id, checked) => {
    const next = new Set(selected);
    if (checked) next.add(id); else next.delete(id);
    setSelected(next);
  };

  const handleStartEdit = (eq, key, e) => {
    e.stopPropagation();
    setEditing({ id: eq.id, key });
    setEditValue(getField(eq, key));
  };

  const handleSaveEdit = (eq) => {
    if (editing && editValue !== getField(eq, editing.key)) {
      onInlineUpdate(eq.id, { [editing.key]: editValue });
    }
    setEditing(null);
    setEditValue("");
  };

  const handleFilterChange = (key, valueSet) => {
    setColumnFilters(prev => {
      const next = { ...prev };
      if (valueSet.size === 0) delete next[key]; else next[key] = valueSet;
      return next;
    });
    setPage(0);
  };

  const selectedIds = Array.from(selected);
  const selectedItems = equipment.filter(eq => selected.has(eq.id));

  const bulkUpdate = async (field, value) => {
    setBulkLoading(true);
    try {
      await base44.entities.Equipment.bulkUpdate(selectedIds.map(id => ({ id, [field]: value })));
      await queryClient.invalidateQueries({ queryKey: ["equipment"] });
      toast.success(`${selectedIds.length} selo(s) actualizado(s)!`);
      setSelected(new Set());
    } catch (err) { toast.error("Erro: " + (err.message || "")); }
    finally { setBulkLoading(false); }
  };

  const handleBulkLocation = async () => {
    if (!bulkLocationValue.trim()) return;
    setBulkLoading(true);
    try {
      await base44.entities.Equipment.bulkUpdate(selectedIds.map(id => ({ id, current_location: bulkLocationValue.trim() })));
      await queryClient.invalidateQueries({ queryKey: ["equipment"] });
      toast.success(`${selectedIds.length} selo(s) actualizado(s)!`);
      setSelected(new Set()); setBulkDialog(null); setBulkLocationValue("");
    } catch (err) { toast.error("Erro: " + (err.message || "")); }
    finally { setBulkLoading(false); }
  };

  const handleBulkTransfer = async () => {
    if (!bulkLocationValue.trim()) return;
    setBulkLoading(true);
    try {
      await base44.entities.Equipment.bulkUpdate(selectedIds.map(id => ({ id, current_location: bulkLocationValue.trim() })));
      await base44.entities.SealMovement.bulkCreate(selectedItems.map(eq => ({
        seal_id: eq.id, seal_number: eq.equipment_number, qr_code: eq.qr_code || "",
        movement_type: "transferencia", from_location: eq.current_location || eq.location || "",
        to_location: bulkLocationValue.trim(), date: new Date().toISOString(),
        user_id: currentUser?.id || "", user_name: currentUser?.full_name || "", corridor: eq.corridor || "",
      })));
      await queryClient.invalidateQueries({ queryKey: ["equipment"] });
      toast.success(`${selectedIds.length} selo(s) transferido(s)!`);
      setSelected(new Set()); setBulkDialog(null); setBulkLocationValue("");
    } catch (err) { toast.error("Erro: " + (err.message || "")); }
    finally { setBulkLoading(false); }
  };

  const handleBulkMaintenance = async () => {
    setBulkLoading(true);
    try {
      await base44.entities.Equipment.bulkUpdate(selectedIds.map(id => ({ id, status: "sob-manutencao" })));
      await queryClient.invalidateQueries({ queryKey: ["equipment"] });
      toast.success(`${selectedIds.length} selo(s) em manutenção!`);
      setSelected(new Set());
    } catch (err) { toast.error("Erro: " + (err.message || "")); }
    finally { setBulkLoading(false); }
  };

  const handleBulkMovement = async () => {
    setBulkLoading(true);
    try {
      await base44.entities.SealMovement.bulkCreate(selectedItems.map(eq => ({
        seal_id: eq.id, seal_number: eq.equipment_number, qr_code: eq.qr_code || "",
        movement_type: bulkMovementType, from_location: eq.current_location || eq.location || "",
        date: new Date().toISOString(), user_id: currentUser?.id || "",
        user_name: currentUser?.full_name || "", corridor: eq.corridor || "", reason: bulkMovementReason || "",
      })));
      toast.success(`${selectedIds.length} movimentação(ões) registada(s)!`);
      setSelected(new Set()); setBulkDialog(null); setBulkMovementReason("");
    } catch (err) { toast.error("Erro: " + (err.message || "")); }
    finally { setBulkLoading(false); }
  };

  const allVisibleSelected = paginatedData.length > 0 && paginatedData.every(eq => selected.has(eq.id));

  return (
    <div className="bg-white rounded-xl shadow-lg border border-slate-200 overflow-hidden">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2 p-3 border-b border-slate-200 bg-slate-50">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <Input placeholder="Pesquisar por número, modelo, fabricante, tipo, corredor, estado, localização..."
            value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} className="pl-9 h-9" />
        </div>
        <Select value={String(pageSize)} onValueChange={(v) => { setPageSize(Number(v)); setPage(0); }}>
          <SelectTrigger className="w-32 h-9"><SelectValue /></SelectTrigger>
          <SelectContent>
            {PAGE_SIZES.map(s => <SelectItem key={s} value={String(s)}>{s === -1 ? "Todas" : `${s} linhas`}</SelectItem>)}
          </SelectContent>
        </Select>
        {isAdmin && (
          <Button variant="outline" size="sm" onClick={() => setImportOpen(true)} className="h-9">
            <Upload className="w-4 h-4 mr-1.5" />Importar
          </Button>
        )}
        <Button variant="outline" size="sm" onClick={() => exportXLSX(sortedData, `selos-${new Date().toISOString().split("T")[0]}`)} className="h-9">
          <Download className="w-4 h-4 mr-1.5" />Exportar
        </Button>
      </div>

      {/* Total count */}
      <div className="px-3 py-1.5 text-xs text-slate-600 bg-slate-50 border-b border-slate-200">
        <strong className="text-slate-900">{total}</strong> registo(s) encontrado(s)
        {search && <span className="ml-2 text-slate-400">— pesquisa: "{search}"</span>}
        {Object.keys(columnFilters).length > 0 && <span className="ml-2 text-blue-600">— {Object.keys(columnFilters).length} filtro(s) ativo(s)</span>}
      </div>

      {/* Bulk actions toolbar */}
      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 px-3 py-2 bg-blue-50 border-b border-blue-200">
          <span className="text-sm font-medium text-blue-900">{selectedIds.length} seleccionado(s)</span>
          <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setSelected(new Set())}>
            <X className="w-3 h-3 mr-1" />Limpar
          </Button>
          <div className="flex flex-wrap gap-1.5 ml-2">
            {canManageRow && (
              <>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button size="sm" variant="outline" className="h-7 text-xs"><Wrench className="w-3 h-3 mr-1" />Alterar Estado</Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent>
                    {Object.entries(STATUS_CONFIG).map(([key, cfg]) => (
                      <DropdownMenuItem key={key} onClick={() => bulkUpdate("status", key)} className="text-xs">
                        <span className={cn("w-2 h-2 rounded-full mr-2", cfg.badge.split(" ")[0])} />{cfg.label}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button size="sm" variant="outline" className="h-7 text-xs"><MapPin className="w-3 h-3 mr-1" />Alterar Corredor</Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent>
                    {CORRIDORS.map(c => <DropdownMenuItem key={c} onClick={() => bulkUpdate("corridor", c)} className="text-xs">{c}</DropdownMenuItem>)}
                  </DropdownMenuContent>
                </DropdownMenu>
                <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setBulkDialog("location")}><MapPin className="w-3 h-3 mr-1" />Alterar Localização</Button>
                <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setBulkDialog("transfer")}><ArrowRightLeft className="w-3 h-3 mr-1" />Transferir</Button>
                <Button size="sm" variant="outline" className="h-7 text-xs" onClick={handleBulkMaintenance} disabled={bulkLoading}><Wrench className="w-3 h-3 mr-1" />Manutenção</Button>
                <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setBulkDialog("movement")}><ArrowRightLeft className="w-3 h-3 mr-1" />Movimentação</Button>
              </>
            )}
            <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => exportXLSX(selectedItems, `selos-selecionados-${new Date().toISOString().split("T")[0]}`)}><Download className="w-3 h-3 mr-1" />Exportar Sel.</Button>
            <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => printItems(selectedItems)}><Printer className="w-3 h-3 mr-1" />Imprimir Sel.</Button>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="overflow-auto" style={{ maxHeight: "calc(100vh - 340px)" }}>
        <table className="w-full text-sm border-collapse">
          <thead className="sticky top-0 z-10">
            <tr className="bg-slate-100 border-b-2 border-slate-300">
              <th className="px-2 py-2 text-center" style={{ minWidth: 40 }}>
                <Checkbox checked={allVisibleSelected} onCheckedChange={handleSelectAll} />
              </th>
              <th className="px-2 py-2 text-center text-xs font-semibold text-slate-600" style={{ minWidth: 45 }}>Nº</th>
              {COLUMNS.map(col => (
                <th key={col.key} className="px-2 py-2 text-left border-l border-slate-200" style={{ minWidth: col.width }}>
                  <div className="flex items-center">
                    {col.sortable ? (
                      <button onClick={() => handleSort(col.key)} className="flex items-center gap-0.5 text-xs font-semibold text-slate-600 hover:text-slate-900">
                        {col.label}
                        {sortKey === col.key && sortDir === "asc" && <ArrowUp className="w-3 h-3" />}
                        {sortKey === col.key && sortDir === "desc" && <ArrowDown className="w-3 h-3" />}
                        {sortKey !== col.key && <ArrowUpDown className="w-3 h-3 opacity-30" />}
                      </button>
                    ) : (
                      <span className="text-xs font-semibold text-slate-600">{col.label}</span>
                    )}
                    {col.filterable && (
                      <ColumnFilterPopover columnKey={col.key} allData={baseFiltered}
                        selectedValues={columnFilters[col.key] || new Set()}
                        onChange={(vs) => handleFilterChange(col.key, vs)} />
                    )}
                  </div>
                </th>
              ))}
              <th className="px-2 py-2 text-center text-xs font-semibold text-slate-600" style={{ minWidth: 90 }}>Ações</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr><td colSpan={COLUMNS.length + 3} className="text-center py-16">
                <Loader2 className="w-8 h-8 animate-spin text-blue-500 mx-auto" />
                <p className="text-slate-400 text-sm mt-2">A carregar...</p>
              </td></tr>
            ) : paginatedData.length === 0 ? (
              <tr><td colSpan={COLUMNS.length + 3} className="text-center py-16">
                <Package className="w-12 h-12 text-slate-300 mx-auto mb-2" />
                <p className="text-slate-400">Nenhum selo encontrado</p>
              </td></tr>
            ) : (
              paginatedData.map((eq, idx) => {
                const globalIdx = startIdx + idx;
                const isEditing = editing?.id === eq.id;
                const statusCfg = STATUS_CONFIG[eq.status];
                return (
                  <tr key={eq.id} onClick={() => setDetailEquipment(eq)}
                    className={cn("border-b border-slate-100 hover:bg-blue-50/40 cursor-pointer transition-colors",
                      selected.has(eq.id) && "bg-blue-50", statusCfg?.row && `border-l-4 ${statusCfg.row}`)}>
                    <td className="px-2 py-1.5 text-center" onClick={(e) => e.stopPropagation()}>
                      <Checkbox checked={selected.has(eq.id)} onCheckedChange={(c) => handleSelectRow(eq.id, c)} />
                    </td>
                    <td className="px-2 py-1.5 text-center text-xs text-slate-500">{globalIdx + 1}</td>
                    {COLUMNS.map(col => (
                      <td key={col.key} className="px-2 py-1.5 border-l border-slate-100"
                        onClick={(e) => { if (col.editable && canEditField(col.key)) e.stopPropagation(); }}>
                        {isEditing && editing.key === col.key ? (
                          col.type === "select" ? (
                            <Select value={editValue}
                              onValueChange={(v) => { onInlineUpdate(eq.id, { [col.key]: v }); setEditing(null); }}
                              onOpenChange={(open) => { if (!open) setEditing(null); }}>
                              <SelectTrigger className="h-7 text-xs"><SelectValue /></SelectTrigger>
                              <SelectContent>
                                {col.options.map(o => (
                                  <SelectItem key={o} value={o}>
                                    {col.key === "status" ? STATUS_CONFIG[o]?.label || o : o}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          ) : (
                            <Input autoFocus value={editValue} onChange={(e) => setEditValue(e.target.value)}
                              onBlur={() => handleSaveEdit(eq)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") handleSaveEdit(eq);
                                if (e.key === "Escape") { setEditing(null); setEditValue(""); }
                              }}
                              className="h-7 text-xs" />
                          )
                        ) : col.key === "status" ? (
                          <span onClick={col.editable && canEditField(col.key) ? (e) => handleStartEdit(eq, col.key, e) : undefined}
                            className={cn("inline-block px-2 py-0.5 rounded text-xs font-medium",
                              statusCfg?.badge || "bg-slate-100 text-slate-600", col.editable && canEditField(col.key) && "cursor-pointer hover:opacity-80")}>
                            {statusCfg?.label || eq.status || "—"}
                          </span>
                        ) : col.key === "corridor" ? (
                          <span onClick={col.editable && canEditField(col.key) ? (e) => handleStartEdit(eq, col.key, e) : undefined}
                            className={cn("inline-block px-2 py-0.5 rounded text-xs font-medium",
                              CORRIDOR_COLORS[eq.corridor] || "bg-slate-100 text-slate-600", col.editable && canEditField(col.key) && "cursor-pointer hover:opacity-80")}>
                            {eq.corridor || "—"}
                          </span>
                        ) : col.key === "entry_date" ? (
                          <span className="text-xs text-slate-600">{fmtDate(getField(eq, col.key))}</span>
                        ) : (
                          <span onClick={col.editable && canEditField(col.key) ? (e) => handleStartEdit(eq, col.key, e) : undefined}
                            className={cn("block text-xs text-slate-700 truncate max-w-[200px]",
                              col.editable && canEditField(col.key) && "cursor-pointer hover:bg-blue-100 rounded px-1 -mx-1",
                              !getField(eq, col.key) && "text-slate-300")}>
                            {getField(eq, col.key) || "—"}
                          </span>
                        )}
                      </td>
                    ))}
                    <td className="px-2 py-1.5 text-center" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-center gap-0.5">
                        <button onClick={() => setDetailEquipment(eq)} className="p-1 rounded hover:bg-slate-200 text-slate-500" title="Ver detalhes"><Eye className="w-3.5 h-3.5" /></button>
                        {canManageRow && (
                          <button onClick={() => onEdit(eq)} className="p-1 rounded hover:bg-blue-100 text-blue-600" title="Editar"><Pencil className="w-3.5 h-3.5" /></button>
                        )}
                        {isAdmin && (
                          <button onClick={() => onDelete(eq.id)} className="p-1 rounded hover:bg-red-100 text-red-600" title="Eliminar"><Trash2 className="w-3.5 h-3.5" /></button>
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

      {/* Pagination */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-t border-slate-200 bg-slate-50">
        <span className="text-xs text-slate-600">
          A mostrar {total === 0 ? 0 : startIdx + 1}–{endIdx} de {total} registo(s)
        </span>
        <div className="flex items-center gap-1">
          <Button size="sm" variant="outline" className="h-7 w-7 p-0" disabled={currentPage === 0}
            onClick={() => setPage(currentPage - 1)}><ChevronLeft className="w-4 h-4" /></Button>
          <span className="text-xs text-slate-600 px-2">{currentPage + 1} / {totalPages}</span>
          <Button size="sm" variant="outline" className="h-7 w-7 p-0" disabled={currentPage >= totalPages - 1}
            onClick={() => setPage(currentPage + 1)}><ChevronRight className="w-4 h-4" /></Button>
        </div>
      </div>

      {/* Detail Dialog */}
      {detailEquipment && (
        <SealHistoryDialog open={!!detailEquipment} onClose={() => setDetailEquipment(null)}
          equipment={detailEquipment} movements={partMovements} parts={parts} />
      )}

      {/* Import Dialog */}
      <EquipmentImportDialog open={importOpen} onClose={() => setImportOpen(false)} userCorridor={userCorridor} />

      {/* Bulk Dialog */}
      <Dialog open={!!bulkDialog} onOpenChange={(open) => { if (!open) { setBulkDialog(null); setBulkLocationValue(""); setBulkMovementReason(""); } }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {bulkDialog === "location" && "Alterar Localização"}
              {bulkDialog === "transfer" && "Transferir Selos"}
              {bulkDialog === "movement" && "Registar Movimentação"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <p className="text-sm text-slate-500">{selectedIds.length} selo(s) seleccionado(s)</p>
            {(bulkDialog === "location" || bulkDialog === "transfer") && (
              <div>
                <label className="text-sm font-medium text-slate-700">Nova Localização</label>
                <Input value={bulkLocationValue} onChange={(e) => setBulkLocationValue(e.target.value)}
                  placeholder="Ex: Armazém B, Cabine 12..." className="mt-1" autoFocus />
              </div>
            )}
            {bulkDialog === "movement" && (
              <>
                <div>
                  <label className="text-sm font-medium text-slate-700">Tipo de Movimentação</label>
                  <Select value={bulkMovementType} onValueChange={setBulkMovementType}>
                    <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="entrada">Entrada</SelectItem>
                      <SelectItem value="saida">Saída</SelectItem>
                      <SelectItem value="transferencia">Transferência</SelectItem>
                      <SelectItem value="confirmacao">Confirmação</SelectItem>
                      <SelectItem value="dano">Dano</SelectItem>
                      <SelectItem value="perda">Perda</SelectItem>
                      <SelectItem value="furto">Furto</SelectItem>
                      <SelectItem value="reserva">Reserva</SelectItem>
                      <SelectItem value="bloqueio">Bloqueio</SelectItem>
                      <SelectItem value="desbloqueio">Desbloqueio</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-sm font-medium text-slate-700">Motivo</label>
                  <Input value={bulkMovementReason} onChange={(e) => setBulkMovementReason(e.target.value)}
                    placeholder="Motivo da movimentação..." className="mt-1" />
                </div>
              </>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setBulkDialog(null); setBulkLocationValue(""); setBulkMovementReason(""); }}>Cancelar</Button>
            {bulkDialog === "location" && (
              <Button onClick={handleBulkLocation} disabled={!bulkLocationValue.trim() || bulkLoading}>
                {bulkLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}Aplicar</Button>
            )}
            {bulkDialog === "transfer" && (
              <Button onClick={handleBulkTransfer} disabled={!bulkLocationValue.trim() || bulkLoading}>
                {bulkLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}Transferir</Button>
            )}
            {bulkDialog === "movement" && (
              <Button onClick={handleBulkMovement} disabled={bulkLoading}>
                {bulkLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}Registar</Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}