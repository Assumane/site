import { useState } from "react";
import { Mail, Phone, MapPin, Send, Loader2, MessageSquare } from "lucide-react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

export default function Contact() {
  const [form, setForm] = useState({ name: "", email: "", subject: "", message: "" });
  const [sending, setSending] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name || !form.email || !form.message) {
      toast.error("Preencha todos os campos obrigatórios.");
      return;
    }
    setSending(true);
    try {
      const mailto = `mailto:suporte@mects.co.mz?subject=${encodeURIComponent(`[SIGAM] ${form.subject || "Contacto"}`)}&body=${encodeURIComponent(`Nome: ${form.name}\nEmail: ${form.email}\n\n${form.message}`)}`;
      window.location.href = mailto;
      toast.success("A abrir o seu cliente de email...");
      setForm({ name: "", email: "", subject: "", message: "" });
    } catch {
      toast.error("Não foi possível enviar. Tente novamente.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="min-h-screen bg-transparent">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10">
        {/* Hero */}
        <div className="text-center mb-8">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center shadow-lg mx-auto mb-4">
            <MessageSquare className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-white drop-shadow mb-3">Contacte-nos</h1>
          <p className="text-slate-300 text-lg">Estamos aqui para ajudar com qualquer questão sobre o SIGAM</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Contact methods */}
          <div className="space-y-3">
            <a href="mailto:suporte@mects.co.mz" className="flex items-start gap-3 p-4 rounded-xl bg-white/95 backdrop-blur border border-slate-100 shadow-sm hover:shadow-md transition-shadow">
              <div className="w-10 h-10 rounded-lg bg-blue-600 flex items-center justify-center flex-shrink-0">
                <Mail className="w-5 h-5 text-white" />
              </div>
              <div>
                <p className="font-bold text-sm text-slate-800">Email de Suporte</p>
                <p className="text-sm text-blue-600">suporte@mects.co.mz</p>
                <p className="text-xs text-slate-400 mt-0.5">Resposta em até 24h úteis</p>
              </div>
            </a>

            <a href="tel:+258840123456" className="flex items-start gap-3 p-4 rounded-xl bg-white/95 backdrop-blur border border-slate-100 shadow-sm hover:shadow-md transition-shadow">
              <div className="w-10 h-10 rounded-lg bg-emerald-600 flex items-center justify-center flex-shrink-0">
                <Phone className="w-5 h-5 text-white" />
              </div>
              <div>
                <p className="font-bold text-sm text-slate-800">Telefone</p>
                <p className="text-sm text-emerald-600">+258 84 012 3456</p>
                <p className="text-xs text-slate-400 mt-0.5">Seg-Sex, 7h30 — 16h30</p>
              </div>
            </a>

            <div className="flex items-start gap-3 p-4 rounded-xl bg-white/95 backdrop-blur border border-slate-100 shadow-sm">
              <div className="w-10 h-10 rounded-lg bg-orange-600 flex items-center justify-center flex-shrink-0">
                <MapPin className="w-5 h-5 text-white" />
              </div>
              <div>
                <p className="font-bold text-sm text-slate-800">Endereço</p>
                <p className="text-sm text-slate-600">Maputo, Moçambique</p>
                <p className="text-xs text-slate-400 mt-0.5">SIGMA-MECTS, SA — Moçambique Electronic Customs Tracking Solutions</p>
              </div>
            </div>
          </div>

          {/* Contact form */}
          <div className="bg-white/95 backdrop-blur rounded-xl border border-slate-100 shadow-sm p-5">
            <h2 className="font-bold text-slate-800 mb-3">Envie uma mensagem</h2>
            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <Label className="text-xs">Nome *</Label>
                <Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="O seu nome" />
              </div>
              <div>
                <Label className="text-xs">Email *</Label>
                <Input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} placeholder="o.seu@email.com" />
              </div>
              <div>
                <Label className="text-xs">Assunto</Label>
                <Input value={form.subject} onChange={e => setForm({ ...form, subject: e.target.value })} placeholder="Assunto da mensagem" />
              </div>
              <div>
                <Label className="text-xs">Mensagem *</Label>
                <Textarea value={form.message} onChange={e => setForm({ ...form, message: e.target.value })} placeholder="Descreva a sua questão..." rows={4} />
              </div>
              <Button type="submit" disabled={sending} className="w-full bg-blue-600 hover:bg-blue-700">
                {sending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Send className="w-4 h-4 mr-2" />}
                Enviar Mensagem
              </Button>
            </form>
          </div>
        </div>

        <div className="text-center mt-6">
          <Link to={createPageUrl("About")} className="text-sm text-slate-400 hover:text-white">← Sobre o SIGAM</Link>
        </div>
      </div>
    </div>
  );
}