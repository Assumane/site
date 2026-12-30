import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Printer, TrendingUp, Wrench, ArrowUpRight, AlertTriangle, Calculator } from "lucide-react";
import ExportButtons from "./ExportButtons";
import { cn } from "@/lib/utils";

const CORRIDOR_COLORS = { Norte: "bg-blue-100 text-blue-700", Centro: "bg-purple-100 text-purple-700", Sul: "bg-orange-100 text-orange-700" };

const Row = ({ label, value, highlight }) => (
  <div className={cn("flex items-center justify-between py-1.5 text-sm border-b border-slate-100 last:border-0", highlight && "font-bold text-slate-900")}>
    <span className="text-slate-600">{label}</span>
    <span className={cn("font-semibold tabular-nums", highlight ? "text-slate-900 text-base" : "text-slate-800")}>
      {String(value || 0).padStart(2, '0')}
    </span>
  </div>
);

const Section = ({ title, children, accent = "bg-slate-50" }) => (
  <Card className="border border-slate-200 shadow-sm overflow-hidden">
    <CardHeader className={cn("py-3 px-4", accent)}>
      <CardTitle className="text-sm font-bold uppercase tracking-wide text-slate-700">{title}</CardTitle>
    </CardHeader>
    <CardContent className="px-4 pt-3 pb-4">{children}</CardContent>
  </Card>
);

