import { Calendar, MapPin, Tag, User, RotateCcw } from "lucide-react";
import { useUserPermissions } from "@/lib/permissions";

const ALL_CORRIDORS = ["Norte", "Centro", "Sul"];
const SEAL_TYPES = ["Granel", "Contentor", "Combustivel"];

export default function FilterBar({ filters, setFilters, technicians }) {
  const { allowedCorridors, region } = useUserPermissions();
  const CORRIDORS = region === "GERAL" ? ALL_CORRIDORS : allowedCorridors;
  const update = (key, value) => setFilters(prev => ({ ...prev, [key]: value }));
  const reset = () => setFilters({ startDate: "", endDate: "", corridor: "", sealType: "", technicianId: "" });

  const selectClass = "bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-sm text-slate-200 focus:outline-none focus:border-blue-500 cursor-pointer";
  const labelClass = "flex items-center gap-1.5 text-xs text-slate-400 mb-1 font-medium";

  return (
    <div className="bg-white/5 rounded-xl p-3 border border-white/10 flex flex-wrap gap-3 items-end">
      <div>
        <label className={labelClass}><Calendar className="w-3 h-3" />Data Início</label>
        <input type="date" value={filters.startDate} onChange={e => update("startDate", e.target.value)} className={selectClass} />
      </div>
      <div>
        <label className={labelClass}><Calendar className="w-3 h-3" />Data Fim</label>
        <input type="date" value={filters.endDate} onChange={e => update("endDate", e.target.value)} className={selectClass} />
      </div>
      <div>
        <label className={labelClass}><MapPin className="w-3 h-3" />Corredor</label>
        <select value={filters.corridor} onChange={e => update("corridor", e.target.value)} className={selectClass}>
          <option value="">Todos</option>
          {CORRIDORS.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>
      <div>
        <label className={labelClass}><Tag className="w-3 h-3" />Tipo de Selo</label>
        <select value={filters.sealType} onChange={e => update("sealType", e.target.value)} className={selectClass}>
          <option value="">Todos</option>
          {SEAL_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
        </select>
      </div>
      <div>
        <label className={labelClass}><User className="w-3 h-3" />Técnico</label>
        <select value={filters.technicianId} onChange={e => update("technicianId", e.target.value)} className={selectClass}>
          <option value="">Todos</option>
          {technicians.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
      </div>
      <button onClick={reset} className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-slate-400 hover:text-white rounded-lg hover:bg-white/5 transition-colors">
        <RotateCcw className="w-3 h-3" />Limpar
      </button>
    </div>
  );
}