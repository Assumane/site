import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { MoreVertical, Pencil, Trash2, Phone, Mail, MapPin, User, BarChart2, Link2, Link2Off, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";
import { Link } from "react-router-dom";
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

const ASSOCIATION_STYLES = {
  linked:   { class: "bg-emerald-100 text-emerald-700", icon: Link2 },
  pending:  { class: "bg-amber-100 text-amber-700",      icon: Link2Off },
  ambiguous:{ class: "bg-red-100 text-red-700",          icon: AlertTriangle },
  noemail:  { class: "bg-slate-100 text-slate-500",      icon: Link2Off },
};

export default function TechnicianCard({ technician, onEdit, onDelete, supervisorName, isAdmin, association, onLinkUser }) {
  const initials = technician.name.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2);

  return (
    <Card className="p-5 border-0 shadow-sm hover:shadow-md transition-all duration-300 bg-white/95">
      <div className="flex items-start gap-4">
        <Avatar className="w-12 h-12 flex-shrink-0">
          <AvatarImage src={technician.avatar_url} />
          <AvatarFallback className="bg-blue-100 text-blue-700 font-semibold text-sm">{initials}</AvatarFallback>
        </Avatar>

        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="font-semibold text-slate-900">{technician.name}</h3>
              {technician.training_area && (
                <p className="text-xs text-slate-500 mt-0.5">{technician.training_area}</p>
              )}
              <div className="flex flex-wrap gap-1 mt-1.5">
                {technician.corridor && (
                  <Badge className={cn("text-xs", corridorColors[technician.corridor] || "bg-slate-100 text-slate-700")}>
                    <MapPin className="w-3 h-3 mr-1" />{technician.corridor}
                  </Badge>
                )}
                <Badge className={cn("text-xs", statusConfig[technician.status]?.class)}>
                  {statusConfig[technician.status]?.label}
                </Badge>
                {association && (() => {
                  const style = ASSOCIATION_STYLES[association.key] || ASSOCIATION_STYLES.noemail;
                  const Icon = style.icon;
                  return (
                    <Badge className={cn("text-xs", style.class)} title={association.label}>
                      <Icon className="w-3 h-3 mr-1" />{association.label}
                    </Badge>
                  );
                })()}
              </div>
            </div>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-8 w-8 flex-shrink-0">
                  <MoreVertical className="w-4 h-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem asChild>
                  <Link to={`${createPageUrl("TechnicianProfile")}?id=${technician.id}`} className="flex items-center">
                    <BarChart2 className="w-4 h-4 mr-2 text-blue-500" />Ver Perfil
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => onEdit(technician)}><Pencil className="w-4 h-4 mr-2" />Editar</DropdownMenuItem>
                {isAdmin && onLinkUser && (
                  <DropdownMenuItem onClick={() => onLinkUser(technician)}>
                    <Link2 className="w-4 h-4 mr-2 text-blue-500" />
                    {technician.user_id ? "Gerir Vinculação" : "Vincular Conta"}
                  </DropdownMenuItem>
                )}
                {isAdmin && (
                  <DropdownMenuItem onClick={() => onDelete(technician.id)} className="text-red-600"><Trash2 className="w-4 h-4 mr-2" />Eliminar</DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <div className="mt-2.5 space-y-1">
            {technician.corporate_email && (
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <Mail className="w-3.5 h-3.5 flex-shrink-0" />
                <span className="truncate">{technician.corporate_email}</span>
              </div>
            )}
            {technician.phone && (
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <Phone className="w-3.5 h-3.5 flex-shrink-0" />
                <span>{technician.phone}</span>
              </div>
            )}
            {supervisorName && (
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <User className="w-3.5 h-3.5 flex-shrink-0" />
                <span>Supervisor: <span className="font-medium text-slate-700">{supervisorName}</span></span>
              </div>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}