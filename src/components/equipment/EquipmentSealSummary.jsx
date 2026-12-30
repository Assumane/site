import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Wrench, AlertTriangle, Clock, Send, PackageX } from "lucide-react";

const SEAL_TYPES = ["Granel", "Contentor", "Combustivel"];

const SEAL_COLORS = {
  Granel: "bg-amber-500/20 text-amber-300 border-amber-500/30",
  Contentor: "bg-cyan-500/20 text-cyan-300 border-cyan-500/30",
  Combustivel: "bg-red-500/20 text-red-300 border-red-500/30",
};

const CATEGORY_CONFIG = {
  "sob-manutencao": {
    label: "Sob Manutenção",
    icon: Wrench,
    color: "text-amber-400",
    bg: "bg-amber-500/10 border-amber-500/20",
    badge: "bg-amber-500/20 text-amber-200",
  },
  "reparado-falta-entregar": {
    label: "Reparados — A Entregar às Operações",
    icon: Send,
    color: "text-green-400",
    bg: "bg-green-500/10 border-green-500/20",
    badge: "bg-green-500/20 text-green-200",
  },
  "danificados-totalidade": {
    label: "Danificados na Totalidade",
    icon: PackageX,
    color: "text-red-400",
    bg: "bg-red-500/10 border-red-500/20",
    badge: "bg-red-500/20 text-red-200",
  },
  backlog: {
    label: "Backlog",
    icon: Clock,
    color: "text-purple-400",
    bg: "bg-purple-500/10 border-purple-500/20",
    badge: "bg-purple-500/20 text-purple-200",
  },
};

export default function EquipmentSealSummary({ equipment, corridorFilter }) {
  const stats = useMemo(() => {
    const filtered = corridorFilter && corridorFilter !== "all"
      ? equipment.filter(e => e.corridor === corridorFilter)
      : equipment;

    const result = {};

    SEAL_TYPES.forEach(seal => {
      const sealItems = filtered.filter(e => e.seal_type === seal);

      // Reparados = secondary_status === "reparado" (independentemente do status principal)
      // A entregar = reparados - já enviados (saida)
      const reparados = sealItems.filter(e => e.secondary_status === "reparado").length;
      const saidas = sealItems.filter(e => e.status === "saida").length;
      const aEntregar = Math.max(0, reparados - saidas);

      result[seal] = {
        "sob-manutencao": sealItems.filter(e => e.status === "sob-manutencao").length,
        "reparado-falta-entregar": aEntregar,
        "danificados-totalidade": sealItems.filter(e => e.status === "danificados-totalidade").length,
        backlog: sealItems.filter(e => e.status === "backlog").length,
        total: sealItems.length,
      };
    });

    return result;
  }, [equipment, corridorFilter]);

  return (
    <div className="space-y-4 mb-6">
      <h2 className="text-white font-semibold text-sm uppercase tracking-wider opacity-70">
        Resumo por Tipo de Selo
      </h2>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {SEAL_TYPES.map(seal => {
          const s = stats[seal] || {};
          return (
            <Card key={seal} className="bg-white/10 backdrop-blur-sm border border-white/10">
              <CardHeader className="pb-2 pt-4 px-4">
                <CardTitle className="flex items-center justify-between">
                  <span className={`text-sm font-bold px-2.5 py-1 rounded-md border ${SEAL_COLORS[seal]}`}>
                    {seal}
                  </span>
                  <span className="text-xs text-slate-400">{stats[seal]?.total ?? 0} total</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="px-4 pb-4 space-y-2">
                {Object.entries(CATEGORY_CONFIG).map(([key, cfg]) => {
                  const count = s[key] ?? 0;
                  const Icon = cfg.icon;
                  return (
                    <div
                      key={key}
                      className={`flex items-center justify-between px-3 py-2 rounded-lg border ${cfg.bg}`}
                    >
                      <div className="flex items-center gap-2">
                        <Icon className={`w-3.5 h-3.5 ${cfg.color}`} />
                        <span className="text-xs text-slate-300">{cfg.label}</span>
                      </div>
                      <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${cfg.badge}`}>
                        {count}
                      </span>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}