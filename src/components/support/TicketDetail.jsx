import { useState, useEffect, useRef } from "react";
import { base44 } from "@/api/base44Client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { format } from "date-fns";
import { Send, Paperclip, Star, Clock, User, Monitor, Download, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

const STATUS_BADGE = { aberto: "bg-blue-500/10 text-blue-400", em_atendimento: "bg-amber-500/10 text-amber-400", aguardando_utilizador: "bg-orange-500/10 text-orange-400", resolvido: "bg-emerald-500/10 text-emerald-400", fechado: "bg-slate-500/10 text-slate-400" };
const STATUS_LABEL = { aberto: "Aberto", em_atendimento: "Em Atendimento", aguardando_utilizador: "Aguardando", resolvido: "Resolvido", fechado: "Fechado" };
const PRIORITY_LABEL = { baixa: "Baixa", media: "Média", alta: "Alta", critica: "Crítica" };
const PRIORITY_COLOR = { baixa: "text-slate-400", media: "text-amber-400", alta: "text-orange-400", critica: "text-red-400" };
const CAT_LABEL = { erro_sistema: "Erro do Sistema", problema_tecnico: "Problema Técnico", solicitacao_funcionalidade: "Solicitação de Funcionalidade", solicitacao_acesso: "Solicitação de Acesso", problema_impressao: "Problema de Impressão", problema_login: "Problema de Login", problema_bd: "Problema de BD", problema_rede: "Problema de Rede", outro: "Outro" };

function timeOpen(ticket) {
  const end = ticket.closed_at ? new Date(ticket.closed_at) : new Date();
  const mins = Math.round((end - new Date(ticket.created_date)) / 60000);
  if (mins < 60) return `${mins}min`;
  const h = Math.floor(mins / 60), m = mins % 60;
  if (h < 24) return `${h}h ${m}min`;
  return `${Math.floor(h / 24)}d ${h % 24}h`;
}

export default function TicketDetail({ ticket, open, onClose, user }) {
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [reply, setReply] = useState("");
  const [sending, setSending] = useState(false);
  const [rating, setRating] = useState(0);
  const [ratingComment, setRatingComment] = useState("");
  const [submittingRating, setSubmittingRating] = useState(false);
  const scrollRef = useRef(null);

  const isAdmin = user?.role === "admin" || user?.role === "gestor";
  const isOwner = ticket?.user_id === user?.id;

  useEffect(() => {
    if (!ticket?.id) return;
    setLoading(true);
    setRating(ticket.rating || 0);
    setRatingComment(ticket.rating_comment || "");
    loadComments();
    const unsub = base44.entities.SupportTicketComment.subscribe((e) => {
      if (e.data?.ticket_id === ticket.id) {
        if (e.type === "create") setComments(prev => [...prev, e.data].sort((a, b) => new Date(a.created_date) - new Date(b.created_date)));
      }
    });
    return unsub;
  }, [ticket?.id]);

  const loadComments = async () => {
    try {
      const c = await base44.entities.SupportTicketComment.filter({ ticket_id: ticket.id }, "created_date", 100);
      setComments((c || []).sort((a, b) => new Date(a.created_date) - new Date(b.created_date)));
    } catch { setComments([]); }
    setLoading(false);
  };

  useEffect(() => { scrollRef.current?.scrollTo(0, scrollRef.current.scrollHeight); }, [comments]);

  const sendReply = async () => {
    if (!reply.trim()) return;
    setSending(true);
    try {
      await base44.entities.SupportTicketComment.create({
        ticket_id: ticket.id, ticket_number: ticket.ticket_number, ticket_owner_id: ticket.user_id,
        author_id: user.id, author_name: user.full_name, author_role: user.role,
        author_type: isAdmin ? "support" : "user", content: reply.trim(),
      });

      // First response tracking
      if (isAdmin && !ticket.first_response_at) {
        const now = new Date().toISOString();
        const respTime = Math.round((new Date(now) - new Date(ticket.created_date)) / 60000);
        await base44.entities.SupportTicket.update(ticket.id, { first_response_at: now, response_time_minutes: respTime, status: "em_atendimento", assigned_to: user.full_name });
      }

      // Notify user
      if (isAdmin && ticket.user_email) {
        try { await base44.integrations.Core.SendEmail({ to: ticket.user_email, from_name: 'SIGMA-MECTS, SA', subject: `Resposta ao Ticket ${ticket.ticket_number}`, body: `O suporte respondeu ao seu ticket.\n\nResposta: ${reply.trim()}` }); } catch {}
      }
      // Notify admins
      if (!isAdmin && ticket.user_id === user.id) {
        try {
          const users = await base44.entities.User.list("-created_date", 100);
          for (const u of users.filter(u => u.role === "admin" || u.role === "gestor")) {
            if (u.email) await base44.integrations.Core.SendEmail({ to: u.email, from_name: 'SIGMA-MECTS, SA', subject: `Nova resposta no Ticket ${ticket.ticket_number}`, body: `O utilizador respondeu ao ticket.\n\nResposta: ${reply.trim()}` });
          }
        } catch {}
      }

      setReply("");
      toast.success("Mensagem enviada");
    } catch { toast.error("Erro ao enviar"); }
    setSending(false);
  };

  const changeStatus = async (status) => {
    try {
      const updates = { status };
      if (status === "fechado") {
        updates.closed_at = new Date().toISOString();
        updates.resolution_time_minutes = Math.round((new Date(updates.closed_at) - new Date(ticket.created_date)) / 60000);
      }
      await base44.entities.SupportTicket.update(ticket.id, updates);
      if (status === "fechado" && ticket.user_email) {
        try { await base44.integrations.Core.SendEmail({ to: ticket.user_email, from_name: 'SIGMA-MECTS, SA', subject: `Ticket ${ticket.ticket_number} Fechado`, body: `O seu ticket foi fechado. Por favor, avalie o atendimento recebido.` }); } catch {}
      }
      toast.success(`Estado alterado para "${STATUS_LABEL[status]}"`);
      onClose();
    } catch { toast.error("Erro ao alterar estado"); }
  };

  const submitRating = async () => {
    setSubmittingRating(true);
    try { await base44.entities.SupportTicket.update(ticket.id, { rating, rating_comment: ratingComment }); toast.success("Avaliação enviada!"); onClose(); } catch { toast.error("Erro ao avaliar"); }
    setSubmittingRating(false);
  };

  if (!ticket) return null;
  let attachments = [];
  try { attachments = JSON.parse(ticket.attachments || "[]"); } catch {}

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto bg-slate-900 border-slate-700">
        <DialogHeader>
          <DialogTitle className="text-white flex items-center justify-between gap-2 flex-wrap">
            <span>{ticket.ticket_number}</span>
            <div className="flex gap-1.5">
              <span className={cn("text-xs px-2 py-0.5 rounded-full", STATUS_BADGE[ticket.status])}>{STATUS_LABEL[ticket.status]}</span>
              <span className={cn("text-xs px-2 py-0.5 rounded-full bg-slate-700", PRIORITY_COLOR[ticket.priority])}>{PRIORITY_LABEL[ticket.priority]}</span>
            </div>
          </DialogTitle>
        </DialogHeader>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
          {/* Info */}
          <div className="lg:col-span-1 space-y-2 text-xs">
            <div className="rounded-xl border border-slate-700/50 bg-slate-800/40 p-3 space-y-1.5">
              <div className="flex items-center gap-1.5 text-slate-400"><User className="w-3 h-3" /> <span className="text-white font-medium">{ticket.user_name}</span></div>
              <div className="text-slate-500">{ticket.user_email}</div>
              <div className="text-slate-500">Perfil: {ticket.user_role} · Dept: {ticket.department}</div>
              <div className="flex items-center gap-1.5 text-slate-400 pt-1"><Clock className="w-3 h-3" /> Tempo aberto: <span className="text-white">{timeOpen(ticket)}</span></div>
              {ticket.assigned_to && <div className="text-slate-500">Responsável: {ticket.assigned_to}</div>}
            </div>
            <div className="rounded-xl border border-slate-700/50 bg-slate-800/40 p-3 space-y-1">
              <div className="text-slate-400 font-medium">Categoria</div><div className="text-white">{CAT_LABEL[ticket.category]}</div>
              <div className="text-slate-400 font-medium pt-1">Criado em</div><div className="text-white">{ticket.created_date ? format(new Date(ticket.created_date), "dd/MM/yyyy HH:mm") : "—"}</div>
              <div className="text-slate-400 font-medium pt-1">Módulo / Página</div><div className="text-white">{ticket.module} / {ticket.page}</div>
            </div>
            {ticket.auto_info_attached && (
              <div className="rounded-xl border border-slate-700/50 bg-slate-800/40 p-3 space-y-1">
                <div className="flex items-center gap-1.5 text-slate-400 font-medium"><Monitor className="w-3 h-3" /> Info do Sistema</div>
                <div className="text-slate-500">{ticket.browser} · {ticket.os}</div>
                <div className="text-slate-500">Ecrã: {ticket.screen_resolution}</div>
                {ticket.ip_address && <div className="text-slate-500">IP: {ticket.ip_address}</div>}
                <div className="text-slate-500">{ticket.system_version}</div>
              </div>
            )}
            {attachments.length > 0 && (
              <div className="rounded-xl border border-slate-700/50 bg-slate-800/40 p-3 space-y-1">
                <div className="flex items-center gap-1.5 text-slate-400 font-medium"><Paperclip className="w-3 h-3" /> Anexos ({attachments.length})</div>
                {attachments.map((a, i) => (
                  <a key={i} href={a.url} target="_blank" download={a.name} className="flex items-center gap-1.5 text-blue-400 hover:text-blue-300 text-xs">
                    <Download className="w-3 h-3" /> {a.name}
                  </a>
                ))}
              </div>
            )}
            {ticket.description && (
              <div className="rounded-xl border border-slate-700/50 bg-slate-800/40 p-3">
                <div className="text-slate-400 font-medium mb-1">Descrição</div>
                <div className="text-slate-300 text-xs whitespace-pre-wrap">{ticket.description}</div>
              </div>
            )}
          </div>

          {/* Conversation */}
          <div className="lg:col-span-2 flex flex-col rounded-xl border border-slate-700/50 bg-slate-800/40">
            {/* Admin status buttons */}
            {isAdmin && ticket.status !== "fechado" && (
              <div className="flex gap-1 p-2 border-b border-slate-700/50 flex-wrap">
                {ticket.status === "aberto" && <Button size="sm" onClick={() => changeStatus("em_atendimento")} className="h-7 text-xs bg-amber-600 hover:bg-amber-700">Assumir</Button>}
                <Button size="sm" variant="outline" onClick={() => changeStatus("aguardando_utilizador")} className="h-7 text-xs border-slate-600 text-orange-400 hover:bg-orange-600/10">Aguardar Utilizador</Button>
                <Button size="sm" variant="outline" onClick={() => changeStatus("resolvido")} className="h-7 text-xs border-slate-600 text-emerald-400 hover:bg-emerald-600/10">Resolver</Button>
                <Button size="sm" variant="outline" onClick={() => changeStatus("fechado")} className="h-7 text-xs border-slate-600 text-slate-400 hover:bg-slate-600/10">Fechar</Button>
              </div>
            )}

            <div ref={scrollRef} className="flex-1 overflow-y-auto p-3 space-y-2 min-h-[250px] max-h-[350px]">
              {loading ? <div className="flex justify-center py-8"><Loader2 className="w-5 h-5 animate-spin text-blue-400" /></div> : (
                comments.length === 0 ? <p className="text-xs text-slate-500 text-center py-8">Sem mensagens. Inicie a conversa.</p> : (
                  comments.map(c => (
                    <div key={c.id} className={cn("flex flex-col", c.author_type === "support" ? "items-start" : "items-end")}>
                      <div className={cn("max-w-[80%] rounded-xl p-2.5", c.author_type === "support" ? "bg-blue-600/20 border border-blue-600/30" : "bg-slate-700")}>
                        <div className="flex items-center gap-1.5 mb-0.5">
                          <span className="text-xs font-medium text-white">{c.author_name}</span>
                          {c.author_type === "support" && <span className="text-xs px-1 py-0 rounded bg-blue-600/30 text-blue-300">Suporte</span>}
                        </div>
                        <p className="text-xs text-slate-200 whitespace-pre-wrap">{c.content}</p>
                        <span className="text-xs text-slate-500 mt-0.5 block">{c.created_date ? format(new Date(c.created_date), "dd/MM HH:mm") : ""}</span>
                      </div>
                    </div>
                  ))
                )
              )}
            </div>

            {/* Rating */}
            {ticket.status === "fechado" && isOwner && !ticket.rating && (
              <div className="p-3 border-t border-slate-700/50">
                <p className="text-sm text-white text-center mb-2">Avalie o atendimento:</p>
                <div className="flex justify-center gap-1 mb-2">
                  {[1, 2, 3, 4, 5].map(n => (
                    <button key={n} onClick={() => setRating(n)}><Star className={cn("w-7 h-7 transition-colors", n <= rating ? "text-amber-400 fill-amber-400" : "text-slate-600")} /></button>
                  ))}
                </div>
                <Textarea value={ratingComment} onChange={e => setRatingComment(e.target.value)} placeholder="Comentário (opcional)" className="bg-slate-800 border-slate-700 text-white text-sm min-h-[50px]" rows={2} />
                <Button onClick={submitRating} disabled={submittingRating || rating === 0} className="w-full mt-2 bg-amber-600 hover:bg-amber-700">{submittingRating ? <Loader2 className="w-4 h-4 animate-spin" /> : "Enviar Avaliação"}</Button>
              </div>
            )}
            {ticket.rating > 0 && (
              <div className="p-2 border-t border-slate-700/50 flex items-center gap-1 justify-center">
                <span className="text-xs text-slate-400">Avaliação:</span>
                {[1, 2, 3, 4, 5].map(n => <Star key={n} className={cn("w-4 h-4", n <= ticket.rating ? "text-amber-400 fill-amber-400" : "text-slate-600")} />)}
                {ticket.rating_comment && <span className="text-xs text-slate-500 ml-2">"{ticket.rating_comment}"</span>}
              </div>
            )}

            {/* Reply input */}
            {ticket.status !== "fechado" && (
              <div className="p-2 border-t border-slate-700/50 flex gap-2">
                <Textarea value={reply} onChange={e => setReply(e.target.value)} placeholder="Escreva uma mensagem..." className="bg-slate-800 border-slate-700 text-white text-sm min-h-[40px] resize-none" rows={1} onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendReply(); } }} />
                <Button onClick={sendReply} disabled={sending || !reply.trim()} size="icon" className="bg-blue-600 hover:bg-blue-700 h-9 w-9 flex-shrink-0"><Send className="w-4 h-4" /></Button>
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}