import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Hash, Send, MessageSquare, Loader2, Paperclip, Users } from "lucide-react";
import { toast } from "sonner";
import ChatMessageItem from "./ChatMessageItem";
import PresenceIndicator from "./PresenceIndicator";
import FilePreviewBar from "./FilePreviewBar";

const GENERAL_ROOMS = [
  { id: "geral", name: "Geral", icon: MessageSquare },
  { id: "Norte", name: "Corredor Norte", icon: Hash },
  { id: "Centro", name: "Corredor Centro", icon: Hash },
  { id: "Sul", name: "Corredor Sul", icon: Hash },
];

const MAX_FILE_SIZE = 25 * 1024 * 1024; // 25MB

export default function ChatTab({ user }) {
  const [selectedRoom, setSelectedRoom] = useState("geral");
  const [newMessage, setNewMessage] = useState("");
  const [priority, setPriority] = useState("normal");
  const [replyTo, setReplyTo] = useState(null);
  const [pendingFile, setPendingFile] = useState(null); // { file, status, file_url }
  const queryClient = useQueryClient();
  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);

  const { data: teams = [] } = useQuery({ queryKey: ["teams"], queryFn: () => base44.entities.Team.list() });
  const { data: channels = [] } = useQuery({ queryKey: ["channels"], queryFn: () => base44.entities.Channel.list() });
  const { data: allUsers = [] } = useQuery({ queryKey: ["usersList"], queryFn: () => base44.entities.User.list() });
  const { data: activities = [] } = useQuery({ queryKey: ["userActivities"], queryFn: () => base44.entities.UserActivity.list() });
  const { data: messages = [], isLoading } = useQuery({
    queryKey: ["chatMessages", selectedRoom],
    queryFn: () => base44.entities.ChatMessage.filter({ room: selectedRoom }, "-created_date", 100),
  });

  useEffect(() => {
    const unsubscribe = base44.entities.ChatMessage.subscribe(() => {
      queryClient.invalidateQueries({ queryKey: ["chatMessages", selectedRoom] });
    });
    return unsubscribe;
  }, [selectedRoom]);

  const sendMutation = useMutation({
    mutationFn: (data) => base44.entities.ChatMessage.create(data),
    onSuccess: () => {
      setNewMessage(""); setReplyTo(null); setPriority("normal"); setPendingFile(null);
      queryClient.invalidateQueries({ queryKey: ["chatMessages", selectedRoom] });
    },
  });

  const handleFileSelect = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    e.target.value = "";
    if (file.size > MAX_FILE_SIZE) { toast.error("Ficheiro demasiado grande. Tamanho máximo: 25MB."); return; }
    setPendingFile({ file, status: "uploading", file_url: null });
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      setPendingFile({ file, status: "done", file_url });
    } catch {
      setPendingFile({ file, status: "error", file_url: null });
      toast.error("Não foi possível carregar o ficheiro. Tente novamente.");
    }
  };

  const retryUpload = async () => {
    if (!pendingFile?.file) return;
    setPendingFile({ ...pendingFile, status: "uploading" });
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file: pendingFile.file });
      setPendingFile({ ...pendingFile, status: "done", file_url });
    } catch {
      setPendingFile({ ...pendingFile, status: "error" });
    }
  };

  const removeFile = () => setPendingFile(null);

  const handleSend = (e) => {
    e.preventDefault();
    const hasText = newMessage.trim();
    const hasFile = pendingFile?.status === "done";
    if (!hasText && !hasFile) return;
    const isFileMessage = hasFile && !hasText;
    sendMutation.mutate({
      content: hasText ? newMessage.trim() : (pendingFile?.file.name || ""),
      message_type: hasFile ? "file" : "text",
      sender_name: user.full_name, sender_id: user.id, sender_role: user.role,
      room: selectedRoom, priority,
      reply_to: replyTo?.id || "", reply_to_content: replyTo?.content || "", reply_to_sender: replyTo?.sender_name || "",
      file_url: pendingFile?.file_url || "", file_name: pendingFile?.file.name || "", file_size: pendingFile?.file.size || 0,
      file_type: pendingFile?.file.type || "", file_extension: pendingFile?.file.name?.split(".").pop() || "",
      read_by: JSON.stringify([user.id]), reactions: "", pinned: false,
    });
  };

  const handleReact = async (message, emoji) => {
    const reactions = message.reactions ? JSON.parse(message.reactions) : {};
    if (!reactions[emoji]) reactions[emoji] = [];
    const idx = reactions[emoji].indexOf(user.id);
    if (idx >= 0) reactions[emoji].splice(idx, 1); else reactions[emoji].push(user.id);
    if (reactions[emoji].length === 0) delete reactions[emoji];
    await base44.entities.ChatMessage.update(message.id, { reactions: JSON.stringify(reactions) });
    queryClient.invalidateQueries({ queryKey: ["chatMessages", selectedRoom] });
  };

  const handlePin = async (message) => {
    await base44.entities.ChatMessage.update(message.id, { pinned: !message.pinned, pinned_by: !message.pinned ? user.id : "" });
    queryClient.invalidateQueries({ queryKey: ["chatMessages", selectedRoom] });
    queryClient.invalidateQueries({ queryKey: ["pinnedMessages"] });
  };

  useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  const channelsByTeam = teams.map(team => ({ team, channels: channels.filter(c => c.team_id === team.id) }));
  const dmUsers = allUsers.filter(u => u.id !== user.id);
  const getPresence = (userId) => activities.find(a => a.user_id === userId)?.presence_status || "offline";
  const getDmRoom = (otherId) => `dm_${[user.id, otherId].sort().join("_")}`;
  const currentRoomName = GENERAL_ROOMS.find(r => r.id === selectedRoom)?.name
    || channels.find(c => `channel_${c.id}` === selectedRoom)?.name
    || dmUsers.find(u => getDmRoom(u.id) === selectedRoom)?.full_name || selectedRoom;

  const canSend = (newMessage.trim() || pendingFile?.status === "done") && !sendMutation.isPending;

  return (
    <div className="flex h-[calc(100vh-280px)] min-h-[400px] bg-white rounded-xl border border-slate-200 overflow-hidden">
      {/* Sidebar */}
      <div className="w-56 border-r border-slate-200 overflow-y-auto flex-shrink-0">
        {dmUsers.length > 0 && (
          <div className="p-3">
            <p className="text-xs font-semibold text-slate-500 uppercase mb-2 flex items-center gap-1"><Users className="w-3 h-3" />Mensagens Directas</p>
            {dmUsers.map(u => (
              <button key={u.id} onClick={() => { setSelectedRoom(getDmRoom(u.id)); setReplyTo(null); }}
                className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-sm mb-0.5 ${selectedRoom === getDmRoom(u.id) ? "bg-blue-100 text-blue-700" : "text-slate-600 hover:bg-slate-100"}`}>
                <PresenceIndicator status={getPresence(u.id)} />
                <span className="truncate">{u.full_name}</span>
              </button>
            ))}
          </div>
        )}
        <div className="px-3 pb-2">
          <p className="text-xs font-semibold text-slate-500 uppercase mb-2">Canais Gerais</p>
          {GENERAL_ROOMS.map(room => (
            <button key={room.id} onClick={() => { setSelectedRoom(room.id); setReplyTo(null); }}
              className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-sm mb-0.5 ${selectedRoom === room.id ? "bg-blue-100 text-blue-700" : "text-slate-600 hover:bg-slate-100"}`}>
              <room.icon className="w-4 h-4" /> {room.name}
            </button>
          ))}
        </div>
        {channelsByTeam.map(({ team, channels: tch }) => tch.length > 0 && (
          <div key={team.id} className="px-3 pb-2">
            <p className="text-xs font-semibold text-slate-500 uppercase mb-1">{team.name}</p>
            {tch.map(ch => (
              <button key={ch.id} onClick={() => { setSelectedRoom(`channel_${ch.id}`); setReplyTo(null); }}
                className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-sm mb-0.5 ${selectedRoom === `channel_${ch.id}` ? "bg-blue-100 text-blue-700" : "text-slate-600 hover:bg-slate-100"}`}>
                <Hash className="w-4 h-4" /> {ch.name}
              </button>
            ))}
          </div>
        ))}
      </div>

      {/* Chat area */}
      <div className="flex-1 flex flex-col">
        <div className="px-4 py-3 border-b border-slate-200 flex items-center gap-2">
          {selectedRoom.startsWith("dm_") ? <Users className="w-5 h-5 text-slate-400" /> : <Hash className="w-5 h-5 text-slate-400" />}
          <h3 className="font-semibold text-slate-800">{currentRoomName}</h3>
        </div>
        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
          {isLoading ? (
            <div className="flex justify-center py-10"><Loader2 className="w-6 h-6 animate-spin text-blue-400" /></div>
          ) : messages.length === 0 ? (
            <p className="text-center text-slate-400 py-10">Sem mensagens. Inicie a conversa!</p>
          ) : [...messages].reverse().map(msg => (
            <ChatMessageItem key={msg.id} message={msg} user={user} onReply={setReplyTo} onReact={handleReact} onPin={handlePin} />
          ))}
          <div ref={messagesEndRef} />
        </div>
        {replyTo && (
          <div className="px-4 py-2 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
            <p className="text-xs text-slate-500">A responder a <strong>{replyTo.sender_name}</strong>: {replyTo.content?.slice(0, 50)}...</p>
            <button onClick={() => setReplyTo(null)} className="text-xs text-red-500 hover:text-red-700">Cancelar</button>
          </div>
        )}
        {/* File preview bar */}
        <FilePreviewBar pendingFile={pendingFile} onRetry={retryUpload} onRemove={removeFile} />
        {/* Input */}
        <form onSubmit={handleSend} className="px-4 py-3 border-t border-slate-200 flex gap-2 items-center">
          <input ref={fileInputRef} type="file" className="hidden" onChange={handleFileSelect} />
          <Button type="button" variant="ghost" size="icon" onClick={() => fileInputRef.current?.click()} disabled={pendingFile?.status === "uploading"} className="flex-shrink-0">
            {pendingFile?.status === "uploading" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Paperclip className="w-4 h-4" />}
          </Button>
          <Select value={priority} onValueChange={setPriority}>
            <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="normal">Normal</SelectItem>
              <SelectItem value="important">⚠️ Importante</SelectItem>
              <SelectItem value="urgent">🚨 Urgente</SelectItem>
              <SelectItem value="informational">ℹ️ Informativa</SelectItem>
            </SelectContent>
          </Select>
          <Input value={newMessage} onChange={e => setNewMessage(e.target.value)} placeholder={pendingFile?.status === "done" ? "Adicionar mensagem (opcional)..." : "Escrever mensagem..."} className="flex-1" />
          <Button type="submit" disabled={!canSend} className="bg-blue-600 hover:bg-blue-700"><Send className="w-4 h-4" /></Button>
        </form>
      </div>
    </div>
  );
}