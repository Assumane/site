import { Wrench, ShieldCheck, Users, Boxes, TrendingUp, Mail } from "lucide-react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";

export default function About() {
  return (
    <div className="min-h-screen bg-transparent">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10">
        {/* Hero */}
        <div className="text-center mb-10">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center shadow-lg mx-auto mb-4">
            <Wrench className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-white drop-shadow mb-3">Sobre o SIGMA-MECTS, SA</h1>
          <p className="text-slate-300 text-lg">SIGMA — Sistema Integrado de Gestão e Manutenção</p>
        </div>

        {/* Content card */}
        <div className="bg-white/95 backdrop-blur rounded-2xl shadow-lg border border-slate-100 p-6 sm:p-8 space-y-5">
          <p className="text-slate-700 leading-relaxed">
            O <strong>SIGMA-MECTS, SA</strong> é uma plataforma completa de gestão de manutenção (CMMS/EAM) desenvolvida para o sector de fiscalização aduaneira e gestão de selos electrónicos em Moçambique. O sistema centraliza todo o ciclo de vida dos activos — desde o registo e diagnóstico de avarias até à reparação, stock de peças e relatórios operacionais — garantindo rastreabilidade total e conformidade com os processos técnicos dos corredores Norte, Centro e Sul.
          </p>

          <p className="text-slate-700 leading-relaxed">
            A aplicação é destinada a <strong>técnicos de manutenção</strong>, <strong>gestores operacionais</strong>, <strong>supervisores</strong> e <strong>administradores</strong> responsáveis pela gestão dos selos electrónicos (Granel, Contentor, Combustível, Master e Slave) e equipamentos associados. Com módulos de gestão de stock inteligente, procurement, custos e orçamentos, o SIGMA permite acompanhar em tempo real o estado de cada activo, prever rupturas de stock, automatizar requisições de compra e gerar relatórios detalhados para auditoria e tomada de decisão.
          </p>

          <p className="text-slate-700 leading-relaxed">
            O sistema é desenvolvido pela equipa de tecnologia da <strong>SIGMA-MECTS, SA</strong> (Moçambique Electronic Customs Tracking Solutions), utilizando tecnologias web modernas com backend seguro, sincronização em tempo real, autenticação multi-factor e controlo de acesso baseado em funções (RBAC). A plataforma evolui continuamente com novos módulos de inteligência artificial, automação de processos e integrações com serviços externos como Microsoft Teams, Outlook e Gmail.
          </p>

          {/* Feature highlights */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            {[
              { icon: Boxes, title: "Gestão de Activos", desc: "Tracking completo de selos e equipamentos" },
              { icon: TrendingUp, title: "Inteligência de Stock", desc: "Previsão de rupturas e reposição automática" },
              { icon: ShieldCheck, title: "Segurança Avançada", desc: "MFA, auditoria e RLS por corredor" },
              { icon: Users, title: "Colaboração", desc: "Teams, chat, reuniões e notificações" },
            ].map(({ icon: Icon, title, desc }) => (
              <div key={title} className="flex items-start gap-3 p-3 rounded-xl bg-slate-50 border border-slate-100">
                <div className="w-9 h-9 rounded-lg bg-blue-600 flex items-center justify-center flex-shrink-0">
                  <Icon className="w-4 h-4 text-white" />
                </div>
                <div>
                  <p className="font-bold text-sm text-slate-800">{title}</p>
                  <p className="text-xs text-slate-500">{desc}</p>
                </div>
              </div>
            ))}
          </div>

          {/* CTA */}
          <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3">
            <Link to={createPageUrl("Contact")} className="text-sm text-blue-600 hover:underline flex items-center gap-1.5">
              <Mail className="w-4 h-4" /> Contacte a equipa
            </Link>
            <Link to={createPageUrl("Dashboard")} className="text-sm text-slate-500 hover:text-slate-700">
              Voltar ao Dashboard →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}