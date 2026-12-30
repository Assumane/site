import { useMemo, useState } from "react";
import { useSealMaintenanceFinance } from "@/hooks/useSealMaintenanceFinance";
import { exportFinanceExcel, exportFinancePdf } from "@/lib/sealMaintenanceFinanceExport";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, Coins, Wrench, Package, TrendingUp, MapPin, User, AlertCircle, Building2, Layers } from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
  PieChart, Pie, Cell, LineChart, Line, Legend,
} from "recharts";
import FinanceFilters from "@/components/seals/finance/FinanceFilters";
import PerSealDetailTable from "@/components/seals/finance/PerSealDetailTable";
import { useTranslation } from "@/lib/i18n";

const SEAL_TYPE_COLORS = {
  Granel: "#3b82f6",
  Contentor: "#f59e0b",
  Combustivel: "#ef4444",
  Master: "#8b5cf6",
  Slave: "#10b981",
  "—": "#94a3b8",
};

const SUPPLIER_COLORS = ["#3b82f6", "#f59e0b", "#10b981", "#ef4444"];
const CORRIDOR_COLORS = ["#3b82f6", "#10b981", "#f59e0b", "#ef4444"];

function fmtMZN(v) {
  return `${(v || 0).toLocaleString("pt-PT", { minimumFractionDigits: 0, maximumFractionDigits: 2 })} MZN`;
}

function KpiCard({ icon: Icon, label, value, sub, tone }) {
  return (
    <Card className={`p-4 border ${tone || "border-slate-200 bg-white"}`}>
      <div className="flex items-center gap-2 mb-1.5">
        <Icon className="w-4 h-4 text-slate-500" />
        <span className="text-[11px] uppercase tracking-wide text-slate-500 font-semibold">{label}</span>
      </div>
      <p className="text-xl font-bold text-slate-800">{value}</p>
      {sub && <p className="text-[11px] text-slate-400 mt-0.5">{sub}</p>}
    </Card>
  );
}

