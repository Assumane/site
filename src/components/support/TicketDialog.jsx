import { useState, useEffect, useRef } from "react";
import { base44 } from "@/api/base44Client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { format } from "date-fns";
import { Headset, Plus, Send, Paperclip, X, Loader2, Ticket, ChevronRight, CheckCircle2, Info } from "lucide-react";
import { cn } from "@/lib/utils";

const CATEGORIES = [
  { value: "erro_sistema", label: "Erro do Sistema" },
  { value: "problema_tecnico", label: "Problema Técnico" },
  { value: "solicitacao_funcionalidade", label: "Solicitação de Funcionalidade" },
  { value: "solicitacao_acesso", label: "Solicitação de Acesso" },
  { value: "problema_impressao", label: "Problema de Impressão" },
  { value: "problema_login", label: "Problema de Login" },
  { value: "problema_bd", label: "Problema de Base de Dados" },
  { value: "problema_rede", label: "Problema de Rede" },
  { value: "outro", label: "Outro" },
];

const PRIORITIES = [
  { value: "baixa", label: "Baixa" },
  { value: "media", label: "Média" },
  { value: "alta", label: "Alta" },
  { value: "critica", label: "Crítica" },
];

const STATUS_BADGE = {
  aberto: "bg-blue-500/10 text-blue-400",
  em_atendimento: "bg-amber-500/10 text-amber-400",
  aguardando_utilizador: "bg-orange-500/10 text-orange-400",
  resolvido: "bg-emerald-500/10 text-emerald-400",
  fechado: "bg-slate-500/10 text-slate-400",
};
const STATUS_LABEL = { aberto: "Aberto", em_atendimento: "Em Atendimento", aguardando_utilizador: "Aguardando", resolvido: "Resolvido", fechado: "Fechado" };

function detectBrowser() {
  const ua = navigator.userAgent;
  if (ua.includes("Edg")) return "Microsoft Edge";
  if (ua.includes("Chrome")) return "Google Chrome";
  if (ua.includes("Firefox")) return "Mozilla Firefox";
  if (ua.includes("Safari")) return "Apple Safari";
  return "Desconhecido";
}
function detectOS() {
  const ua = navigator.userAgent;
  if (ua.includes("Windows")) return "Windows";
  if (ua.includes("Mac OS")) return "macOS";
  if (ua.includes("Linux")) return "Linux";
  if (ua.includes("Android")) return "Android";
  if (ua.includes("iPhone") || ua.includes("iPad")) return "iOS";
  return "Desconhecido";
}
function formatSize(b) {
  if (b < 1024) return b + " B";
  if (b < 1048576) return (b / 1024).toFixed(1) + " KB";
  return (b / 1048576).toFixed(1) + " MB";
}

