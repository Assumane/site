import { useState, useEffect, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { useUserPermissions } from "@/lib/permissions";
import { toast } from "sonner";
import { format } from "date-fns";
import { LifeBuoy, ShieldAlert, Loader2, Search, Inbox, Clock, AlertTriangle, CheckCircle2, TrendingUp, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import TicketDetail from "@/components/support/TicketDetail";

const STATUS_BADGE = { aberto: "bg-blue-500/10 text-blue-400", em_atendimento: "bg-amber-500/10 text-amber-400", aguardando_utilizador: "bg-orange-500/10 text-orange-400", resolvido: "bg-emerald-500/10 text-emerald-400", fechado: "bg-slate-500/10 text-slate-400" };
const STATUS_LABEL = { aberto: "Aberto", em_atendimento: "Em Atendimento", aguardando_utilizador: "Aguardando", resolvido: "Resolvido", fechado: "Fechado" };
const PRIORITY_LABEL = { baixa: "Baixa", media: "Média", alta: "Alta", critica: "Crítica" };
const PRIORITY_COLOR = { baixa: "text-slate-400", media: "text-amber-400", alta: "text-orange-400", critica: "text-red-400" };
const CAT_LABEL = { erro_sistema: "Erro Sistema", problema_tecnico: "Probl. Técnico", solicitacao_funcionalidade: "Funcionalidade", solicitacao_acesso: "Acesso", problema_impressao: "Impressão", problema_login: "Login", problema_bd: "BD", problema_rede: "Rede", outro: "Outro" };
const STATUS_TABS = ["todos", "aberto", "em_atendimento", "aguardando_utilizador", "resolvido", "fechado"];

export default function SupportCenter() {
  const { user, authLoading } = useUserPermissions();
  const [tab, setTab] = useState("dashboard");
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("todos");
  const [search, setSearch] = useState("");
  const [selectedTicket, setSelectedTicket] = useState(null);

  useEffect(() => {
    if (user?.role === "admin" || user?.role === "gestor") loadTickets();
  }, [user?.id, user?.role]);

  const loadTickets = async () => {
    setLoading(true);
    try {
      const t = await base44.entities.SupportTicket.list("-created_date", 200);
      setTickets(t || []);
    } catch { setTickets([]); }
    setLoading(false);
  };

  useEffect(() => {
    if (!user) return;
    const unsub = base44.entities.SupportTicket.subscribe((e) => {
      if (e.type === "create") setTickets(prev => [e.data, ...prev]);
      if (e.type === "update") setTickets(prev => prev.map(t => t.id === e.data.id ? { ...t, ...e.data } : t));
    });
    return unsub;
  }, [user?.id]);

  const kpis = useMemo(() => {
    const today = new Date().toISOString().substring(0, 10);
    const thisMonth = new Date().toISOString().substring(0, 7);
    const withResp = tickets.filter(t => t.response_time_minutes > 0);
    const withResol = tickets.filter(t => t.resolution_time_minutes > 0);
    return {
      today: tickets.filter(t => t.created_date?.startsWith(today)).length,
      thisMonth: tickets.filter(t => t.created_date?.startsWith(thisMonth)).length,
      avgResp: withResp.length ? Math.round(withResp.reduce((a, t) => a + t.response_time_minutes, 0) / withResp.length) : 0,
      avgResol: withResol.length ? Math.round(withResol.reduce((a, t) => a + t.resolution_time_minutes, 0) / withResol.length) : 0,
      critical: tickets.filter(t => t.priority === "critica" && t.status !== "fechado").length,
      pending: tickets.filter(t => t.status === "aberto" || t.status === "em_atendimento").length,
    };
  }, [tickets]);

  const filtered = useMemo(() => {
    let r = tickets;
    if (statusFilter !== "todos") r = r.filter(t => t.status === statusFilter);
    if (search.trim()) {
      const q = search.toLowerCase();
      r = r.filter(t => (t.ticket_number || "").toLowerCase().includes(q) || (t.user_name || "").toLowerCase().includes(q) || (t.subject || "").toLowerCase().includes(q) || (t.description || "").toLowerCase().includes(q) || (t.category || "").toLowerCase().includes(q) || (t.department || "").toLowerCase().includes(q) || (t.priority || "").toLowerCase().includes(q));
    }
    return r;
  }, [tickets, statusFilter, search]);

  if (authLoading) return <div className="flex items-center justify-center min-h-[400px]"><Loader2 className="w-8 h-8 animate-spin text-blue-400" /></div>;
  if (!user || (user.role !== "admin" && user.role !== "gestor")) {
    return <div className="flex items-center justify-center min-h-[400px]"><div className="text-center max-w-sm"><ShieldAlert className="w-12 h-12 text-red-400 mx-auto mb-3" /><p className="text-lg font-medium text-white">Acesso Negado</p><p className="text-sm text-slate-400 mt-1">Apenas Administradores e Gestores podem aceder.</p></div></div>;
  }

  const KpiCard = ({ icon: Icon, label, value, color }) => (
    <div className="rounded-xl border border-slate-700/50 bg-slate-800/40 p-3">
      <div className="flex items-center gap-2 mb-1"><div className={cn("w-7 h-7 rounded-lg flex items-center justify-center", color)}><Icon className="w-3.5 h-3.5 text-white" /></div><span className="text-xs text-slate-400">{label}</span></div>
      <p className="text-xl font-bold text-white">{value}</p>
    </div>
  );

  return (
    <div className="p-4 lg:p-6 space-y-4">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center"><LifeBuoy className="w-5 h-5 text-white" /></div>
        <div><h1 className="text-xl font-bold text-white">Central de Suporte</h1><p className="text-sm text-slate-400">Gestão de tickets de suporte técnico</p></div>
      </div>

      <div className="flex gap-1 p-1 bg-slate-800/50 rounded-xl">
        <button onClick={() => setTab("dashboard")} className={cn("flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors", tab === "dashboard" ? "bg-blue-600 text-white" : "text-slate-400 hover:text-white")}><TrendingUp className="w-4 h-4" />Dashboard</button>
        <button onClick={() => setTab("tickets")} className={cn("flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors", tab === "tickets" ? "bg-blue-600 text-white" : "text-slate-400 hover:text-white")}><Inbox className="w-4 h-4" />Tickets {tickets.length > 0 && `(${tickets.length})`}</button>
      </div>

      {tab === "dashboard" && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2">
            <KpiCard icon={Inbox} label="Tickets Hoje" value={kpis.today} color="bg-blue-600" />
            <KpiCard icon={TrendingUp} label="Este Mês" value={kpis.thisMonth} color="bg-indigo-600" />
            <KpiCard icon={Clock} label="Resp. Média" value={`${kpis.avgResp}min`} color="bg-amber-600" />
            <KpiCard icon={CheckCircle2} label="Resol. Média" value={`${kpis.avgResol}min`} color="bg-emerald-600" />
            <KpiCard icon={AlertTriangle} label="Críticos" value={kpis.critical} color="bg-red-600" />
            <KpiCard icon={Clock} label="Pendentes" value={kpis.pending} color="bg-orange-600" />
          </div>

          <div className="rounded-xl border border-slate-700/50 bg-slate-800/40 overflow-hidden">
            <div className="p-3 border-b border-slate-700/50"><h2 className="text-sm font-semibold text-white">Tickets Recentes</h2></div>
            <div className="divide-y divide-slate-700/30">
              {tickets.slice(0, 10).map(t => (
                <button key={t.id} onClick={() => setSelectedTicket(t)} className="w-full flex items-center gap-3 p-2.5 hover:bg-slate-700/30 transition-colors text-left">
                  <span className="text-sm font-medium text-white w-28">{t.ticket_number}</span>
                  <span className={cn("text-xs px-1.5 py-0.5 rounded-full flex-shrink-0", STATUS_BADGE[t.status])}>{STATUS_LABEL[t.status]}</span>
                  <span className={cn("text-xs px-1.5 py-0.5 rounded-full bg-slate-700 flex-shrink-0", PRIORITY_COLOR[t.priority])}>{PRIORITY_LABEL[t.priority]}</span>
                  <span className="text-xs text-slate-300 truncate flex-1">{t.subject}</span>
                  <span className="text-xs text-slate-500 flex-shrink-0">{t.user_name}</span>
                  {t.rating > 0 && <span className="flex items-center gap-0.5 flex-shrink-0"><Star className="w-3 h-3 text-amber-400 fill-amber-400" /><span className="text-xs text-slate-500">{t.rating}</span></span>}
                </button>
              ))}
              {tickets.length === 0 && <p className="text-sm text-slate-500 text-center py-6">Nenhum ticket.</p>}
            </div>
          </div>
        </div>
      )}

      {tab === "tickets" && (
        <>
          {/* Filters */}
          <div className="flex flex-wrap gap-2 items-center">
            <div className="flex gap-1 p-1 bg-slate-800/50 rounded-lg flex-wrap">
              {STATUS_TABS.map(s => (
                <button key={s} onClick={() => setStatusFilter(s)} className={cn("px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors capitalize", statusFilter === s ? "bg-blue-600 text-white" : "text-slate-400 hover:text-white hover:bg-slate-700")}>{s === "todos" ? "Todos" : STATUS_LABEL[s]}</button>
              ))}
            </div>
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Pesquisar por número, utilizador, assunto..." className="bg-slate-800 border-slate-700 text-white h-9 text-sm pl-8" />
            </div>
          </div>

          {/* Table */}
          <div className="rounded-xl border border-slate-700/50 bg-slate-800/40 overflow-hidden">
            {loading ? <div className="flex justify-center py-12"><Loader2 className="w-8 h-8 animate-spin text-blue-400" /></div> : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead><tr className="border-b border-slate-700 text-left">
                    <th className="px-3 py-2 text-xs font-medium text-slate-400">Número</th>
                    <th className="px-3 py-2 text-xs font-medium text-slate-400">Estado</th>
                    <th className="px-3 py-2 text-xs font-medium text-slate-400">Prioridade</th>
                    <th className="px-3 py-2 text-xs font-medium text-slate-400">Categoria</th>
                    <th className="px-3 py-2 text-xs font-medium text-slate-400">Utilizador</th>
                    <th className="px-3 py-2 text-xs font-medium text-slate-400">Depto</th>
                    <th className="px-3 py-2 text-xs font-medium text-slate-400">Assunto</th>
                    <th className="px-3 py-2 text-xs font-medium text-slate-400">Data</th>
                  </tr></thead>
                  <tbody>
                    {filtered.map(t => (
                      <tr key={t.id} onClick={() => setSelectedTicket(t)} className="border-b border-slate-700/30 hover:bg-slate-700/30 cursor-pointer transition-colors">
                        <td className="px-3 py-2.5 text-white font-medium text-xs">{t.ticket_number}</td>
                        <td className="px-3 py-2.5"><span className={cn("text-xs px-1.5 py-0.5 rounded-full", STATUS_BADGE[t.status])}>{STATUS_LABEL[t.status]}</span></td>
                        <td className="px-3 py-2.5"><span className={cn("text-xs", PRIORITY_COLOR[t.priority])}>{PRIORITY_LABEL[t.priority]}</span></td>
                        <td className="px-3 py-2.5 text-slate-400 text-xs">{CAT_LABEL[t.category]}</td>
                        <td className="px-3 py-2.5 text-slate-300 text-xs">{t.user_name}</td>
                        <td className="px-3 py-2.5 text-slate-400 text-xs">{t.department}</td>
                        <td className="px-3 py-2.5 text-slate-300 text-xs truncate max-w-[200px]">{t.subject}</td>
                        <td className="px-3 py-2.5 text-slate-500 text-xs">{t.created_date ? format(new Date(t.created_date), "dd/MM HH:mm") : "—"}</td>
                      </tr>
                    ))}
                    {filtered.length === 0 && <tr><td colSpan={8} className="px-3 py-8 text-center text-slate-500">Nenhum ticket encontrado.</td></tr>}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      <TicketDetail ticket={selectedTicket} open={!!selectedTicket} onClose={() => setSelectedTicket(null)} user={user} />
    </div>
  );
}