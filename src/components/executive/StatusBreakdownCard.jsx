const TYPES = [
  { key: "Granel", color: "#3b82f6" },
  { key: "Contentor", color: "#14b8a6" },
  { key: "Combustivel", color: "#f59e0b" },
];

export default function StatusBreakdownCard({ equipment }) {
  const counts = {
    recebidos: equipment.length,
    reparados: equipment.filter(e => e.status === "reparado").length,
    backlog: equipment.filter(e => e.status === "backlog").length,
  };
  const breakdown = TYPES.map(t => ({
    ...t,
    total: equipment.filter(e => e.seal_type === t.key).length,
    reparados: equipment.filter(e => e.seal_type === t.key && e.status === "reparado").length,
  }));

  return (
    <div className="bg-white rounded-2xl shadow-lg p-5 h-full flex flex-col">
      <h3 className="text-sm font-bold text-slate-800 mb-3">Distribuição por Tipo de Selo</h3>
      <div className="grid grid-cols-3 gap-2 mb-4">
        <div className="text-center bg-slate-50 rounded-xl py-2">
          <p className="text-xl font-bold text-blue-500">{counts.recebidos}</p>
          <p className="text-xs text-slate-400">Recebidos</p>
        </div>
        <div className="text-center bg-slate-50 rounded-xl py-2">
          <p className="text-xl font-bold text-teal-500">{counts.reparados}</p>
          <p className="text-xs text-slate-400">Reparados</p>
        </div>
        <div className="text-center bg-slate-50 rounded-xl py-2">
          <p className="text-xl font-bold text-amber-500">{counts.backlog}</p>
          <p className="text-xs text-slate-400">Backlog</p>
        </div>
      </div>
      <div className="space-y-3 flex-1">
        {breakdown.map(b => (
          <div key={b.key} className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-xs font-medium text-slate-600">
              <span className="w-2 h-2 rounded-full" style={{ background: b.color }} />
              {b.key}
            </span>
            <div className="flex items-center gap-2 flex-1 max-w-[55%] ml-3">
              <div className="h-1.5 flex-1 bg-slate-100 rounded-full overflow-hidden">
                <div className="h-full rounded-full transition-all duration-500"
                  style={{ width: `${b.total > 0 ? (b.reparados / b.total) * 100 : 0}%`, background: b.color }} />
              </div>
              <span className="text-xs font-bold text-slate-700 whitespace-nowrap">{b.reparados}/{b.total}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}