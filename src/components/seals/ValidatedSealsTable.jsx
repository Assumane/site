import { useState, useMemo } from "react";
import { Search, Download, ChevronDown, CheckSquare, Square } from "lucide-react";
import { cn } from "@/lib/utils";
import SealTypeSummaryCards from "./SealTypeSummaryCards";

const STATUS_BADGE = {
  normal: "bg-emerald-500/20 text-emerald-300",
  disponivel: "bg-emerald-500/20 text-emerald-300",
  saida: "bg-emerald-500/20 text-emerald-300",
  reparado: "bg-emerald-500/20 text-emerald-300",
  "sob-manutencao": "bg-orange-500/20 text-orange-300",
  em_manutencao: "bg-orange-500/20 text-orange-300",
  "por-reparar": "bg-orange-500/20 text-orange-300",
  em_uso: "bg-blue-500/20 text-blue-300",
  em_transito: "bg-yellow-500/20 text-yellow-300",
  "danificados-totalidade": "bg-red-500/20 text-red-300",
  danificado: "bg-red-500/20 text-red-300",
  backlog: "bg-purple-500/20 text-purple-300",
  perdido: "bg-red-500/20 text-red-300",
  furtado: "bg-red-500/20 text-red-300",
};

const STATUS_LABEL = {
  normal: "Normal",
  disponivel: "Disponível",
  saida: "Saída",
  reparado: "Reparado",
  "sob-manutencao": "Sob Manutenção",
  em_manutencao: "Em Manutenção",
  "por-reparar": "Por Reparar",
  em_uso: "Em Uso",
  em_transito: "Em Trânsito",
  "danificados-totalidade": "Dan. Totalidade",
  danificado: "Danificado",
  backlog: "Backlog",
  perdido: "Perdido",
  furtado: "Furtado",
};

const PAGE_SIZES = [25, 50, 100, 200];

function exportToExcel(rows) {
  import("xlsx").then((XLSXModule) => {
    const XLSX = XLSXModule.default || XLSXModule;
    const data = rows.map((r, i) => ({
      "Nº": i + 1,
      "Modelo": r.model || "—",
      "Tipo": r.seal_type || "—",
      "Fabricante": r.supplier || "—",
      "Número do Selo": r.equipment_number || "—",
      "Corredor": r.corridor || "—",
      "Estado": STATUS_LABEL[r.status] || r.status || "—",
      "Localização": r.current_location || r.location || "—",
      "Data de Registo": r.entry_date || "—",
      "Hora de Validação": r.validation_time || "—",
    }));
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Selos Validados");
    XLSX.writeFile(wb, `selos_validados_${new Date().toISOString().split("T")[0]}.xlsx`);
  });
}