function BreakdownTable({ icon: Icon, title, headers, rows, emptyMsg }) {
  return (
    <Card className="p-4 border border-slate-200 bg-white">
      <h4 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
        <Icon className="w-4 h-4 text-slate-500" />{title}
      </h4>
      {rows.length === 0 ? (
        <p className="text-xs text-slate-400 text-center py-8">{emptyMsg || "Sem dados."}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr>
                {headers.map((h, i) => (
                  <th key={i} className={h.align === "right" ? "text-right text-slate-500" : "text-left text-slate-500"}>{h.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => (
                <tr key={i} className="border-b border-slate-100">
                  {row.map((cell, j) => (
                    <td key={j} className={`py-2 ${headers[j].align === "right" ? "text-right" : "text-left"} ${j === row.length - 1 ? "font-semibold text-slate-800" : "text-slate-700"}`}>
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

export default function SealMaintenanceFinancialDashboard() {
  const { t } = useTranslation();
  const [corridor, setCorridor] = useState("all");
  const [sealType, setSealType] = useState("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [monthYear, setMonthYear] = useState("");
  const [terminal, setTerminal] = useState("all");
  const [technician, setTechnician] = useState("all");
  const [maintenanceType, setMaintenanceType] = useState("all");

  const { data, isLoading, isError, refetch } = useSealMaintenanceFinance({
    corridor, sealType, startDate, endDate, terminal, technician, maintenanceType,
  });

  // Popula dropdowns de terminal e técnico a partir dos dados carregados.
  const terminals = useMemo(() => {
    if (!data) return [];
    return [...new Set(data.byTerminal.map((s) => s.terminal).filter(Boolean))].sort();
  }, [data]);

  const technicians = useMemo(() => {
    if (!data) return [];
    return [...new Set(data.byTechnician.map((t) => t.technician).filter((t) => t && t !== "—"))].sort();
  }, [data]);

  const handleReset = () => {
    setCorridor("all"); setSealType("all"); setStartDate(""); setEndDate("");
    setMonthYear(""); setTerminal("all"); setTechnician("all"); setMaintenanceType("all");
  };

  const handleExportCsv = () => {
    if (!data) return;
    const headers = ["Selo", "Tipo", "Fabricante", "Corredor", "Intervenções", "Custo Total (MZN)"];
    const rows = data.perSeal.map((s) => [
      s.equipment_number, s.seal_type, s.supplier, s.corridor,
      s.interventions, s.totalCost.toFixed(2),
    ]);
    rows.push([]);
    rows.push(["TOTAL", "", "", "", "", data.summary.totalCost.toFixed(2)]);
    const csv = [headers, ...rows]
      .map((r) => r.map((c) => `"${(c || "").toString().replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `financeiro_manutencao_selos_${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportExcel = () => {
    if (!data) return;
    exportFinanceExcel(data, { corridor, sealType, startDate, endDate, terminal, technician, maintenanceType });
  };

  const handleExportPdf = () => {
    if (!data) return;
    exportFinancePdf(data, { corridor, sealType, startDate, endDate, terminal, technician, maintenanceType });
  };

  if (isLoading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="w-6 h-6 animate-spin text-blue-400" />
      </div>
    );
  }

  if (isError && !data) {
    return (
      <div role="alert" className="rounded-xl border border-destructive/30 bg-card p-4 text-sm text-foreground">
        <p>{t("finance.load_error")}</p>
        <button type="button" className="mt-2 font-semibold text-primary underline" onClick={() => refetch()}>{t("common.refresh")}</button>
      </div>
    );
  }

  const s = data.summary;

  const monthlyData = data.monthlyEvolution.map((m) => ({
    month: m.month, Custo: Math.round(m.cost), Intervencoes: m.count,
  }));
  const corridorData = data.byCorridor.map((c, i) => ({
    corredor: c.corridor, Custo: Math.round(c.cost),
    fill: CORRIDOR_COLORS[i % CORRIDOR_COLORS.length],
  }));
  const sealTypeData = data.bySealType.map((t) => ({
    name: t.type, value: Math.round(t.cost), count: t.count,
  }));
  const supplierData = data.bySupplier.map((t, i) => ({
    name: t.supplier, value: Math.round(t.cost), count: t.count, seals: t.seals,
    fill: SUPPLIER_COLORS[i % SUPPLIER_COLORS.length],
  }));
  const terminalData = data.byTerminal.map((t) => ({
    name: (t.terminal || "—").length > 14 ? (t.terminal || "—").substring(0, 14) + "…" : (t.terminal || "—"),
    Custo: Math.round(t.cost), count: t.count,
  }));
  const partTypeData = data.byPartType.map((t) => ({
    name: (t.category || "—").length > 16 ? (t.category || "—").substring(0, 16) + "…" : (t.category || "—"),
    Custo: Math.round(t.cost), Qtd: t.quantity,
  }));
  const topPartsData = data.partsByFinancialImpact.slice(0, 8).map((p) => ({
    name: (p.name || "—").length > 18 ? (p.name || "—").substring(0, 18) + "…" : (p.name || "—"),
    Custo: Math.round(p.cost), Qtd: p.quantity,
  }));

  return (
    <div className="space-y-5">
      {/* Filtros */}
      <FinanceFilters
        corridor={corridor} setCorridor={setCorridor}
        sealType={sealType} setSealType={setSealType}
        startDate={startDate} setStartDate={setStartDate}
        endDate={endDate} setEndDate={setEndDate}
        monthYear={monthYear} setMonthYear={setMonthYear}
        terminal={terminal} setTerminal={setTerminal}
        technician={technician} setTechnician={setTechnician}
        maintenanceType={maintenanceType} setMaintenanceType={setMaintenanceType}
        terminals={terminals}
        technicians={technicians}
        onExportCsv={handleExportCsv}
        onExportExcel={handleExportExcel}
        onExportPdf={handleExportPdf}
        onReset={handleReset}
      />

      {s.catalogPricedMovements > 0 && (
        <p className="rounded-lg border border-border bg-muted p-3 text-xs text-muted-foreground">
          {t("finance.catalog_note", { count: s.catalogPricedMovements })}
        </p>
      )}

      {/* Alerta peças sem preço */}
      {s.partsWithoutPrice.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
          <div className="text-xs text-amber-800">
            {t("finance.missing_prices", { count: s.partsWithoutPrice.length })}
          </div>
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <KpiCard icon={Coins} label="Custo Total" value={fmtMZN(s.totalCost)} sub="manutenções concluídas" tone="border-emerald-200 bg-emerald-50/40" />
        <KpiCard icon={Wrench} label="Selos Reparados" value={s.sealsRepaired} sub={`${s.totalInterventions} intervenções`} />
        <KpiCard icon={Package} label="Peças Consumidas" value={s.totalPartsQty} sub="quantidade total" />
        <KpiCard icon={TrendingUp} label="Custo Médio/Selo" value={fmtMZN(s.avgCostPerSeal)} sub="por selo reparado" />
        <KpiCard icon={TrendingUp} label="Custo Médio/Interv." value={fmtMZN(s.avgCostPerIntervention)} sub="por intervenção" />
        <KpiCard icon={AlertCircle} label="Peças sem Preço" value={s.partsWithoutPrice.length} sub="cadastro incompleto" tone={s.partsWithoutPrice.length > 0 ? "border-amber-200 bg-amber-50/40" : ""} />
      </div>

      {/* Gráficos linha 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="p-4 border border-slate-200 bg-white">
          <h4 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-blue-500" />Evolução Mensal dos Custos
          </h4>
          {monthlyData.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-8">Sem dados.</p>
          ) : (
            <ResponsiveContainer width="100%" height={250}>
              <LineChart data={monthlyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => v.toLocaleString("pt-PT")} />
                <Tooltip formatter={(v) => fmtMZN(v)} />
                <Line type="monotone" dataKey="Custo" stroke="#3b82f6" strokeWidth={2} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </Card>

        <Card className="p-4 border border-slate-200 bg-white">
          <h4 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
            <MapPin className="w-4 h-4 text-emerald-500" />Comparação por Corredor
          </h4>
          {corridorData.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-8">Sem dados.</p>
          ) : (
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={corridorData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="corredor" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => v.toLocaleString("pt-PT")} />
                <Tooltip formatter={(v) => fmtMZN(v)} />
                <Bar dataKey="Custo" radius={[4, 4, 0, 0]}>
                  {corridorData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </Card>
      </div>

      {/* Gráficos linha 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="p-4 border border-slate-200 bg-white">
          <h4 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
            <Wrench className="w-4 h-4 text-purple-500" />Distribuição por Tipo de Selo
          </h4>
          {sealTypeData.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-8">Sem dados.</p>
          ) : (
            <ResponsiveContainer width="100%" height={250}>
              <PieChart>
                <Pie data={sealTypeData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label={({ name, value }) => `${name}: ${fmtMZN(value)}`}>
                  {sealTypeData.map((entry, idx) => (
                    <Cell key={idx} fill={SEAL_TYPE_COLORS[entry.name] || "#94a3b8"} />
                  ))}
                </Pie>
                <Tooltip formatter={(v) => fmtMZN(v)} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </Card>

        <Card className="p-4 border border-slate-200 bg-white">
          <h4 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
            <Building2 className="w-4 h-4 text-indigo-500" />Custo por Fabricante
          </h4>
          {supplierData.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-8">Sem dados.</p>
          ) : (
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={supplierData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => v.toLocaleString("pt-PT")} />
                <Tooltip formatter={(v) => fmtMZN(v)} />
                <Bar dataKey="value" name="Custo" radius={[4, 4, 0, 0]}>
                  {supplierData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.fill} />
                  ))}
                </Bar>
                <Legend wrapperStyle={{ fontSize: 11 }} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </Card>
      </div>

      {/* Gráficos linha 3 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="p-4 border border-slate-200 bg-white">
          <h4 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
            <MapPin className="w-4 h-4 text-cyan-500" />Custo por Terminal / Localização
          </h4>
          {terminalData.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-8">Sem dados.</p>
          ) : (
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={terminalData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" tick={{ fontSize: 11 }} tickFormatter={(v) => v.toLocaleString("pt-PT")} />
                <YAxis dataKey="name" type="category" tick={{ fontSize: 10 }} width={100} />
                <Tooltip formatter={(v) => fmtMZN(v)} />
                <Bar dataKey="Custo" fill="#06b6d4" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </Card>

        <Card className="p-4 border border-slate-200 bg-white">
          <h4 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
            <Layers className="w-4 h-4 text-orange-500" />Custo por Tipo de Peça
          </h4>
          {partTypeData.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-8">Sem dados.</p>
          ) : (
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={partTypeData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" tick={{ fontSize: 11 }} tickFormatter={(v) => v.toLocaleString("pt-PT")} />
                <YAxis dataKey="name" type="category" tick={{ fontSize: 10 }} width={110} />
                <Tooltip formatter={(v) => fmtMZN(v)} />
                <Bar dataKey="Custo" fill="#f97316" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </Card>
      </div>

      {/* Tabelas detalhadas linha 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <BreakdownTable
          icon={User} title="Custo por Técnico"
          headers={[{label:"Técnico"},{label:"Interv.",align:"right"},{label:"Peças",align:"right"},{label:"Custo",align:"right"}]}
          rows={data.byTechnician.map((t) => [t.technician, t.count, t.parts, fmtMZN(t.cost)])}
        />
        <BreakdownTable
          icon={Building2} title="Custo por Fabricante"
          headers={[{label:"Fabricante"},{label:"Mov.",align:"right"},{label:"Selos",align:"right"},{label:"Custo",align:"right"}]}
          rows={data.bySupplier.map((t) => [t.supplier, t.count, t.seals, fmtMZN(t.cost)])}
        />
      </div>

      {/* Tabelas detalhadas linha 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <BreakdownTable
          icon={MapPin} title="Custo por Terminal / Localização"
          headers={[{label:"Terminal/Localização"},{label:"Mov.",align:"right"},{label:"Custo",align:"right"}]}
          rows={data.byTerminal.map((t) => [t.terminal, t.count, fmtMZN(t.cost)])}
        />
        <BreakdownTable
          icon={Layers} title="Consumo Financeiro por Tipo de Peça"
          headers={[{label:"Tipo/Categoria"},{label:"Qtd.",align:"right"},{label:"Mov.",align:"right"},{label:"Custo",align:"right"}]}
          rows={data.byPartType.map((t) => [t.category, t.quantity, t.count, fmtMZN(t.cost)])}
        />
      </div>

      {/* Detalhe individual expansível por selo */}
      <PerSealDetailTable perSeal={data.perSeal} />

      {/* Peças mais utilizadas e por impacto financeiro */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="p-4 border border-slate-200 bg-white">
          <h4 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
            <Package className="w-4 h-4 text-amber-500" />Top Materiais por Impacto Financeiro
          </h4>
          {topPartsData.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-8">Sem dados.</p>
          ) : (
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={topPartsData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" tick={{ fontSize: 11 }} tickFormatter={(v) => v.toLocaleString("pt-PT")} />
                <YAxis dataKey="name" type="category" tick={{ fontSize: 10 }} width={110} />
                <Tooltip formatter={(v) => fmtMZN(v)} />
                <Bar dataKey="Custo" fill="#f59e0b" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </Card>

        <Card className="p-4 border border-slate-200 bg-white">
          <h4 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
            <Package className="w-4 h-4 text-blue-500" />Peças Mais Utilizadas
          </h4>
          {data.mostUsedParts.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-8">Sem dados.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr>
                    <th className="text-left text-slate-500">Peça</th>
                    <th className="text-left text-slate-500">Código</th>
                    <th className="text-right text-slate-500">Qtd Total</th>
                    <th className="text-right text-slate-500">Custo Total</th>
                  </tr>
                </thead>
                <tbody>
                  {data.mostUsedParts.slice(0, 10).map((p, i) => (
                    <tr key={i} className="border-b border-slate-100">
                      <td className="py-2 text-slate-700">{p.name}</td>
                      <td className="py-2 text-slate-500 font-mono">{p.code}</td>
                      <td className="py-2 text-right">{p.quantity}</td>
                      <td className="py-2 text-right font-semibold text-slate-800">{fmtMZN(p.cost)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}