import { useState } from "react";
import { Pin, Reply, Smile, Check, CheckCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";

const EMOJIS = ["👍", "❤️", "😂", "😮", "❗"];
const PRIORITY_CONFIG = {
  urgent: { label: "🚨 Urgente", className: "bg-red-100 text-red-700 border-red-300" },
  important: { label: "⚠️ Importante", className: "bg-amber-100 text-amber-700 border-amber-300" },
  informational: { label: "ℹ️ Informativa", className: "bg-blue-100 text-blue-700 border-blue-300" },
};

export default function ChatMessageItem({ message, user, onReply, onReact, onPin }) {
  const [showReactions, setShowReactions] = useState(false);
  const isOwn = message.sender_id === user.id;
  const reactions = message.reactions ? JSON.parse(message.reactions) : {};
  const readBy = message.read_by ? JSON.parse(message.read_by) : [];
  const priority = PRIORITY_CONFIG[message.priority];
  const initials = message.sender_name?.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2) || "U";

  return (
    <div className={cn("group flex gap-2", isOwn && "flex-row-reverse")}>
      <Avatar className="w-8 h-8 flex-shrink-0">
        <AvatarFallback className="text-xs bg-blue-600 text-white">{initials}</AvatarFallback>
      </Avatar>
      <div className={cn("flex-1 max-w-[75%]", isOwn && "flex flex-col items-end")}>
        <div className="flex items-center gap-2 mb-0.5">
          <span className="text-xs font-semibold text-slate-700">{message.sender_name}</span>
          {priority && <Badge className={cn("text-xs border", priority.className)}>{priority.label}</Badge>}
          {message.pinned && <Pin className="w-3 h-3 text-amber-500" />}
        </div>
        {message.reply_to && (
          <div className="text-xs text-slate-400 bg-slate-50 rounded px-2 py-1 mb-1 border-l-2 border-slate-300">
            <strong>{message.reply_to_sender}:</strong> {message.reply_to_content?.slice(0, 60)}
          </div>
        )}
        <div className={cn("rounded-lg px-3 py-2 text-sm", isOwn ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-800")}>
          {message.content}
          {message.file_url && (
            <a href={message.file_url} target="_blank" rel="noreferrer" className="block mt-1 text-xs underline opacity-80">{message.file_name || "Ficheiro"}</a>
          )}
        </div>
        {Object.keys(reactions).length > 0 && (
          <div className="flex gap-1 mt-1">
            {Object.entries(reactions).map(([emoji, users]) => (
              <button key={emoji} onClick={() => onReact(message, emoji)}
                className={cn("flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-xs border",
                  users.includes(user.id) ? "bg-blue-100 border-blue-300" : "bg-slate-50 border-slate-200")}>
                {emoji} {users.length}
              </button>
            ))}
          </div>
        )}
        <div className={cn("flex items-center gap-1 mt-1", isOwn && "flex-row-reverse")}>
          <button onClick={() => onReply(message)} className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-blue-600 transition-opacity"><Reply className="w-3.5 h-3.5" /></button>
          <button onClick={() => setShowReactions(!showReactions)} className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-blue-600 transition-opacity"><Smile className="w-3.5 h-3.5" /></button>
          <button onClick={() => onPin(message)} className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-amber-600 transition-opacity"><Pin className="w-3.5 h-3.5" /></button>
          {isOwn && (readBy.length > 1
            ? <span className="text-xs text-slate-400 flex items-center gap-0.5"><CheckCheck className="w-3 h-3" /> {readBy.length}</span>
            : <span className="text-xs text-slate-400"><Check className="w-3 h-3" /></span>)}
        </div>
        {showReactions && (
          <div className="flex gap-1 mt-1 bg-white border border-slate-200 rounded-lg p-1 shadow-sm">
            {EMOJIS.map(emoji => (
              <button key={emoji} onClick={() => { onReact(message, emoji); setShowReactions(false); }} className="text-lg hover:scale-125 transition-transform">{emoji}</button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}