export default function TicketDialog({ open, onClose, onSelectTicket, user, currentPageName }) {
  const [tab, setTab] = useState("novo");
  const [myTickets, setMyTickets] = useState([]);
  const [loadingTickets, setLoadingTickets] = useState(false);
  const [category, setCategory] = useState("erro_sistema");
  const [priority, setPriority] = useState("media");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [attachments, setAttachments] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [autoCapture, setAutoCapture] = useState(true);
  const [sending, setSending] = useState(false);
  const [success, setSuccess] = useState(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (open && user) loadMyTickets();
  }, [open, user]);

  const loadMyTickets = async () => {
    setLoadingTickets(true);
    try {
      const tickets = await base44.entities.SupportTicket.filter({ user_id: user.id }, "-created_date", 50);
      setMyTickets(tickets || []);
    } catch { setMyTickets([]); }
    setLoadingTickets(false);
  };

  const handleFileSelect = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploading(true);
    for (const file of files) {
      try {
        const { file_url } = await base44.integrations.Core.UploadFile({ file });
        setAttachments(prev => [...prev, { name: file.name, url: file_url, type: file.type, size: file.size }]);
      } catch { toast.error(`Erro ao carregar ${file.name}`); }
    }
    setUploading(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const generateTicketNumber = async () => {
    const year = new Date().getFullYear();
    try {
      const existing = await base44.entities.SupportTicket.list("-created_date", 1);
      let next = 1;
      if (existing.length > 0 && existing[0].ticket_number) {
        const m = existing[0].ticket_number.match(/(\d+)$/);
        if (m) next = parseInt(m[1]) + 1;
      }
      return `SUP-${year}-${String(next).padStart(6, "0")}`;
    } catch { return `SUP-${year}-${String(Date.now()).slice(-6)}`; }
  };

  const handleSubmit = async () => {
    if (!subject.trim()) { toast.error("Preencha o assunto"); return; }
    setSending(true);
    try {
      const ticketNumber = await generateTicketNumber();
      let autoInfo = {};
      if (autoCapture) {
        autoInfo = {
          page: currentPageName || window.location.pathname.split("/").pop() || "Dashboard",
          url: window.location.href,
          browser: detectBrowser(),
          os: detectOS(),
          screen_resolution: `${window.screen.width}x${window.screen.height}`,
          system_version: "SIGMA-MECTS, SA v1.0",
          auto_info_attached: true,
        };
        try {
          const res = await fetch("https://api.ipify.org?format=json");
          const data = await res.json();
          autoInfo.ip_address = data.ip || "";
        } catch { autoInfo.ip_address = ""; }
      }

      const ticket = await base44.entities.SupportTicket.create({
        ticket_number: ticketNumber,
        category, priority, subject: subject.trim(), description: description.trim(),
        status: "aberto", user_id: user.id, user_name: user.full_name, user_email: user.email,
        user_role: user.role, department: user.data?.corridor || "—",
        module: currentPageName || "Dashboard",
        attachments: JSON.stringify(attachments),
        ...autoInfo,
      });

      // Notify admins
      try {
        const users = await base44.entities.User.list("-created_date", 100);
        const adminEmails = users.filter(u => u.role === "admin").map(u => u.email).filter(Boolean);
        for (const email of adminEmails) {
          await base44.integrations.Core.SendEmail({
            to: email, from_name: 'SIGMA-MECTS, SA', subject: `Novo Ticket ${ticketNumber} - ${subject.trim()}`,
            body: `Um novo ticket foi criado.\n\nCategoria: ${CATEGORIES.find(c => c.value === category)?.label}\nPrioridade: ${PRIORITIES.find(p => p.value === priority)?.label}\nAssunto: ${subject.trim()}\nDescrição: ${description.trim()}\nUtilizador: ${user.full_name} (${user.email})`,
          });
        }
      } catch {}

      setSuccess(ticketNumber);
      setSubject(""); setDescription(""); setAttachments([]);
      setTimeout(() => { setSuccess(null); setTab("meus"); loadMyTickets(); }, 3000);
      toast.success(`Ticket ${ticketNumber} criado!`);
    } catch (e) { toast.error("Erro ao criar ticket: " + (e.message || "")); }
    setSending(false);
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto bg-slate-900 border-slate-700">
        <DialogHeader>
          <DialogTitle className="text-white flex items-center gap-2"><Headset className="w-5 h-5 text-blue-400" /> Suporte Técnico</DialogTitle>
        </DialogHeader>

        <div className="flex gap-1 p-1 bg-slate-800/50 rounded-lg">
          <button onClick={() => setTab("novo")} className={cn("flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors", tab === "novo" ? "bg-blue-600 text-white" : "text-slate-400 hover:text-white")}><Plus className="w-4 h-4" />Novo Ticket</button>
          <button onClick={() => setTab("meus")} className={cn("flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors", tab === "meus" ? "bg-blue-600 text-white" : "text-slate-400 hover:text-white")}><Ticket className="w-4 h-4" />Meus Tickets {myTickets.length > 0 && `(${myTickets.length})`}</button>
        </div>

        {success && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-center">
            <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto mb-2" />
            <p className="text-lg font-bold text-white">{success}</p>
            <p className="text-sm text-slate-400">Ticket criado com sucesso! Os administradores foram notificados.</p>
          </div>
        )}

        {tab === "novo" && !success && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs text-slate-400">Categoria *</Label>
                <Select value={category} onValueChange={setCategory}>
                  <SelectTrigger className="bg-slate-800 border-slate-700 text-white h-9 text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>{CATEGORIES.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-slate-400">Prioridade *</Label>
                <Select value={priority} onValueChange={setPriority}>
                  <SelectTrigger className="bg-slate-800 border-slate-700 text-white h-9 text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>{PRIORITIES.map(p => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-slate-400">Assunto *</Label>
              <Input value={subject} onChange={e => setSubject(e.target.value)} placeholder="Resuma o problema" className="bg-slate-800 border-slate-700 text-white h-9 text-sm" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-slate-400">Descrição</Label>
              <Textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="Descreva o problema em detalhe..." className="bg-slate-800 border-slate-700 text-white text-sm min-h-[100px]" rows={4} />
            </div>

            {/* Attachments */}
            <div className="space-y-1">
              <Label className="text-xs text-slate-400">Anexos</Label>
              <input ref={fileInputRef} type="file" multiple onChange={handleFileSelect} className="hidden" accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg,.gif,.mp4,.mov,.mp3,.wav,.zip" />
              <Button type="button" variant="outline" onClick={() => fileInputRef.current?.click()} disabled={uploading} className="border-slate-700 text-slate-300 hover:bg-slate-800 h-8 text-xs w-full">
                {uploading ? <><Loader2 className="w-3 h-3 mr-1 animate-spin" />A carregar...</> : <><Paperclip className="w-3 h-3 mr-1" />Adicionar Ficheiro</>}
              </Button>
              {attachments.length > 0 && (
                <div className="space-y-1 mt-1">
                  {attachments.map((a, i) => (
                    <div key={i} className="flex items-center gap-2 text-xs bg-slate-800/50 rounded-lg px-2 py-1.5">
                      <Paperclip className="w-3 h-3 text-slate-400 flex-shrink-0" />
                      <span className="text-slate-300 truncate flex-1">{a.name}</span>
                      <span className="text-slate-500">{formatSize(a.size)}</span>
                      <button onClick={() => setAttachments(prev => prev.filter((_, idx) => idx !== i))} className="text-slate-400 hover:text-red-400"><X className="w-3 h-3" /></button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Auto-capture */}
            <label className="flex items-start gap-2 cursor-pointer rounded-lg border border-slate-700 bg-slate-800/30 p-2.5">
              <input type="checkbox" checked={autoCapture} onChange={e => setAutoCapture(e.target.checked)} className="mt-0.5" />
              <div className="flex-1">
                <span className="text-sm text-white font-medium">Anexar automaticamente informações do sistema</span>
                {autoCapture && (
                  <div className="mt-1 text-xs text-slate-400 flex flex-wrap gap-x-3 gap-y-0.5">
                    <span>📋 {currentPageName || "Página"}</span><span>🌐 {detectBrowser()}</span><span>💻 {detectOS()}</span>
                    <span>🖥️ {window.screen.width}x{window.screen.height}</span><span>🕒 {format(new Date(), "dd/MM HH:mm")}</span><span>📦 v1.0</span>
                  </div>
                )}
              </div>
            </label>

            <Button onClick={handleSubmit} disabled={sending || !subject.trim()} className="w-full bg-blue-600 hover:bg-blue-700">
              {sending ? <><Loader2 className="w-4 h-4 mr-1 animate-spin" />A enviar...</> : <><Send className="w-4 h-4 mr-1.5" />Enviar Ticket</>}
            </Button>
          </div>
        )}

        {tab === "meus" && (
          <div className="space-y-2">
            {loadingTickets ? <div className="flex justify-center py-8"><Loader2 className="w-6 h-6 animate-spin text-blue-400" /></div> : (
              myTickets.length === 0 ? (
                <div className="text-center py-8"><Ticket className="w-10 h-10 text-slate-600 mx-auto mb-2" /><p className="text-sm text-slate-400">Nenhum ticket criado ainda.</p></div>
              ) : (
                myTickets.map(t => (
                  <button key={t.id} onClick={() => onSelectTicket(t)} className="w-full flex items-center gap-3 p-3 rounded-xl border border-slate-700/50 bg-slate-800/40 hover:bg-slate-800/70 transition-colors text-left">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className="text-sm font-medium text-white">{t.ticket_number}</span>
                        <span className={cn("text-xs px-1.5 py-0.5 rounded-full", STATUS_BADGE[t.status] || "")}>{STATUS_LABEL[t.status] || t.status}</span>
                      </div>
                      <p className="text-xs text-slate-400 truncate">{t.subject}</p>
                      <p className="text-xs text-slate-500">{t.created_date ? format(new Date(t.created_date), "dd/MM/yyyy HH:mm") : ""}</p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-500 flex-shrink-0" />
                  </button>
                ))
              )
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}