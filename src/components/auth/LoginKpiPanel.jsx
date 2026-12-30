import React, { useEffect, useRef, useState } from "react";
import { motion, useInView } from "framer-motion";
import {
  Wrench,
  Building2,
  ShieldCheck,
  Boxes,
  Gauge,
  Activity,
  ArrowUpRight,
} from "lucide-react";

// Visual KPIs only — representative figures, no real data is read or modified.
const KPIS = [
  { key: "manut", label: "Manutenções", value: 1284, icon: Wrench, suffix: "", trend: "+12%" },
  { key: "cabines", label: "Cabines", value: 327, icon: Building2, suffix: "", trend: "+4%" },
  { key: "selos", label: "Selos", value: 8940, icon: ShieldCheck, suffix: "", trend: "+2%" },
  { key: "inv", label: "Inventário", value: 96, icon: Boxes, suffix: "%", trend: "+1%" },
  { key: "mttr", label: "MTTR", value: 4.2, icon: Gauge, suffix: "h", trend: "-8%", decimals: 1 },
];

function CountUp({ to, decimals = 0, duration = 1.6, start }) {
  const [val, setVal] = useState(0);
  useEffect(() => {
    if (!start) return;
    let raf;
    const t0 = performance.now();
    const tick = (now) => {
      const p = Math.min((now - t0) / (duration * 1000), 1);
      const eased = 1 - Math.pow(1 - p, 3);
      setVal(to * eased);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [start, to, duration]);
  const formatted = val.toLocaleString("pt-PT", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return <>{formatted}</>;
}

function KpiCard({ kpi, index, start }) {
  const Icon = kpi.icon;
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.15 + index * 0.1, ease: "easeOut" }}
      className="relative overflow-hidden rounded-xl border border-white/10 bg-white/[0.06] backdrop-blur-md px-4 py-3.5"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-wider text-slate-300/80 truncate">
            {kpi.label}
          </p>
          <p className="mt-1 text-2xl font-semibold text-white tabular-nums leading-none">
            <CountUp to={kpi.value} decimals={kpi.decimals || 0} start={start} />
            <span className="text-base font-medium text-slate-300">{kpi.suffix}</span>
          </p>
        </div>
        <div className="shrink-0 w-9 h-9 rounded-lg bg-blue-500/20 border border-blue-400/20 flex items-center justify-center">
          <Icon className="w-4.5 h-4.5 text-blue-200" style={{ width: 18, height: 18 }} />
        </div>
      </div>
      <div className="mt-2 flex items-center gap-1 text-[11px] font-medium text-emerald-300/90">
        <ArrowUpRight className="w-3 h-3" />
        <span>{kpi.trend}</span>
        <span className="text-slate-400/70 ml-1">vs. mês anterior</span>
      </div>
    </motion.div>
  );
}

export default function LoginKpiPanel() {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: "-10%" });

  return (
    <div
      ref={ref}
      className="relative hidden lg:flex lg:w-[46%] xl:w-[44%] flex-col justify-between overflow-hidden p-10 xl:p-14"
    >
      {/* Background layers */}
      <div className="absolute inset-0 bg-gradient-to-br from-[#0a1c3d] via-[#11255f] to-[#0a1730]" />
      <div
        className="absolute inset-0 opacity-[0.10] mix-blend-screen bg-cover bg-center"
        style={{
          backgroundImage:
            "url('https://images.unsplash.com/photo-1581092918056-0c4c3ac3a672?w=1600&q=80')",
        }}
      />
      {/* Grid overlay */}
      <div
        className="absolute inset-0 opacity-[0.06]"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(255,255,255,0.6) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.6) 1px, transparent 1px)",
          backgroundSize: "44px 44px",
        }}
      />
      {/* Soft glow */}
      <div className="absolute -top-24 -right-24 w-80 h-80 rounded-full bg-blue-500/20 blur-3xl" />
      <div className="absolute bottom-0 -left-20 w-72 h-72 rounded-full bg-sky-400/10 blur-3xl" />

      {/* Brand header */}
      <div className="relative z-10 flex items-center gap-3">
        <div className="w-11 h-11 rounded-xl bg-white/10 border border-white/15 backdrop-blur flex items-center justify-center">
          <Activity className="w-5 h-5 text-blue-200" />
        </div>
        <div className="leading-tight">
          <p className="text-white font-semibold text-sm tracking-wide">SIGMA-MECTS, SA</p>
          <p className="text-[11px] text-slate-300/80 tracking-wider uppercase">
            Gestão & Monitoria de Activos
          </p>
        </div>
      </div>

      {/* Hero text */}
      <div className="relative z-10 max-w-md">
        <motion.h2
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: "easeOut" }}
          className="text-3xl xl:text-[2.6rem] font-semibold text-white leading-[1.1] tracking-tight"
        >
          Monitorização inteligente de activos e manutenção
        </motion.h2>
        <motion.p
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.1, ease: "easeOut" }}
          className="mt-4 text-sm text-slate-300/90 leading-relaxed"
        >
          Uma plataforma integrada para gestão de cabines, selos, inventário e
          manutenção — com visão executiva em tempo real.
        </motion.p>
      </div>

      {/* KPI grid */}
      <div className="relative z-10 grid grid-cols-2 gap-3 max-w-md">
        {KPIS.map((kpi, i) => (
          <KpiCard key={kpi.key} kpi={kpi} index={i} start={inView} />
        ))}
      </div>

      {/* Footer */}
      <div className="relative z-10 flex items-center justify-between text-[11px] text-slate-400/80">
        <span>© {new Date().getFullYear()} SIGMA-MECTS, SA · Moçambique</span>
        <span className="flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          Sistema operacional
        </span>
      </div>
    </div>
  );
}