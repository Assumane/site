import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FileText } from "lucide-react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

const LOC_COLORS = { Norte: "bg-blue-500/20 text-blue-300", Centro: "bg-purple-500/20 text-purple-300", Sul: "bg-emerald-500/20 text-emerald-300" };

export default function RecentReportsList({ reports }) {
  const latest = reports.slice(0, 5);

  return (
    <Card className="border-0 bg-white/10 backdrop-blur-md shadow-xl border border-white/10">
      <CardHeader className="pb-2 flex flex-row items-center justify-between">
        <CardTitle className="text-white flex items-center gap-2 text-base">
          <FileText className="w-5 h-5 text-blue-300" />
          Últimos Relatórios
        </CardTitle>
        <Link to={createPageUrl("DailyReports")} className="text-xs text-blue-400 hover:text-blue-300">Ver todos →</Link>
      </CardHeader>
      <CardContent>
        {latest.length === 0 ? (
          <p className="text-slate-400 text-sm text-center py-4">Nenhum relatório registado</p>
        ) : (
          <div className="space-y-2">
            {latest.map(r => {
              const entrada = (r.entrada_granel || 0) + (r.entrada_contentor || 0) + (r.entrada_combustivel || 0);
              const reparado = (r.reparado_granel || 0) + (r.reparado_contentor || 0) + (r.reparado_combustivel || 0);
              const saida = (r.saida_granel || 0) + (r.saida_contentor || 0) + (r.saida_combustivel || 0);
              return (
                <Link key={r.id} to={createPageUrl("DailyReports")}
                  className="flex items-center justify-between bg-white/5 hover:bg-white/10 transition-colors rounded-xl px-3 py-2">
                  <div>
                    <p className="text-sm font-medium text-white">{format(new Date(r.date), "dd/MM/yyyy", { locale: ptBR })}</p>
                    <span className={`text-xs px-2 py-0.5 rounded-full ${LOC_COLORS[r.location] || "bg-slate-500/20 text-slate-300"}`}>
                      {r.location}
                    </span>
                  </div>
                  <div className="flex gap-3 text-xs text-slate-400">
                    <span>↓ <strong className="text-blue-300">{entrada}</strong></span>
                    <span>🔧 <strong className="text-emerald-300">{reparado}</strong></span>
                    <span>↑ <strong className="text-purple-300">{saida}</strong></span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}