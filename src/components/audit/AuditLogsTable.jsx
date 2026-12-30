import { useState, useEffect, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { ACTION_LABELS, ACTION_COLORS, ROLE_LABELS, END_REASON_LABELS } from "@/lib/auditUtils";
import { exportLogsCSV, exportLogsExcel, exportLogsPDF } from "@/lib/auditExport";
import { format } from "date-fns";
import { FileSearch, ChevronDown, ChevronUp, Download, FileText, FileSpreadsheet, FileType, ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";

const PAGE_SIZE = 20;

export default function AuditLogsTable() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ user: "", role: "all", action: "all", module: "all", ip: "", device: "all", dateFrom: "", dateTo: "", keyword: "" });
  const [page, setPage] = useState(0);
  const [expanded, setExpanded] = useState(null);

  useEffect(() => {
    setLoading(true);
    base44.entities.AuditLog.list("-created_date", 200).then(setLogs).catch(() => {}).finally(() => setLoading(false));
    const unsub = base44.entities.AuditLog.subscribe((e) => {
      if (e.type === "create") setLogs(prev => [e.data, ...prev].slice(0, 200));
    });
    return unsub;
  }, []);

  const moduleOptions = useMemo(() => Array.from(new Set(logs.map(l => l.module || l.entity_type).filter(Boolean))).sort(), [logs]);

  const filtered = useMemo(() => {
    return logs.filter(l => {
      if (filters.user && !(l.user_name?.toLowerCase().includes(filters.user.toLowerCase()) || l.user_email?.toLowerCase().includes(filters.user.toLowerCase()))) return false;
      if (filters.role !== "all" && l.user_role !== filters.role) return false;
      if (filters.action !== "all" && l.action !== filters.action) return false;
      if (filters.module !== "all" && l.module !== filters.module && l.entity_type !== filters.module) return false;
      if (filters.ip && !l.ip_address?.includes(filters.ip)) return false;
      if (filters.device !== "all" && l.device !== filters.device) return false;
      if (filters.dateFrom && l.timestamp && new Date(l.timestamp) < new Date(filters.dateFrom)) return false;
      if (filters.dateTo && l.timestamp && new Date(l.timestamp) > new Date(filters.dateTo + "T23:59:59")) return false;
      if (filters.keyword) {
        const kw = filters.keyword.toLowerCase();
        if (!(l.record_name?.toLowerCase().includes(kw) || l.details?.toLowerCase().includes(kw) || l.page?.toLowerCase().includes(kw))) return false;
      }
      return true;
    });
  }, [logs, filters]);

  const paged = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);

  const updateFilter = (key, val) => { setFilters(f => ({ ...f, [key]: val })); setPage(0); };

  return (
    <div className="space-y-3">
      {/* Filters */}
      <div className="bg-slate-800/40 rounded-xl border border-slate-700/50 p-3 space-y-2">
        <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-4 gap-2">
          <Input placeholder="Utilizador..." value={filters.user} onChange={e => updateFilter("user", e.target.value)} className="bg-slate-700 border-slate-600 text-white text-sm h-8" />
          <Select value={filters.role} onValueChange={v => updateFilter("role", v)}>
            <SelectTrigger className="bg-slate-700 border-slate-600 text-white h-8 text-sm"><SelectValue placeholder="Perfil" /></SelectTrigger>
            <SelectContent><SelectItem value="all">Todos os perfis</SelectItem>{Object.entries(ROLE_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
          </Select>
          <Select value={filters.action} onValueChange={v => updateFilter("action", v)}>
            <SelectTrigger className="bg-slate-700 border-slate-600 text-white h-8 text-sm"><SelectValue placeholder="Ação" /></SelectTrigger>
            <SelectContent><SelectItem value="all">Todas as ações</SelectItem>{Object.entries(ACTION_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
          </Select>
          <Select value={filters.module} onValueChange={v => updateFilter("module", v)}>
            <SelectTrigger className="bg-slate-700 border-slate-600 text-white h-8 text-sm"><SelectValue placeholder="Módulo" /></SelectTrigger>
            <SelectContent><SelectItem value="all">Todos os módulos</SelectItem>{moduleOptions.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}</SelectContent>
          </Select>
          <Input placeholder="IP..." value={filters.ip} onChange={e => updateFilter("ip", e.target.value)} className="bg-slate-700 border-slate-600 text-white text-sm h-8" />
          <Select value={filters.device} onValueChange={v => updateFilter("device", v)}>
            <SelectTrigger className="bg-slate-700 border-slate-600 text-white h-8 text-sm"><SelectValue placeholder="Dispositivo" /></SelectTrigger>
            <SelectContent><SelectItem value="all">Todos</SelectItem><SelectItem value="PC">PC</SelectItem><SelectItem value="Tablet">Tablet</SelectItem><SelectItem value="Smartphone">Smartphone</SelectItem></SelectContent>
          </Select>
          <Input type="date" value={filters.dateFrom} onChange={e => updateFilter("dateFrom", e.target.value)} className="bg-slate-700 border-slate-600 text-white text-sm h-8" />
          <Input type="date" value={filters.dateTo} onChange={e => updateFilter("dateTo", e.target.value)} className="bg-slate-700 border-slate-600 text-white text-sm h-8" />
          <Input placeholder="Palavra-chave..." value={filters.keyword} onChange={e => updateFilter("keyword", e.target.value)} className="bg-slate-700 border-slate-600 text-white text-sm h-8" />
        </div>
        <div className="flex items-center justify-between">
          <span className="text-xs text-slate-400">{filtered.length} registos encontrados</span>
          <div className="flex gap-1.5">
            <Button size="sm" variant="outline" onClick={() => exportLogsCSV(filtered)} className="border-slate-600 text-slate-300 hover:bg-slate-700 h-7 text-xs"><FileText className="w-3 h-3 mr-1" />CSV</Button>
            <Button size="sm" variant="outline" onClick={() => exportLogsExcel(filtered)} className="border-slate-600 text-slate-300 hover:bg-slate-700 h-7 text-xs"><FileSpreadsheet className="w-3 h-3 mr-1" />Excel</Button>
            <Button size="sm" variant="outline" onClick={() => exportLogsPDF(filtered)} className="border-slate-600 text-slate-300 hover:bg-slate-700 h-7 text-xs"><FileType className="w-3 h-3 mr-1" />PDF</Button>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-slate-800/40 rounded-xl border border-slate-700/50 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-700 text-left">
                <th className="px-3 py-2 text-xs font-medium text-slate-400">Data/Hora</th>
                <th className="px-3 py-2 text-xs font-medium text-slate-400">Utilizador</th>
                <th className="px-3 py-2 text-xs font-medium text-slate-400">Perfil</th>
                <th className="px-3 py-2 text-xs font-medium text-slate-400">IP</th>
                <th className="px-3 py-2 text-xs font-medium text-slate-400">Dispositivo</th>
                <th className="px-3 py-2 text-xs font-medium text-slate-400">Página</th>
                <th className="px-3 py-2 text-xs font-medium text-slate-400">Módulo</th>
                <th className="px-3 py-2 text-xs font-medium text-slate-400">Ação</th>
                <th className="px-3 py-2 text-xs font-medium text-slate-400">Registo</th>
                <th className="px-3 py-2 text-xs font-medium text-slate-400">Duração</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={10} className="px-3 py-8 text-center text-slate-500">A carregar...</td></tr>
              ) : paged.length === 0 ? (
                <tr><td colSpan={10} className="px-3 py-8 text-center text-slate-500">Nenhum registo encontrado</td></tr>
              ) : paged.map(l => (
                <>
                  <tr key={l.id} onClick={() => setExpanded(expanded === l.id ? null : l.id)} className="border-b border-slate-700/50 hover:bg-slate-700/30 cursor-pointer transition-colors">
                    <td className="px-3 py-2 text-slate-400 text-xs">{l.timestamp ? format(new Date(l.timestamp), "dd/MM HH:mm:ss") : "—"}</td>
                    <td className="px-3 py-2 text-white">{l.user_name}</td>
                    <td className="px-3 py-2 text-slate-300 text-xs">{ROLE_LABELS[l.user_role] || l.user_role}</td>
                    <td className="px-3 py-2 text-slate-400 font-mono text-xs">{l.ip_address || "—"}</td>
                    <td className="px-3 py-2 text-slate-300 text-xs">{l.device || "—"}</td>
                    <td className="px-3 py-2 text-slate-300 text-xs">{l.page || "—"}</td>
                    <td className="px-3 py-2 text-slate-300 text-xs">{l.module || l.entity_type || "—"}</td>
                    <td className="px-3 py-2"><span className={cn("text-xs font-medium px-2 py-0.5 rounded-full", ACTION_COLORS[l.action] || "text-slate-400 bg-slate-500/10")}>{ACTION_LABELS[l.action] || l.action}</span></td>
                    <td className="px-3 py-2 text-slate-300 text-xs max-w-[160px] truncate">{l.record_name || "—"}</td>
                    <td className="px-3 py-2 text-slate-400 text-xs">{l.duration_ms ? `${l.duration_ms}ms` : "—"}{expanded === l.id ? <ChevronUp className="w-3 h-3 inline ml-1" /> : <ChevronDown className="w-3 h-3 inline ml-1" />}</td>
                  </tr>
                  {expanded === l.id && (
                    <tr className="bg-slate-800/60">
                      <td colSpan={10} className="px-3 py-3">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <p className="text-xs font-semibold text-slate-400 mb-1">Valores Anteriores</p>
                            <pre className="text-xs text-slate-300 bg-slate-900/60 rounded-lg p-2 overflow-x-auto max-h-40">{l.old_values || "—"}</pre>
                          </div>
                          <div>
                            <p className="text-xs font-semibold text-slate-400 mb-1">Valores Novos</p>
                            <pre className="text-xs text-slate-300 bg-slate-900/60 rounded-lg p-2 overflow-x-auto max-h-40">{l.new_values || "—"}</pre>
                          </div>
                          <div className="md:col-span-2 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                            <div><span className="text-slate-500">Browser:</span> <span className="text-slate-300">{l.browser || "—"}</span></div>
                            <div><span className="text-slate-500">SO:</span> <span className="text-slate-300">{l.os || "—"}</span></div>
                            <div><span className="text-slate-500">Cidade:</span> <span className="text-slate-300">{l.city || "—"}</span></div>
                            <div><span className="text-slate-500">País:</span> <span className="text-slate-300">{l.country || "—"}</span></div>
                          </div>
                          {l.ip_lat != null && l.ip_lng != null && (
                            <div className="md:col-span-2 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs border-t border-slate-700/50 pt-2 mt-1">
                              <div><span className="text-slate-500">Localização (IP):</span> <span className="text-emerald-300 font-mono">{l.ip_lat?.toFixed(5)}, {l.ip_lng?.toFixed(5)}</span></div>
                              <div><span className="text-slate-500">Cidade:</span> <span className="text-slate-300">{l.city || "—"}</span></div>
                              <div><span className="text-slate-500">País:</span> <span className="text-slate-300">{l.country || "—"}</span></div>
                              <div><a href={"https://www.google.com/maps?q=" + l.ip_lat + "," + l.ip_lng} target="_blank" rel="noopener noreferrer" className="text-blue-400 hover:text-blue-300 inline-flex items-center gap-1"><ExternalLink className="w-3 h-3" /> Google Maps</a></div>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  )}
                </>
              ))}
            </tbody>
          </table>
        </div>
        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-3 py-2 border-t border-slate-700">
            <Button size="sm" variant="outline" disabled={page === 0} onClick={() => setPage(p => p - 1)} className="border-slate-600 text-slate-300 h-7 text-xs">Anterior</Button>
            <span className="text-xs text-slate-400">Página {page + 1} de {totalPages}</span>
            <Button size="sm" variant="outline" disabled={page >= totalPages - 1} onClick={() => setPage(p => p + 1)} className="border-slate-600 text-slate-300 h-7 text-xs">Próximo</Button>
          </div>
        )}
      </div>
    </div>
  );
}