import { useState, useMemo, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import {
  FileDown, Send, Loader2, Wrench, Package, TrendingUp,
  MapPin, Users, Calendar, CheckCircle, AlertTriangle, Mail,
  FileSpreadsheet, Presentation, FileText as FileWord, FileType2
} from "lucide-react";
import { format, startOfMonth, endOfMonth, isWithinInterval } from "date-fns";
import { pt } from "date-fns/locale";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { generateMonthlyReportPDF } from "@/lib/monthlyReportPDF";
import { exportMonthlyReportWord, exportMonthlyReportPptx, exportMonthlyReportExcel } from "@/lib/monthlyReportExport";
import { buildInstitutionalNotification } from "@/lib/notificationBuilder";
import SigmaNotificationTemplate from "@/components/notifications/SigmaNotificationTemplate";
import { useTranslation } from "@/lib/i18n";

const MONTHS = [
  "Janeiro","Fevereiro","Março","Abril","Maio","Junho",
  "Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"
];

const DAMAGE_LABELS = {
  "cabo-rebentado": "Cabo Rebentado",
  "falta-posicionamento-geografico": "Sem GPS",
  "problema-leds": "Problema LEDs",
  "bateria-danificada": "Bateria Danificada",
  "ponta-fixa-movel-danificada": "Ponta Fixa/Móvel",
  "placa-simcard-danificada": "SIM Card",
  "selo-extraviado": "Extraviado",
  "outro": "Outro",
};

function KpiCard({ label, value, icon: Icon, color = "blue" }) {
  const colors = {
    blue:   "bg-blue-500/15 text-blue-300 border-blue-400/20",
    green:  "bg-emerald-500/15 text-emerald-300 border-emerald-400/20",
    amber:  "bg-amber-500/15 text-amber-300 border-amber-400/20",
    purple: "bg-purple-500/15 text-purple-300 border-purple-400/20",
  };
  const iconColors = { blue: "text-blue-400", green: "text-emerald-400", amber: "text-amber-400", purple: "text-purple-400" };
  return (
    <div className={cn("rounded-2xl border p-5 flex items-center gap-4", colors[color])}>
      <Icon className={cn("w-6 h-6 flex-shrink-0", iconColors[color])} />
      <div>
        <p className="text-2xl font-bold text-white">{value}</p>
        <p className="text-xs mt-0.5 opacity-80">{label}</p>
      </div>
    </div>
  );
}

export default function MonthlyReport() {
  const { t } = useTranslation();
  const now = new Date();
  const [month, setMonth]           = useState(now.getMonth() + 1);
  const [year, setYear]             = useState(now.getFullYear());
  const [corridor, setCorridor]     = useState("all");
  const [technician, setTechnician] = useState("all");
  const [sending, setSending]       = useState(false);
  const [emailNote, setEmailNote]   = useState("");
  const [currentUser, setCurrentUser] = useState(null);

  useEffect(() => { base44.auth.me().then(setCurrentUser).catch(() => {}); }, []);

  const { data: equipment = [], isLoading: l1 } = useQuery({
    queryKey: ["equipment"],
    queryFn: () => base44.entities.Equipment.list(),
  });
  const { data: movements = [], isLoading: l2 } = useQuery({
    queryKey: ["partMovements"],
    queryFn: () => base44.entities.PartMovement.list("-date"),
  });
  const { data: parts = [] } = useQuery({
    queryKey: ["parts"],
    queryFn: () => base44.entities.Part.list(),
  });
  const { data: technicians = [] } = useQuery({
    queryKey: ["technicians"],
    queryFn: () => base44.entities.Technician.list(),
  });
  const { data: supervisors = [] } = useQuery({
    queryKey: ["supervisors"],
    queryFn: () => base44.entities.Supervisor.list(),
  });
  const { data: allUsers = [] } = useQuery({
    queryKey: ["users"],
    queryFn: async () => { try { return await base44.entities.User.list(); } catch { return []; } },
  });

  const isLoading = l1 || l2;

  // Period
  const monthStart = startOfMonth(new Date(year, month - 1, 1));
  const monthEnd   = endOfMonth(new Date(year, month - 1, 1));
  const inPeriod   = (d) => { try { return d && isWithinInterval(new Date(d), { start: monthStart, end: monthEnd }); } catch { return false; } };
  const monthLabel = format(new Date(year, month - 1, 1), "MMMM 'de' yyyy", { locale: pt });

  // Filtered data for preview
  const filteredRepaired = useMemo(() => {
    let r = equipment.filter(eq => eq.repair_date && inPeriod(eq.repair_date));
    if (corridor !== "all") r = r.filter(eq => eq.corridor === corridor);
    if (technician !== "all") r = r.filter(eq => eq.created_by === technician);
    return r;
  }, [equipment, corridor, technician, month, year]);

  const filteredMovements = useMemo(() => {
    let m = movements.filter(mv => mv.movement_type === "saida" && inPeriod(mv.date));
    if (corridor !== "all") {
      const pids = parts.filter(p => p.corridor === corridor).map(p => p.id);
      m = m.filter(mv => pids.includes(mv.part_id));
    }
    return m;
  }, [movements, corridor, month, year, parts]);

  const partConsumption = useMemo(() => {
    const map = {};
    filteredMovements.forEach(mv => {
      const p = parts.find(x => x.id === mv.part_id);
      if (!p) return;
      if (!map[p.id]) map[p.id] = { name: p.name, code: p.code, qty: 0, cost: 0 };
      map[p.id].qty += mv.quantity || 0;
      map[p.id].cost += mv.cost || 0;
    });
    return Object.values(map).sort((a, b) => b.qty - a.qty);
  }, [filteredMovements, parts]);

  const byType = useMemo(() => {
    const r = { Granel: 0, Contentor: 0, Combustivel: 0 };
    filteredRepaired.forEach(eq => { if (r[eq.seal_type] !== undefined) r[eq.seal_type]++; });
    return r;
  }, [filteredRepaired]);

  const totalCost = partConsumption.reduce((s, r) => s + r.cost, 0);

  // Gestors and managers to send to
  const gestors = useMemo(() => {
    const filtered = allUsers.filter(u => (u.role === "gestor" || u.role === "admin") && u.email);
    const supervisorEmails = supervisors.filter(s => s.corporate_email && (corridor === "all" || s.corridor === corridor)).map(s => ({ email: s.corporate_email, name: s.name }));
    const userGestors = filtered.map(u => ({ email: u.email, name: u.full_name || u.email }));
    // Merge unique
    const all = [...userGestors, ...supervisorEmails];
    const seen = new Set();
    return all.filter(g => { if (seen.has(g.email)) return false; seen.add(g.email); return true; });
  }, [allUsers, supervisors, corridor]);

  const [selectedGestors, setSelectedGestors] = useState([]);
  const [exporting, setExporting] = useState(null);

  useEffect(() => {
    setSelectedGestors(gestors.map(g => g.email));
  }, [gestors.length]);

  const toggleGestor = (email) => {
    setSelectedGestors(prev => prev.includes(email) ? prev.filter(e => e !== email) : [...prev, email]);
  };

  const handleExportPDF = () => {
    setExporting("pdf");
    try {
      generateMonthlyReportPDF({
        month, year, corridor, technician,
        equipment, movements, parts, technicians,
      });
      toast.success("A gerar PDF para impressão...");
    } catch (err) {
      toast.error("Erro ao gerar PDF: " + err.message);
    } finally {
      setExporting(null);
    }
  };

  const handleExportExcel = async () => {
    setExporting("xlsx");
    try {
      await exportMonthlyReportExcel({
        month, year, corridor, technician,
        filteredRepaired, partConsumption, byType, totalCost,
      });
      toast.success("Relatório Excel gerado com sucesso");
    } catch (err) {
      toast.error("Erro ao gerar Excel: " + err.message);
    } finally {
      setExporting(null);
    }
  };

  const handleExportWord = async () => {
    setExporting("word");
    try {
      await exportMonthlyReportWord({
        month, year, corridor, technician,
        filteredRepaired, partConsumption, byType, totalCost,
        monthLabel, currentUser,
      });
      toast.success("Relatório Word gerado com sucesso");
    } catch (err) {
      toast.error("Erro ao gerar Word: " + err.message);
    } finally {
      setExporting(null);
    }
  };

  const handleExportPPTX = async () => {
    setExporting("pptx");
    try {
      await exportMonthlyReportPptx({
        month, year, corridor, technician,
        filteredRepaired, partConsumption, byType, totalCost,
        monthLabel, currentUser,
      });
      toast.success("Apresentação PPTX gerada com sucesso");
    } catch (err) {
      toast.error("Erro ao gerar PPTX: " + err.message);
    } finally {
      setExporting(null);
    }
  };

  const handleSendEmail = async () => {
    if (selectedGestors.length === 0) { toast.error("Seleccione pelo menos um destinatário."); return; }
    setSending(true);
    const filterLabel = [
      corridor !== "all" ? `Corredor: ${corridor}` : "Todos os Corredores",
      technician !== "all" ? `Técnico: ${technicians.find(t => t.corporate_email === technician)?.name || technician}` : "Todos os Técnicos",
    ].join(" | ");

    const body = `Olá,

Segue em anexo (ou em detalhe abaixo) o Relatório Mensal de Reparações e Consumo de Peças do mês de ${monthLabel}.

📋 FILTROS: ${filterLabel}

📊 RESUMO DO PERÍODO:
• Selos Reparados: ${filteredRepaired.length}
  - Granel: ${byType.Granel}
  - Contentor: ${byType.Contentor}
  - Combustível: ${byType.Combustivel}

🔧 CONSUMO DE PEÇAS:
• Total de consumíveis usados: ${partConsumption.reduce((s, r) => s + r.qty, 0)} un.
${partConsumption.slice(0, 8).map(r => `  - ${r.name} (${r.code}): ${r.qty} un.${r.cost > 0 ? " — " + r.cost.toFixed(2) + " MZN" : ""}`).join("\n")}
${partConsumption.length > 8 ? `  ... e mais ${partConsumption.length - 8} itens\n` : ""}
• Custo Total Estimado: ${totalCost > 0 ? totalCost.toFixed(2) + " MZN" : "—"}

${emailNote ? `📝 NOTA ADICIONAL:\n${emailNote}\n` : ""}
—
Este relatório foi gerado automaticamente pelo SIGMA-MECTS, SA · Sistema Integrado de Gestão e Manutenção
Enviado por: ${currentUser?.full_name || currentUser?.email || "Sistema"}`;

    let success = 0;
    for (const email of selectedGestors) {
      try {
        await base44.integrations.Core.SendEmail({
          to: email,
          from_name: 'SIGMA-MECTS, SA',
          subject: `Relatório Mensal SIGMA-MECTS — ${monthLabel}${corridor !== "all" ? " | " + corridor : ""}`,
          body,
        });
        success++;
      } catch { /* continue */ }
    }
    setSending(false);
    if (success > 0) toast.success(`Relatório enviado para ${success} destinatário(s)!`);
    else toast.error("Erro ao enviar emails.");
  };

  const years = Array.from({ length: 4 }, (_, i) => now.getFullYear() - i);

  return (
    <div className="min-h-screen bg-transparent">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">

        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold text-white drop-shadow">Relatório Mensal</h1>
          <p className="text-slate-300 text-sm mt-1">Exportar reparações e consumo de peças por período, técnico e corredor</p>
        </div>

        {/* Filter panel */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6">
          <h2 className="font-semibold text-slate-800 mb-4 flex items-center gap-2 text-sm">
            <Calendar className="w-4 h-4 text-blue-500" />Parâmetros do Relatório
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs">Mês</Label>
              <Select value={String(month)} onValueChange={v => setMonth(Number(v))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {MONTHS.map((m, i) => <SelectItem key={i} value={String(i + 1)}>{m}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Ano</Label>
              <Select value={String(year)} onValueChange={v => setYear(Number(v))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {years.map(y => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Corredor</Label>
              <Select value={corridor} onValueChange={setCorridor}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos</SelectItem>
                  <SelectItem value="Norte">Norte</SelectItem>
                  <SelectItem value="Centro">Centro</SelectItem>
                  <SelectItem value="Sul">Sul</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Técnico</Label>
              <Select value={technician} onValueChange={setTechnician}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos</SelectItem>
                  {technicians.filter(t => t.corporate_email).map(t => (
                    <SelectItem key={t.id} value={t.corporate_email}>{t.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {/* Preview KPIs */}
        {isLoading ? (
          <div className="flex justify-center py-16"><Loader2 className="w-8 h-8 animate-spin text-blue-400" /></div>
        ) : (
          <>
            {/* Pré-visualização institucional SIGMA-MECTS */}
            <div className="rounded-2xl overflow-hidden shadow-sm border border-slate-200 bg-white">
              <SigmaNotificationTemplate
                data={buildInstitutionalNotification("monthly_report", {
                  filteredRepaired, partConsumption, byType, totalCost,
                  monthLabel, corridor, technician, technicians, currentUser,
                }, { t })}
                printable
              />
            </div>

            {/* Export panel */}
            <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6 space-y-5">
              <h2 className="font-semibold text-slate-800 flex items-center gap-2 text-sm">
                <Send className="w-4 h-4 text-blue-500" />Exportar e Enviar
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                {/* Export buttons */}
                <div className="space-y-3">
                  <h3 className="text-sm font-medium text-slate-700 flex items-center gap-1.5">
                    <FileDown className="w-4 h-4 text-slate-400" />Exportar Relatório
                  </h3>
                  <p className="text-xs text-slate-400">Escolha o formato de exportação:</p>
                  <div className="grid grid-cols-2 gap-2">
                    <Button onClick={handleExportPDF} disabled={exporting !== null} className="bg-red-600 hover:bg-red-700 text-sm">
                      {exporting === "pdf" ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <FileDown className="w-4 h-4 mr-1.5" />}
                      PDF
                    </Button>
                    <Button onClick={handleExportWord} disabled={exporting !== null} className="bg-blue-700 hover:bg-blue-800 text-sm text-white">
                      {exporting === "word" ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <FileType2 className="w-4 h-4 mr-1.5" />}
                      Word
                    </Button>
                    <Button onClick={handleExportPPTX} disabled={exporting !== null} className="bg-orange-600 hover:bg-orange-700 text-sm text-white">
                      {exporting === "pptx" ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Presentation className="w-4 h-4 mr-1.5" />}
                      PowerPoint
                    </Button>
                    <Button onClick={handleExportExcel} disabled={exporting !== null} className="bg-emerald-600 hover:bg-emerald-700 text-sm">
                      {exporting === "xlsx" ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <FileSpreadsheet className="w-4 h-4 mr-1.5" />}
                      Excel
                    </Button>
                  </div>
                </div>

                {/* Email */}
                <div className="space-y-3">
                  <h3 className="text-sm font-medium text-slate-700 flex items-center gap-1.5">
                    <Mail className="w-4 h-4 text-slate-400" />Enviar por Email
                  </h3>

                  {/* Recipients */}
                  <div>
                    <p className="text-xs text-slate-500 mb-2">Destinatários ({selectedGestors.length} seleccionado(s)):</p>
                    {gestors.length === 0 ? (
                      <p className="text-xs text-amber-600 bg-amber-50 rounded-lg p-2 border border-amber-100">
                        <AlertTriangle className="w-3.5 h-3.5 inline mr-1" />
                        Nenhum gestor/supervisor com email encontrado.
                      </p>
                    ) : (
                      <div className="space-y-1.5 max-h-32 overflow-y-auto">
                        {gestors.map(g => (
                          <label key={g.email} className="flex items-center gap-2.5 cursor-pointer bg-slate-50 rounded-lg px-3 py-2 hover:bg-slate-100 transition-colors">
                            <input
                              type="checkbox"
                              checked={selectedGestors.includes(g.email)}
                              onChange={() => toggleGestor(g.email)}
                              className="w-3.5 h-3.5 accent-blue-600"
                            />
                            <div className="min-w-0">
                              <p className="text-xs font-medium text-slate-700 truncate">{g.name}</p>
                              <p className="text-xs text-slate-400 truncate">{g.email}</p>
                            </div>
                          </label>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Note */}
                  <div className="space-y-1">
                    <Label className="text-xs">Nota adicional (opcional)</Label>
                    <Textarea
                      value={emailNote}
                      onChange={e => setEmailNote(e.target.value)}
                      rows={2}
                      placeholder="Mensagem adicional para incluir no email..."
                      className="text-sm"
                    />
                  </div>

                  <Button
                    onClick={handleSendEmail}
                    disabled={sending || selectedGestors.length === 0}
                    className="w-full bg-emerald-600 hover:bg-emerald-700"
                  >
                    {sending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Send className="w-4 h-4 mr-2" />}
                    {sending ? "A enviar..." : `Enviar para ${selectedGestors.length} Gestor(es)`}
                  </Button>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}