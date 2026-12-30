import { Users } from "lucide-react";

const STATUS_PCT = { available: 100, busy: 55, off_duty: 15 };
const STATUS_COLOR = { available: "#14b8a6", busy: "#f59e0b", off_duty: "#94a3b8" };
const STATUS_LABEL = { available: "Disponível", busy: "Ocupado", off_duty: "Fora" };

function CircleIndicator({ pct, color }) {
  const circ = 94.25;
  return (
    <div className="relative w-10 h-10 flex-shrink-0">
      <svg viewBox="0 0 36 36" className="w-10 h-10 -rotate-90">
        <circle cx="18" cy="18" r="15" fill="none" stroke="#f1f5f9" strokeWidth="3" />
        <circle cx="18" cy="18" r="15" fill="none" stroke={color} strokeWidth="3"
          strokeDasharray={`${(pct / 100) * circ} ${circ}`} strokeLinecap="round" />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-[10px] font-bold text-slate-700">{pct}</span>
    </div>
  );
}

export default function TechnicianListCard({ technicians }) {
  const top = technicians.slice(0, 6);
  return (
    <div className="bg-white rounded-2xl shadow-lg p-5 h-full flex flex-col">
      <div className="flex items-center gap-2 mb-3">
        <Users className="w-4 h-4 text-indigo-500" />
        <h3 className="text-sm font-bold text-slate-800">Indicadores por Técnico</h3>
      </div>
      <div className="space-y-3 flex-1">
        {top.length === 0 ? (
          <p className="text-xs text-slate-400 text-center py-8">Sem técnicos registados</p>
        ) : top.map(t => {
          const pct = STATUS_PCT[t.status] ?? 50;
          const color = STATUS_COLOR[t.status] ?? "#94a3b8";
          return (
            <div key={t.id} className="flex items-center gap-3">
              <CircleIndicator pct={pct} color={color} />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-slate-700 truncate">{t.name}</p>
                <p className="text-xs text-slate-400 mb-1">{STATUS_LABEL[t.status] ?? t.status} · {t.corridor || "—"}</p>
                <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, background: color }} />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}