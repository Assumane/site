import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Loader2, ArrowLeft, MapPin, Phone, Mail, User, Calendar, Award, Link2, AlertTriangle } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import TechnicianMetrics from "@/components/technicians/TechnicianMetrics";
import { format } from "date-fns";
import { pt } from "date-fns/locale";
import { createPageUrl } from "@/utils";

const statusConfig = {
  available: { label: "Disponível", class: "bg-emerald-100 text-emerald-700" },
  busy:      { label: "Ocupado",    class: "bg-amber-100 text-amber-700" },
  off_duty:  { label: "Folga",      class: "bg-slate-100 text-slate-500" },
};

const corridorColors = {
  Norte:  "bg-blue-100 text-blue-700",
  Centro: "bg-purple-100 text-purple-700",
  Sul:    "bg-orange-100 text-orange-700",
};

export default function TechnicianProfile() {
  const params = new URLSearchParams(window.location.search);
  const techId = params.get("id");

  const { data: technicians = [], isLoading: l1 } = useQuery({
    queryKey: ["technicians"],
    queryFn: () => base44.entities.Technician.list(),
  });

  const { data: equipment = [], isLoading: l2 } = useQuery({
    queryKey: ["equipment"],
    queryFn: () => base44.entities.Equipment.list(),
  });

  const technician = technicians.find(t => t.id === techId);
  const supervisor = technicians.find(t => t.id === technician?.supervisor_id);
  const isLoading = l1 || l2;

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-blue-400" />
      </div>
    );
  }

  if (!technician) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4">
        <p className="text-white text-lg">Técnico não encontrado.</p>
        <Link to={createPageUrl("Technicians")}>
          <Button variant="outline"><ArrowLeft className="w-4 h-4 mr-2" />Voltar</Button>
        </Link>
      </div>
    );
  }

  const initials = technician.name.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2);

  return (
    <div className="min-h-screen bg-transparent">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">

        {/* Back */}
        <Link to={createPageUrl("Technicians")}>
          <Button variant="ghost" className="text-slate-300 hover:text-white hover:bg-white/10 -ml-2">
            <ArrowLeft className="w-4 h-4 mr-2" />Voltar à Lista
          </Button>
        </Link>

        {/* Profile card */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
          {/* Header banner */}
          <div className="h-24 bg-gradient-to-r from-blue-600 to-indigo-700" />
          <div className="px-6 pb-6 -mt-12">
            <div className="flex flex-col sm:flex-row sm:items-end gap-4">
              <Avatar className="w-20 h-20 border-4 border-white shadow-lg flex-shrink-0">
                <AvatarImage src={technician.avatar_url} />
                <AvatarFallback className="bg-blue-100 text-blue-700 font-bold text-2xl">{initials}</AvatarFallback>
              </Avatar>
              <div className="flex-1 pt-2 sm:pt-0">
                <h1 className="text-2xl font-bold text-slate-900">{technician.name}</h1>
                {technician.training_area && (
                  <p className="text-slate-500 text-sm mt-0.5">{technician.training_area}</p>
                )}
                <div className="flex flex-wrap gap-2 mt-2">
                  {technician.corridor && (
                    <Badge className={cn("text-xs", corridorColors[technician.corridor] || "bg-slate-100")}>
                      <MapPin className="w-3 h-3 mr-1" />{technician.corridor}
                    </Badge>
                  )}
                  <Badge className={cn("text-xs", statusConfig[technician.status]?.class)}>
                    {statusConfig[technician.status]?.label}
                  </Badge>
                </div>
              </div>
            </div>

            {/* Details grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-5">
              {technician.corporate_email && (
                <div className="flex items-center gap-2 text-sm text-slate-600">
                  <Mail className="w-4 h-4 text-slate-400" />{technician.corporate_email}
                </div>
              )}
              {technician.phone && (
                <div className="flex items-center gap-2 text-sm text-slate-600">
                  <Phone className="w-4 h-4 text-slate-400" />{technician.phone}
                </div>
              )}
              {technician.id_number && (
                <div className="flex items-center gap-2 text-sm text-slate-600">
                  <User className="w-4 h-4 text-slate-400" />BI: {technician.id_number}
                </div>
              )}
              {technician.hire_date && (
                <div className="flex items-center gap-2 text-sm text-slate-600">
                  <Calendar className="w-4 h-4 text-slate-400" />
                  Admissão: {format(new Date(technician.hire_date), "dd MMM yyyy", { locale: pt })}
                </div>
              )}
              {supervisor && (
                <div className="flex items-center gap-2 text-sm text-slate-600 col-span-full">
                  <Award className="w-4 h-4 text-slate-400" />
                  Supervisor: <span className="font-medium text-slate-800">{supervisor.name}</span>
                </div>
              )}
            </div>

            {technician.notes && (
              <p className="mt-4 text-sm text-slate-500 bg-slate-50 rounded-xl p-3 border border-slate-100">
                {technician.notes}
              </p>
            )}

            {/* Associação à conta de utilizador */}
            <div className="mt-4 rounded-xl border border-slate-100 bg-slate-50 p-3">
              <div className="flex items-center gap-2 text-sm">
                <Link2 className="w-4 h-4 text-slate-400" />
                <span className="text-slate-600 font-medium">Conta de utilizador:</span>
                {technician.user_id ? (
                  <span className="text-emerald-700 font-medium">Associada</span>
                ) : technician.corporate_email ? (
                  <span className="text-amber-700 font-medium">Aguarda associação (login do técnico)</span>
                ) : (
                  <span className="text-slate-500">Sem e-mail para associação</span>
                )}
              </div>
              {!technician.user_id && technician.corporate_email && (
                <p className="mt-1.5 text-xs text-slate-500">
                  A ligação persistente é criada automaticamente quando o técnico inicia sessão com o e-mail <span className="font-mono">{technician.corporate_email}</span>.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Performance metrics */}
        <div>
          <h2 className="text-lg font-bold text-white mb-4 drop-shadow flex items-center gap-2">
            <Award className="w-5 h-5 text-blue-300" />Métricas de Desempenho
          </h2>
          <TechnicianMetrics technician={technician} equipment={equipment} />
        </div>

      </div>
    </div>
  );
}