export default function ValidatedSealsTable({ seals, title = "Selos Validados" }) {
  const [search, setSearch] = useState("");
  const [pageSize, setPageSize] = useState(50);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(new Set());
  const [sortField, setSortField] = useState(null);
  const [sortDir, setSortDir] = useState("asc");

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    let result = seals;
    if (q) {
      result = result.filter(s =>
        [s.equipment_number, s.model, s.seal_type, s.supplier, s.corridor, s.status, s.current_location, s.location]
          .filter(Boolean).some(v => v.toLowerCase().includes(q))
      );
    }
    if (sortField) {
      result = [...result].sort((a, b) => {
        const av = (a[sortField] || "").toString().toLowerCase();
        const bv = (b[sortField] || "").toString().toLowerCase();
        return sortDir === "asc" ? av.localeCompare(bv) : bv.localeCompare(av);
      });
    }
    return result;
  }, [seals, search, sortField, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const pageRows = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const toggleSort = (field) => {
    if (sortField === field) {
      setSortDir(d => d === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortDir("asc");
    }
  };

  const toggleAll = () => {
    if (pageRows.every(r => selected.has(r.id))) {
      setSelected(prev => {
        const next = new Set(prev);
        pageRows.forEach(r => next.delete(r.id));
        return next;
      });
    } else {
      setSelected(prev => {
        const next = new Set(prev);
        pageRows.forEach(r => next.add(r.id));
        return next;
      });
    }
  };

  const toggleOne = (id) => {
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const columns = [
    { key: "model", label: "Modelo" },
    { key: "seal_type", label: "Tipo" },
    { key: "supplier", label: "Fabricante" },
    { key: "equipment_number", label: "Número do Selo" },
    { key: "corridor", label: "Corredor" },
    { key: "status", label: "Estado" },
    { key: "current_location", label: "Localização" },
    { key: "entry_date", label: "Data de Registo" },
  ];

  return (
    <div className="relative bg-slate-900/60 backdrop-blur-md rounded-2xl border border-white/10 p-4 overflow-hidden">
      {/* Marca d'água MECTS */}
      <div
        className="absolute inset-0 pointer-events-none select-none"
        style={{
          backgroundImage: "url('https://media.base44.com/images/public/6996fba6fde677717ea5bea4/9089282f2_imagem_2026-10-06_165513155-removebg-preview.png')",
          backgroundSize: "contain",
          backgroundPosition: "center",
          backgroundRepeat: "no-repeat",
          opacity: 0.06,
          zIndex: 0,
        }}
      />
      <div className="relative" style={{ zIndex: 1 }}>
        <SealTypeSummaryCards seals={seals} />

        {/* Controls */}
        <div className="flex flex-col md:flex-row gap-3 mb-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              value={search}
              onChange={e => { setSearch(e.target.value); setPage(1); }}
              placeholder="Pesquisar por número, modelo, fabricante, tipo, corredor, estado, localização..."
              className="w-full h-10 pl-10 pr-4 rounded-xl bg-white/5 border border-white/10 text-white placeholder:text-slate-500 text-sm focus:outline-none focus:border-blue-500/50"
            />
          </div>
          <div className="flex items-center gap-2">
            <div className="relative">
              <select
                value={pageSize}
                onChange={e => { setPageSize(Number(e.target.value)); setPage(1); }}
                className="h-10 pl-3 pr-8 rounded-xl bg-white/5 border border-white/10 text-white text-sm appearance-none cursor-pointer focus:outline-none focus:border-blue-500/50"
              >
                {PAGE_SIZES.map(s => <option key={s} value={s} className="bg-slate-800">{s} linhas</option>)}
              </select>
              <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
            </div>
            <button
              onClick={() => exportToExcel(filtered)}
              disabled={filtered.length === 0}
              className="h-10 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white text-sm font-medium flex items-center gap-2 transition-colors"
            >
              <Download className="w-4 h-4" />Exportar
            </button>
          </div>
        </div>

        <p className="text-slate-400 text-xs mb-3">{filtered.length} registo(s) encontrado(s){selected.size > 0 && ` · ${selected.size} seleccionado(s)`}</p>

        {/* Table */}
        <div className="overflow-x-auto rounded-xl border border-white/10">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-white/5 text-slate-300">
                <th className="px-3 py-2.5 text-left w-10">
                  <button onClick={toggleAll} className="text-slate-400 hover:text-white">
                    {pageRows.length > 0 && pageRows.every(r => selected.has(r.id)) ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4" />}
                  </button>
                </th>
                <th className="px-3 py-2.5 text-left font-semibold w-12">Nº</th>
                {columns.map(col => (
                  <th key={col.key} className="px-3 py-2.5 text-left font-semibold whitespace-nowrap">
                    <button onClick={() => toggleSort(col.key)} className="flex items-center gap-1 hover:text-white">
                      {col.label}
                      {sortField === col.key && <ChevronDown className={cn("w-3 h-3 transition-transform", sortDir === "asc" && "rotate-180")} />}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {pageRows.length === 0 ? (
                <tr>
                  <td colSpan={columns.length + 2} className="px-3 py-8 text-center text-slate-500">
                    Nenhum selo validado ainda. Escaneie o primeiro QR Code.
                  </td>
                </tr>
              ) : pageRows.map((s, i) => {
                const idx = (currentPage - 1) * pageSize + i + 1;
                const isSel = selected.has(s.id);
                return (
                  <tr key={s.id || idx} className={cn("border-t border-white/5 hover:bg-white/5", isSel && "bg-blue-500/10")}>
                    <td className="px-3 py-2.5">
                      <button onClick={() => toggleOne(s.id)} className="text-slate-400 hover:text-white">
                        {isSel ? <CheckSquare className="w-4 h-4 text-blue-400" /> : <Square className="w-4 h-4" />}
                      </button>
                    </td>
                    <td className="px-3 py-2.5 text-slate-400">{idx}</td>
                    <td className="px-3 py-2.5 text-white">{s.model || "—"}</td>
                    <td className="px-3 py-2.5 text-white">{s.seal_type || "—"}</td>
                    <td className="px-3 py-2.5 text-white">{s.supplier || "—"}</td>
                    <td className="px-3 py-2.5 font-mono text-white">{s.equipment_number || "—"}</td>
                    <td className="px-3 py-2.5">
                      {s.corridor && <span className="px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 text-xs">{s.corridor}</span>}
                    </td>
                    <td className="px-3 py-2.5">
                      {s.status && <span className={cn("px-2 py-0.5 rounded-full text-xs font-medium", STATUS_BADGE[s.status] || "bg-white/10 text-slate-300")}>
                        {STATUS_LABEL[s.status] || s.status}
                      </span>}
                    </td>
                    <td className="px-3 py-2.5 text-slate-300">{s.current_location || s.location || "—"}</td>
                    <td className="px-3 py-2.5 text-slate-400 whitespace-nowrap">{s.entry_date || "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between mt-3 text-sm">
            <span className="text-slate-400">Página {currentPage} de {totalPages}</span>
            <div className="flex gap-1">
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={currentPage === 1} className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-slate-300 disabled:opacity-30 hover:bg-white/10">Anterior</button>
              <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages} className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-slate-300 disabled:opacity-30 hover:bg-white/10">Próxima</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}