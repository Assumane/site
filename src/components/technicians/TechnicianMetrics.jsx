import { useMemo } from "react";
import { format, subMonths, startOfMonth, endOfMonth, isWithinInterval } from "date-fns";
import { pt } from "date-fns/locale";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line } from "recharts";
import { CheckCircle2, Clock, Wrench, TrendingUp, Award, Zap, Target } from "lucide-react";
import { cn } from "@/lib/utils";

// ── Badge levels ─────────────────────────────────────────────────────────────
function getBadgeLevel(total) {
  if (total >= 100) return { label: "Especialista", color: "bg-yellow-400 text-yellow-900", icon: "🏆" };
  if (total >= 50)  return { label: "Avançado",     color: "bg-slate-300 text-slate-800",   icon: "🥈" };
  if (total >= 20)  return { label: "Intermédio",   color: "bg-amber-600 text-white",        icon: "🥉" };
  if (total >= 5)   return { label: "Iniciado",     color: "bg-blue-100 text-blue-700",      icon: "⭐" };
  return { label: "Recruta", color: "bg-slate-100 text-slate-500", icon: "🔧" };
}

function StatCard({ icon: Icon, label, value, sub, color = "blue" }) {
  const colors = {
    blue:   "bg-blue-50 text-blue-600",
    green:  "bg-emerald-50 text-emerald-600",
    amber:  "bg-amber-50 text-amber-600",
    purple: "bg-purple-50 text-purple-600",
  };
  return (
    <div className="bg-white rounded-2xl border border-slate-100 p-5 flex items-center gap-4 shadow-sm">
      <div className={cn("w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0", colors[color])}>
        <Icon className="w-5 h-5" />
      </div>
      <div>
        <p className="text-2xl font-bold text-slate-800">{value}</p>
        <p className="text-xs text-slate-500 font-medium">{label}</p>
        {sub && <p className="text-xs text-slate-400 mt-0.5">{sub}</p>}
      </div>
    </div>
  );
}

