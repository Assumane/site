import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { Video, Phone, LogIn, Check, CheckCheck, Loader2, AlertCircle } from "lucide-react";
import { renderContentWithMentions } from "@/lib/mentionUtils";
import { Button } from "@/components/ui/button";
import FileAttachment from "@/components/chat/FileAttachment";

const ROLE_COLORS = {
  admin: "bg-red-500",
  gestor: "bg-purple-500",
  tecnico: "bg-blue-500",
  user: "bg-slate-500",
};

export default function MessageBubble({ msg, isMe, user, isMentionToMe, onJoinMeeting, onViewFile, sendStatus }) {
  const msgType = msg.message_type || "text";
  const parts = renderContentWithMentions(msg.content, user);

  // Meeting invite
  if (msgType === "meeting_invite") {
    const isVideo = msg.meeting_type === "video";
    return (
      <div className={cn("flex gap-2", isMe ? "flex-row-reverse" : "flex-row")}>
        <div className={cn("w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-bold flex-shrink-0 mt-0.5", ROLE_COLORS[msg.sender_role] || "bg-slate-500")}>
          {(msg.sender_name || "?")[0].toUpperCase()}
        </div>
        <div className={cn("max-w-[75%]", isMe ? "items-end" : "items-start")}>
          <div className={cn("flex items-baseline gap-1.5 mb-0.5", isMe ? "flex-row-reverse" : "")}>
            <span className="text-xs font-semibold text-slate-300">{isMe ? "Eu" : msg.sender_name}</span>
            <span className="text-xs text-slate-500">{msg.created_date ? format(new Date(msg.created_date), "HH:mm") : ""}</span>
          </div>
          <div className={cn("rounded-2xl p-3 border", isMe ? "bg-blue-600/20 border-blue-500/40 rounded-tr-sm" : "bg-slate-700/50 border-slate-600 rounded-tl-sm")}>
            <div className="flex items-center gap-2 mb-2">
              <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center", isVideo ? "bg-blue-500" : "bg-amber-500")}>
                {isVideo ? <Video className="w-4 h-4 text-white" /> : <Phone className="w-4 h-4 text-white" />}
              </div>
              <div>
                <p className="text-xs text-slate-400">{isMe ? "Convidou para" : "Convidou-o para"} uma reunião de {isVideo ? "vídeo" : "áudio"}</p>
                <p className="text-sm font-medium text-white">{msg.meeting_title}</p>
              </div>
            </div>
            <Button size="sm" className={cn("w-full", isVideo ? "bg-blue-600 hover:bg-blue-700" : "bg-amber-600 hover:bg-amber-700")} onClick={() => onJoinMeeting?.(msg)}>
              <LogIn className="w-3.5 h-3.5 mr-1.5" /> Entrar na Reunião
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // File message
  if (msgType === "file") {
    return (
      <div className={cn("flex gap-2", isMe ? "flex-row-reverse" : "flex-row")}>
        <div className={cn("w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-bold flex-shrink-0 mt-0.5", ROLE_COLORS[msg.sender_role] || "bg-slate-500")}>
          {(msg.sender_name || "?")[0].toUpperCase()}
        </div>
        <div className={cn("max-w-[80%]", isMe ? "items-end" : "items-start")}>
          <div className={cn("flex items-baseline gap-1.5 mb-0.5", isMe ? "flex-row-reverse" : "")}>
            <span className="text-xs font-semibold text-slate-300">{isMe ? "Eu" : msg.sender_name}</span>
            <span className="text-xs text-slate-500">{msg.created_date ? format(new Date(msg.created_date), "HH:mm") : ""}</span>
          </div>
          <div className={cn("rounded-2xl p-2", isMe ? "bg-blue-600 rounded-tr-sm" : "bg-slate-700 rounded-tl-sm")}>
            <FileAttachment msg={msg} isMe={isMe} onView={onViewFile} />
          </div>
          {isMe && sendStatus && (
            <div className="flex justify-end mt-0.5">
              <span className="text-[10px] flex items-center gap-0.5" style={{ color: sendStatus === "read" ? "#60a5fa" : "#94a3b8" }}>
                {sendStatus === "sending" && <><Loader2 className="w-2.5 h-2.5 animate-spin" />Enviando...</>}
                {sendStatus === "sent" && <Check className="w-3 h-3" />}
                {sendStatus === "read" && <CheckCheck className="w-3 h-3" />}
                {sendStatus === "error" && <span className="text-red-400"><AlertCircle className="w-3 h-3 inline" /> Erro</span>}
              </span>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Text message (default)
  return (
    <div className={cn("flex gap-2", isMe ? "flex-row-reverse" : "flex-row")}>
      <div className={cn(
        "w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-bold flex-shrink-0 mt-0.5",
        ROLE_COLORS[msg.sender_role] || "bg-slate-500"
      )}>
        {(msg.sender_name || "?")[0].toUpperCase()}
      </div>
      <div className={cn("max-w-[75%]", isMe ? "items-end" : "items-start")}>
        <div className={cn("flex items-baseline gap-1.5 mb-0.5", isMe ? "flex-row-reverse" : "")}>
          <span className="text-xs font-semibold text-slate-300">{isMe ? "Eu" : msg.sender_name}</span>
          <span className="text-xs text-slate-500">
            {msg.created_date ? format(new Date(msg.created_date), "HH:mm") : ""}
          </span>
        </div>
        <div className={cn(
          "rounded-2xl px-3 py-2 text-sm break-words",
          isMe ? "bg-blue-600 text-white rounded-tr-sm" : "bg-slate-700 text-slate-100 rounded-tl-sm",
          isMentionToMe && !isMe && "ring-2 ring-amber-400"
        )}>
          {parts.map((part, i) => {
            if (part.type === "text") return <span key={i}>{part.text}</span>;
            if (part.type === "me") {
              return (
                <span key={i} className="bg-amber-400 text-slate-900 font-bold rounded px-1 py-0.5">
                  {part.text}
                </span>
              );
            }
            return (
              <span key={i} className={cn(
                "font-medium rounded px-1 py-0.5",
                isMe ? "bg-blue-400/40 text-white" : "bg-blue-500/30 text-blue-200"
              )}>
                {part.text}
              </span>
            );
          })}
        </div>
        {isMe && sendStatus && (
          <div className="flex justify-end mt-0.5">
            <span className="text-[10px] flex items-center gap-0.5" style={{ color: sendStatus === "read" ? "#60a5fa" : "#94a3b8" }}>
              {sendStatus === "sending" && <><Loader2 className="w-2.5 h-2.5 animate-spin" />Enviando...</>}
              {sendStatus === "sent" && <Check className="w-3 h-3" />}
              {sendStatus === "read" && <CheckCheck className="w-3 h-3" />}
              {sendStatus === "error" && <span className="text-red-400"><AlertCircle className="w-3 h-3 inline" /> Erro</span>}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}