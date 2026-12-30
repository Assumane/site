import { TrendingUp, Wrench, AlertTriangle } from "lucide-react";
import { getMonthlyTrend } from "@/lib/executiveUtils";

function ProgressBar({ label, value, max, color, icon: Icon }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div>
      <div className="flex items-center justify-between text-xs mb-1.5">
        <span className="flex items-center gap-1.5 font-medium text-slate-600">
          {Icon && <Icon className="w-3.5 h-3.5" />}{label}
        </span>
        <span className="font-bold text-slate-800">{value}</span>
      </div>
      <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
        <div className={`h-full rounded-full transition-all duration-700 ${color}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function Sparkline({ data, color }) {
  const max = Math.max(...data, 1);
  const pts = data.map((v, i) => `${(i / Math.max(data.length - 1, 1)) * 100},${28 - (v / max) * 22}`).join(" ");
  return (
    <svg viewBox="0 0 100 28" className="w-full h-8" preserveAspectRatio="none">
      <polyline fill="none" stroke={color} strokeWidth="2" points={pts} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function KpiSummaryCard({ metrics, reports }) {
  const { recebidos, reparados, danificados } = metrics;
  const max = Math.max(recebidos, reparados, danificados, 1);
  const trend = getMonthlyTrend(reports, 6);
  const entradaSpark = trend.map(d => d.entrada);
  const reparadoSpark = trend.map(d => d.reparado);

  return (
    <div className="bg-white rounded-2xl shadow-lg p-5 h-full flex flex-col">
      <h3 className="text-sm font-bold text-slate-800 mb-4">Indicadores Principais</h3>
      <div className="space-y-3 mb-5">
        <ProgressBar label="Recebidos" value={recebidos} max={max} color="bg-blue-500" icon={TrendingUp} />
        <ProgressBar label="Reparados" value={reparados} max={max} color="bg-teal-500" icon={Wrench} />
        <ProgressBar label="Danificados" value={danificados} max={max} color="bg-red-400" icon={AlertTriangle} />
      </div>
      <div className="grid grid-cols-2 gap-3 mt-auto">
        <div className="bg-slate-50 rounded-xl p-3">
          <p className="text-2xl font-bold text-slate-800">{reparados}</p>
          <p className="text-xs text-slate-500 mb-1">Reparados</p>
          <Sparkline data={reparadoSpark} color="#14b8a6" />
        </div>
        <div className="bg-slate-50 rounded-xl p-3">
          <p className="text-2xl font-bold text-slate-800">{recebidos}</p>
          <p className="text-xs text-slate-500 mb-1">Recebidos</p>
          <Sparkline data={entradaSpark} color="#3b82f6" />
        </div>
      </div>
    </div>
  );
}