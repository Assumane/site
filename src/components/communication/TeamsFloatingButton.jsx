import { useState } from "react";
import { Link } from "react-router-dom";
import { MessageSquare, Video, Phone, Bell, X, ChevronUp } from "lucide-react";
import { cn } from "@/lib/utils";
import CreateMeetingDialog from "./CreateMeetingDialog";

export default function TeamsFloatingButton({ user }) {
  const [open, setOpen] = useState(false);
  const [meetingOpen, setMeetingOpen] = useState(false);

  if (!user) return null;

  const actions = [
    { label: "Criar Reunião", icon: Video, color: "text-purple-600", onClick: () => { setMeetingOpen(true); setOpen(false); } },
    { label: "Abrir Chat", icon: MessageSquare, color: "text-blue-600", to: "/CommunicationCenter" },
    { label: "Iniciar Chamada", icon: Phone, color: "text-green-600", to: "/CommunicationCenter" },
    { label: "Módulo Completo", icon: ChevronUp, color: "text-slate-600", to: "/CommunicationCenter" },
  ];

  return (
    <>
      <div className="fixed bottom-6 right-6 z-40 flex flex-col items-end gap-2">
        {open && (
          <div className="bg-white rounded-xl shadow-lg border border-slate-200 p-1.5 w-48 animate-fade-in-up">
            {actions.map((a, i) => {
              const content = (
                <button onClick={a.onClick} className={cn("w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm hover:bg-slate-50 transition-colors", a.color)}>
                  <a.icon className="w-4 h-4" />{a.label}
                </button>
              );
              return a.to ? <Link key={i} to={a.to}>{content}</Link> : <div key={i}>{content}</div>;
            })}
          </div>
        )}
        <button
          onClick={() => setOpen(!open)}
          className={cn("w-12 h-12 rounded-full shadow-lg flex items-center justify-center transition-all",
            open ? "bg-slate-700 text-white" : "bg-blue-600 text-white hover:bg-blue-700")}>
          {open ? <X className="w-5 h-5" /> : <MessageSquare className="w-5 h-5" />}
        </button>
      </div>
      <CreateMeetingDialog open={meetingOpen} onClose={() => setMeetingOpen(false)} user={user} />
    </>
  );
}