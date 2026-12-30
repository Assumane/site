import { useState, useEffect } from "react";
import { Wrench, ShieldCheck, Clock, MapPin, Sun, Moon, Sunset } from "lucide-react";
import { format } from "date-fns";
import { pt } from "date-fns/locale";

const ROLE_LABELS = {
  admin: { label: "Administrador", color: "bg-red-500/20 text-red-300 border-red-400/30" },
  gestor: { label: "Gestor", color: "bg-yellow-500/20 text-yellow-300 border-yellow-400/30" },
  tecnico: { label: "Técnico", color: "bg-green-500/20 text-green-300 border-green-400/30" }
};

// Turnos: Manhã 06–14, Tarde 14–22, Noite 22–06
function getTurno(hour) {
  if (hour >= 6 && hour < 14) return { label: "Turno Manhã", icon: Sun, color: "text-yellow-300", bg: "bg-yellow-500/20 border-yellow-400/30" };
  if (hour >= 14 && hour < 22) return { label: "Turno Tarde", icon: Sunset, color: "text-orange-300", bg: "bg-orange-500/20 border-orange-400/30" };
  return { label: "Turno Noite", icon: Moon, color: "text-indigo-300", bg: "bg-indigo-500/20 border-indigo-400/30" };
}

export default function SystemBanner({ user }) {
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const hour = now.getHours();
  const greeting = hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite";
  const firstName = user?.full_name?.split(" ")[0] || "";
  const role = user?.role || "tecnico";
  const roleInfo = ROLE_LABELS[role] || ROLE_LABELS["tecnico"];
  const turno = getTurno(hour);
  const TurnoIcon = turno.icon;

  return (
    <div className="relative overflow-hidden from-blue-700 via-blue-800 to-slate-900 p-5 sm:p-6 shadow-2xl border border-white/10 mx-4 sm:mx-6 lg:mx-8 mt-5 text-[hsl(var(--foreground))] bg-[#233258] rounded-[64px] opacity-85">
      {/* decorative */}
      <div className="absolute -top-10 -right-10 w-48 h-48 rounded-full bg-blue-500/20 blur-2xl pointer-events-none" />
      <div className="absolute -bottom-8 -left-8 w-36 h-36 rounded-full bg-blue-400/10 blur-2xl pointer-events-none" />

      <div className="relative flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-[#1c2e59] opacity-90 rounded-xl">
        {/* Left: title */}
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 bg-white flex items-center justify-center flex-shrink-0 shadow-lg overflow-hidden p-1 rounded-xl">
            <img src="https://media.base44.com/images/public/6996fba6fde677717ea5bea4/2a4a95f8a_MECTS1.jpg" alt="MECTS" className="w-full h-full object-contain mx-2" />
          </div>
          <div>
            <p className="font-medium tracking-widest mb-0.5 text-xl text-[hsl(var(--popover))] no-underline not-italic text-left uppercase [font-family:'Literata',_serif]">
              {greeting}{firstName ? `, ${firstName}` : ""}
            </p>
            <h1 className="leading-tight tracking-tight text-left text-2xl sm:text-2xl [font-family:'Literata',_serif] font-medium text-[hsl(var(--background))]">SIGMA - SISTEMA INTEGRADO DE GESTÃO & MONITORIA DE ACTIVOS -MECTS, SA  

            </h1>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="tracking-widest [font-family:'Literata',_serif] no-underline font-semibold text-[hsl(var(--sidebar-primary-foreground))] not-italic text-sm">"Inovação Digital, Impacto Real"</span>
              {user?.corridor &&
              <span className="flex items-center gap-1 text-blue-200 text-xs">
                  <MapPin className="w-3 h-3" />
                  Corredor {user.corridor}
                </span>
              }
            </div>
          </div>
        </div>

        {/* Right: badges + clock + turno */}
        <div className="flex flex-row sm:flex-col items-center sm:items-end gap-2">
          {/* Role badge */}
          <span className={`text-xs font-semibold px-3 py-1 rounded-full border ${roleInfo.color}`}>
            {roleInfo.label}
          </span>

          {/* Turno */}
          <span className={`flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full border ${turno.bg} ${turno.color}`}>
            <TurnoIcon className="w-3.5 h-3.5" />
            {turno.label}
          </span>

          {/* Status */}
          <div className="flex items-center gap-1.5 bg-white/10 border border-white/20 rounded-xl px-2.5 py-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-green-400" />
            <span className="text-white text-xs font-medium">Operacional</span>
          </div>

          {/* Relógio em tempo real */}
          <div className="flex items-center gap-1.5 bg-white/10 border border-white/20 px-2.5 py-1.5 opacity-100 rounded-[64px]">
            <Clock className="w-3.5 h-3.5 text-blue-300" />
            <span className="text-white text-xs font-mono font-semibold tabular-nums">
              <span className="text-blue-200 capitalize">{format(now, "EEEE", { locale: pt })}</span>
              <span className="text-blue-300 mx-1">·</span>
              {format(now, "dd/MM/yyyy")}
              <span className="text-blue-300 mx-1">·</span>
              {format(now, "HH:mm:ss")}
            </span>
          </div>
        </div>
      </div>
    </div>);

}