export default function DailyReportView({ report }) {
  // Auto-calculated stock
  const stockGranel = Math.max(0, (report.stock_anterior_granel||0) + (report.entrada_granel||0) - (report.saida_granel||0));
  const stockContentor = Math.max(0, (report.stock_anterior_contentor||0) + (report.entrada_contentor||0) - (report.saida_contentor||0));
  const stockCombustivel = Math.max(0, (report.stock_anterior_combustivel||0) + (report.entrada_combustivel||0) - (report.saida_combustivel||0));
  // fallback to stored if no anterior data
  const displayGranel = report.stock_anterior_granel != null ? stockGranel : (report.stock_concertar_granel||0);
  const displayContentor = report.stock_anterior_contentor != null ? stockContentor : (report.stock_concertar_contentor||0);
  const displayCombustivel = report.stock_anterior_combustivel != null ? stockCombustivel : (report.stock_concertar_combustivel||0);
  const totalStock = displayGranel + displayContentor + displayCombustivel;
  const totalBacklog = (report.backlog_granel||0)+(report.backlog_contentor||0)+(report.backlog_combustivel||0);

  const kpis = [
    { icon: TrendingUp, label: "Entrada", value: (report.entrada_granel||0)+(report.entrada_contentor||0)+(report.entrada_combustivel||0), color: "text-blue-600 bg-blue-50" },
    { icon: Wrench, label: "Reparado", value: (report.reparado_granel||0)+(report.reparado_contentor||0)+(report.reparado_combustivel||0), color: "text-emerald-600 bg-emerald-50" },
    { icon: ArrowUpRight, label: "Saída", value: (report.saida_granel||0)+(report.saida_contentor||0)+(report.saida_combustivel||0), color: "text-purple-600 bg-purple-50" },
    { icon: AlertTriangle, label: "Backlog", value: totalBacklog, color: "text-orange-600 bg-orange-50" },
    { icon: Calculator, label: "Stock Manutenção", value: totalStock, color: "text-teal-700 bg-teal-50" },
  ];

  return (
    <div className="space-y-6 print:space-y-4">
      <div className="flex justify-end gap-3 print:hidden">
        <ExportButtons report={report} />
        <Button onClick={() => window.print()} variant="outline">
          <Printer className="w-4 h-4 mr-2" />Imprimir
        </Button>
      </div>

      <div id="report-content" className="space-y-5">
        {/* Header card */}
        <div className="bg-gradient-to-r from-slate-800 to-slate-700 text-white rounded-2xl p-6 shadow-lg">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold">Relatório Diário da Manutenção</h1>
              <p className="text-slate-300 text-sm mt-1">{format(new Date(report.date), "EEEE, dd 'de' MMMM 'de' yyyy", { locale: ptBR })}</p>
            </div>
            <Badge className={cn("text-sm px-4 py-1.5 self-start sm:self-auto", CORRIDOR_COLORS[report.location] || "bg-slate-200")}>
              Corredor {report.location}
            </Badge>
          </div>
          {/* KPI Row */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mt-5">
            {kpis.map(({ icon: Icon, label, value, color }) => (
              <div key={label} className="bg-white/10 rounded-xl p-3 text-center">
                <p className="text-2xl font-bold text-white">{value}</p>
                <p className="text-xs text-slate-300 mt-0.5">{label}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Stock Auto Calculation */}
        <Card className="border-2 border-teal-200 bg-teal-50/50 shadow-sm">
          <CardHeader className="py-3 px-4 bg-teal-100/60">
            <CardTitle className="text-sm font-bold uppercase tracking-wide text-teal-800 flex items-center gap-2">
              <Calculator className="w-4 h-4" />Stock em Manutenção (Calculado Automaticamente)
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pt-3 pb-4">
            <p className="text-xs text-teal-600 font-mono mb-3">Stock = Stock Anterior + Entrada − Saída</p>
            <div className="grid grid-cols-3 gap-4">
              {[
                { label: "Granel", ant: report.stock_anterior_granel||0, ent: report.entrada_granel||0, sai: report.saida_granel||0, val: displayGranel },
                { label: "Contentor", ant: report.stock_anterior_contentor||0, ent: report.entrada_contentor||0, sai: report.saida_contentor||0, val: displayContentor },
                { label: "Combustível", ant: report.stock_anterior_combustivel||0, ent: report.entrada_combustivel||0, sai: report.saida_combustivel||0, val: displayCombustivel },
              ].map(({ label, ant, ent, sai, val }) => (
                <div key={label} className="bg-white rounded-xl p-3 border border-teal-100 text-center">
                  <p className="text-xs text-slate-500 mb-1 font-medium">{label}</p>
                  <p className="text-2xl font-black text-teal-700">{val}</p>
                  <p className="text-xs text-slate-400 font-mono mt-1">{ant}+{ent}−{sai}</p>
                </div>
              ))}
            </div>
            <div className="mt-3 pt-3 border-t border-teal-200 text-right">
              <span className="text-sm text-teal-700">Total: <strong className="text-xl">{totalStock}</strong></span>
            </div>
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Section title="Entrada de Material" accent="bg-blue-50">
            <Row label="Granel" value={report.entrada_granel} />
            <Row label="Contentor" value={report.entrada_contentor} />
            <Row label="Combustível" value={report.entrada_combustivel} />
            <Row label="Handhelds" value={report.entrada_handhelds} />
            <Row label="Redes Nuctech" value={report.entrada_redes_nuctech} />
            <Row label="Pontas Móveis" value={report.entrada_pontas_moveis} />
            <Row label="Pontas Carregamento" value={report.entrada_pontas_carregamento} />
          </Section>

          <Section title="Material Reparado" accent="bg-emerald-50">
            <Row label="Granel" value={report.reparado_granel} />
            <Row label="Contentor" value={report.reparado_contentor} />
            <Row label="Combustível" value={report.reparado_combustivel} />
            <Row label="Handhelds" value={report.reparado_handhelds} />
            <Row label="Redes NT" value={report.reparado_redes_nt} />
            <Row label="Pontas Móveis" value={report.reparado_pontas_moveis} />
            <Row label="Pontas Fixas" value={report.reparado_pontas_fixas} />
            <Row label="Pontas Carregamento" value={report.reparado_pontas_carregamento} />
          </Section>

          <Section title="Testagem e Saída" accent="bg-purple-50">
            <Row label="Granel" value={report.saida_granel} />
            <Row label="Contentor" value={report.saida_contentor} />
            <Row label="Combustível" value={report.saida_combustivel} />
            <Row label="Handhelds" value={report.saida_handhelds} />
            <Row label="Redes NT" value={report.saida_redes_nt} />
            <Row label="Redes JT" value={report.saida_redes_jt} />
            <Row label="Pontas Móveis" value={report.saida_pontas_moveis} />
            <Row label="Pontas Carregamento" value={report.saida_pontas_carregamento} />
          </Section>

          <Section title="Reparados na Sala">
            <Row label="Granel NT" value={report.reparado_sala_granel_nt} />
            <Row label="Contentor NT" value={report.reparado_sala_contentor_nt} />
            <Row label="Combustível NT" value={report.reparado_sala_combustivel_nt} />
            <Row label="Combustível Bons" value={report.reparado_sala_combustivel_bons} />
          </Section>

          <Section title="Backlog" accent="bg-orange-50">
            <Row label="Granel" value={report.backlog_granel} />
            <Row label="Contentor" value={report.backlog_contentor} />
            <Row label="Combustível" value={report.backlog_combustivel} />
            <Row label="Combustível JT" value={report.combustivel_jt} />
            <Row label="Total Backlog" value={totalBacklog} highlight />
          </Section>

          <Section title="Handhelds e Redes">
            <Row label="Handhelds" value={report.handhelds_count} />
            <Row label="Falta LCD" value={report.handhelds_falta_lcd} />
            <Row label="Redes NT" value={report.redes_nt_count} />
            <Row label="Redes Danificadas" value={report.redes_nt_danificadas} />
          </Section>
        </div>

        {(report.firmware_granel||report.firmware_contentor||report.firmware_combustivel) > 0 && (
          <Section title="Firmware Update" accent="bg-indigo-50">
            <div className="grid grid-cols-3 gap-3">
              {[["Granel", report.firmware_granel], ["Contentor", report.firmware_contentor], ["Combustível", report.firmware_combustivel]].map(([l,v]) => (
                <div key={l} className="text-center">
                  <p className="text-2xl font-bold text-indigo-700">{v||0}</p>
                  <p className="text-xs text-slate-500">{l}</p>
                </div>
              ))}
            </div>
          </Section>
        )}

        {report.discricao_varias && (
          <Section title="Discrição das Várias">
            <p className="text-sm text-slate-700">{report.discricao_varias}</p>
          </Section>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Section title="Aspectos Positivos" accent="bg-emerald-50">
            <div className="space-y-1">
              {report.aspectos_positivos?.split('\n').filter(l => l.trim()).map((l, i) => (
                <div key={i} className="flex items-start gap-2 text-sm text-slate-700">
                  <span className="text-emerald-500 mt-0.5">✓</span>{l}
                </div>
              ))}
            </div>
          </Section>
          <Section title="Aspectos Negativos" accent="bg-red-50">
            <div className="space-y-1">
              {report.aspectos_negativos?.split('\n').filter(l => l.trim()).map((l, i) => (
                <div key={i} className="flex items-start gap-2 text-sm text-slate-700">
                  <span className="text-red-400 mt-0.5">✗</span>{l}
                </div>
              ))}
            </div>
          </Section>
        </div>
      </div>
    </div>
  );
}