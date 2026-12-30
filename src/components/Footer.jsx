import { Wrench } from "lucide-react";

export default function Footer() {
  return (
    <footer className="mt-12 border-t border-white/10 py-6 px-4">
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-center gap-3 text-center">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-blue-600 flex items-center justify-center shadow-lg shadow-blue-500/30">
            <Wrench className="w-4 h-4 text-white" />
          </div>
          <span className="text-white font-bold text-sm tracking-widest">SIGMA-MECTS, SA</span>
        </div>

        <p className="text-slate-400 text-xs">
          © {new Date().getFullYear()} SIGMA-MECTS, SA — Todos os direitos reservados
        </p>
        <p className="text-slate-500 text-xs italic">Inovação digital, Impacto real.</p>
      </div>
    </footer>
  );
}