export default function TechnicianMetrics({ technician, equipment }) {
  const metrics = useMemo(() => {
    // Filter equipment created by this technician's email
    // We link by created_by email matching technician's corporate_email
    const techEmail = technician.corporate_email?.toLowerCase();
    const techSeals = equipment.filter(eq =>
      techEmail && eq.created_by?.toLowerCase() === techEmail
    );

    const repaired = techSeals.filter(eq => eq.repair_date);
    const total = techSeals.length;

    // Success rate
    const successRate = total > 0 ? Math.round((repaired.length / total) * 100) : 0;

    // Average repair time (days from created_date to repair_date)
    const repairTimes = repaired
      .map(eq => {
        const created = new Date(eq.created_date);
        const fixed = new Date(eq.repair_date);
        return Math.max(0, Math.round((fixed - created) / (1000 * 60 * 60 * 24)));
      })
      .filter(d => d >= 0);
    const avgRepairDays = repairTimes.length
      ? parseFloat((repairTimes.reduce((a, b) => a + b, 0) / repairTimes.length).toFixed(1))
      : 0;

    // Monthly chart — last 6 months
    const months = Array.from({ length: 6 }, (_, i) => {
      const d = subMonths(new Date(), 5 - i);
      const start = startOfMonth(d);
      const end = endOfMonth(d);
      const count = repaired.filter(eq =>
        eq.repair_date && isWithinInterval(new Date(eq.repair_date), { start, end })
      ).length;
      return { label: format(d, "MMM yy", { locale: pt }), reparados: count };
    });

    // Damage type breakdown
    const damageMap = {};
    techSeals.forEach(eq => {
      if (!eq.damage_type) return;
      damageMap[eq.damage_type] = (damageMap[eq.damage_type] || 0) + 1;
    });
    const topDamage = Object.entries(damageMap)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([type, count]) => ({ type, count }));

    const badge = getBadgeLevel(repaired.length);

    return { total, repaired: repaired.length, successRate, avgRepairDays, months, topDamage, badge };
  }, [technician, equipment]);

  const DAMAGE_LABELS = {
    "cabo-rebentado": "Cabo",
    "falta-posicionamento-geografico": "GPS",
    "problema-leds": "LEDs",
    "bateria-danificada": "Bateria",
    "ponta-fixa-movel-danificada": "Ponta F/M",
    "placa-simcard-danificada": "SIM Card",
    "selo-extraviado": "Extraviado",
    "outro": "Outro",
  };

  return (
    <div className="space-y-5">
      {/* Badge de nível */}
      <div className="flex items-center gap-3 bg-white rounded-2xl border border-slate-100 p-4 shadow-sm">
        <span className="text-3xl">{metrics.badge.icon}</span>
        <div className="flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className={cn("text-xs font-bold px-3 py-1 rounded-full", metrics.badge.color)}>
              {metrics.badge.label}
            </span>
            <span className="text-xs text-slate-400">{metrics.repaired} selos reparados no total</span>
          </div>
          {/* Progress bar to next level */}
          {metrics.repaired < 100 && (
            <div className="mt-2">
              <div className="flex justify-between text-xs text-slate-400 mb-1">
                <span>Progresso para próximo nível</span>
                <span>{metrics.repaired < 5 ? `${metrics.repaired}/5` : metrics.repaired < 20 ? `${metrics.repaired}/20` : metrics.repaired < 50 ? `${metrics.repaired}/50` : `${metrics.repaired}/100`}</span>
              </div>
              <div className="w-full bg-slate-100 rounded-full h-2">
                <div
                  className="bg-blue-500 h-2 rounded-full transition-all"
                  style={{ width: `${Math.min(100, metrics.repaired < 5 ? (metrics.repaired/5)*100 : metrics.repaired < 20 ? ((metrics.repaired-5)/15)*100 : metrics.repaired < 50 ? ((metrics.repaired-20)/30)*100 : ((metrics.repaired-50)/50)*100)}%` }}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard icon={Wrench}      label="Total de Selos"     value={metrics.total}            sub="registados"          color="blue"   />
        <StatCard icon={CheckCircle2} label="Reparados"         value={metrics.repaired}          sub="com sucesso"         color="green"  />
        <StatCard icon={Target}      label="Taxa de Sucesso"    value={`${metrics.successRate}%`} sub="eficácia"            color="purple" />
        <StatCard icon={Clock}       label="Tempo Médio"        value={`${metrics.avgRepairDays}d`} sub="por reparação"     color="amber"  />
      </div>

      {/* Monthly chart */}
      <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm">
        <h3 className="font-semibold text-slate-800 mb-1 text-sm">Selos Reparados por Mês</h3>
        <p className="text-xs text-slate-400 mb-4">Últimos 6 meses</p>
        <ResponsiveContainer width="100%" height={180}>
          <BarChart data={metrics.months} barCategoryGap="40%">
            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
            <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#94a3b8" }} />
            <YAxis tick={{ fontSize: 11, fill: "#94a3b8" }} allowDecimals={false} />
            <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
            <Bar dataKey="reparados" name="Reparados" fill="#3b82f6" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Top damage types */}
      {metrics.topDamage.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm">
          <h3 className="font-semibold text-slate-800 mb-1 text-sm">Avarias Mais Frequentes</h3>
          <p className="text-xs text-slate-400 mb-4">Distribuição por tipo de avaria</p>
          <div className="space-y-2.5">
            {metrics.topDamage.map(({ type, count }) => {
              const pct = metrics.total > 0 ? Math.round((count / metrics.total) * 100) : 0;
              return (
                <div key={type}>
                  <div className="flex justify-between text-xs text-slate-600 mb-1">
                    <span className="font-medium">{DAMAGE_LABELS[type] || type}</span>
                    <span>{count} ({pct}%)</span>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-2">
                    <div className="bg-indigo-400 h-2 rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}