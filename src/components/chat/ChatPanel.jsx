import { useState, useEffect, useRef, useCallback } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MessageCircle, Send, X, Minimize2, Maximize2, Users, AtSign, Paperclip, Phone, Video, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { usePushNotifications } from "@/hooks/usePushNotifications";
import { isMentioned, getMentionContext, firstNameOf } from "@/lib/mentionUtils";
import { formatFileSize, getFileExtension } from "@/lib/fileUtils";
import MessageBubble from "@/components/chat/MessageBubble";
import MentionSuggestions from "@/components/chat/MentionSuggestions";
import MeetingDialog from "@/components/chat/MeetingDialog";
import MeetingRoom from "@/components/chat/MeetingRoom";

const ROOMS = [
  { key: "geral", label: "Geral" },
  { key: "norte", label: "Norte" },
  { key: "centro", label: "Centro" },
  { key: "sul", label: "Sul" },
];

function truncate(s, n = 80) {
  if (!s) return "";
  return s.length > n ? s.slice(0, n) + "…" : s;
}

function openChatEvent(room) {
  window.dispatchEvent(new CustomEvent("open-chat", { detail: { room } }));
}

export default function ChatPanel() {
  const [open, setOpen] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [room, setRoom] = useState("geral");
  const [user, setUser] = useState(null);
  const [sending, setSending] = useState(false);
  const [unread, setUnread] = useState(0);
  const [mentionable, setMentionable] = useState([]);
  const [mentionCtx, setMentionCtx] = useState(null);
  const [mentionIdx, setMentionIdx] = useState(0);
  const [uploadingFiles, setUploadingFiles] = useState([]);
  const [dragging, setDragging] = useState(false);
  const [meetingDialogOpen, setMeetingDialogOpen] = useState(false);
  const [activeMeeting, setActiveMeeting] = useState(null);
  const [isAtBottom, setIsAtBottom] = useState(true);
  const [showNewMsg, setShowNewMsg] = useState(false);
  const bottomRef = useRef(null);
  const scrollRef = useRef(null);
  const inputRef = useRef(null);
  const fileInputRef = useRef(null);
  const { notify, permission, requestPermission } = usePushNotifications();

  useEffect(() => {
    base44.auth.me().then(setUser).catch(() => {});
  }, []);

  // Load users for mentions
  useEffect(() => {
    const build = (users) => {
      const seen = new Set();
      const list = [];
      for (const u of users) {
        const name = u.full_name || u.name || u.email;
        if (!name) continue;
        const key = name.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        list.push({ id: u.id, label: name, firstName: firstNameOf(name), role: u.role || "" });
      }
      return list;
    };
    base44.entities.User.list("-created_date", 100)
      .then(build)
      .then(setMentionable)
      .catch(() =>
        Promise.all([
          base44.entities.Technician.list("-created_date", 100).catch(() => []),
          base44.entities.Supervisor.list("-created_date", 100).catch(() => []),
        ]).then(([techs, sups]) => build([...techs, ...sups])).then(setMentionable)
      );
  }, []);

  // Load messages when room changes
  useEffect(() => {
    base44.entities.ChatMessage.filter({ room }, "-created_date", 50)
      .then(msgs => setMessages(msgs.reverse()))
      .catch(() => {});
  }, [room]);

  // Open chat via external event
  useEffect(() => {
    const handler = (e) => {
      const r = e?.detail?.room;
      if (r) setRoom(r);
      setOpen(true);
      setMinimized(false);
      setUnread(0);
      setTimeout(() => { bottomRef.current?.scrollIntoView({ behavior: "instant" }); }, 100);
      setTimeout(() => inputRef.current?.focus(), 200);
    };
    window.addEventListener("open-chat", handler);
    if ("serviceWorker" in navigator) {
      const swHandler = (e) => {
        if (e.data && e.data.type === "open-chat") handler({ detail: {} });
      };
      navigator.serviceWorker.addEventListener("message", swHandler);
      return () => {
        window.removeEventListener("open-chat", handler);
        navigator.serviceWorker.removeEventListener("message", swHandler);
      };
    }
    return () => window.removeEventListener("open-chat", handler);
  }, []);

  // Real-time subscription
  useEffect(() => {
    const unsub = base44.entities.ChatMessage.subscribe((event) => {
      // Handle updates (file status changes, read receipts, etc.)
      if (event.type === "update") {
        setMessages(prev => prev.map(m => {
          if (m.id === event.data.id) {
            let isRead = false;
            try {
              const readBy = JSON.parse(event.data.read_by || "[]");
              isRead = readBy.some(id => id !== user?.id);
            } catch {}
            return { ...event.data, _status: isRead ? "read" : (m._status || "sent") };
          }
          return m;
        }));
        return;
      }
      if (event.type !== "create") return;
      const msg = event.data;
      if (!msg || msg.sender_id === user?.id) return;

      const sameRoom = msg.room === room;
      if (sameRoom) {
        setMessages(prev => [...prev, msg]);
        // Auto-mark file as delivered
        if (msg.message_type === "file" && msg.file_status === "sent") {
          base44.entities.ChatMessage.update(msg.id, { file_status: "delivered" }).catch(() => {});
        }
      }
      const activelyViewing = open && !minimized && sameRoom;
      const mentioned = isMentioned(msg.content, user);

      // Build notification based on message type
      let notifTitle, notifBody;
      if (msg.message_type === "file") {
        notifTitle = `📎 ${msg.sender_name} enviou um ficheiro`;
        notifBody = `${msg.file_name || "Ficheiro"} (${formatFileSize(msg.file_size)})`;
      } else if (msg.message_type === "meeting_invite") {
        notifTitle = `${msg.meeting_type === "video" ? "🎥" : "📞"} ${msg.sender_name} iniciou uma reunião`;
        notifBody = msg.meeting_title || "Reunião";
      } else {
        notifTitle = `💬 ${msg.sender_name} · ${msg.room}`;
        notifBody = truncate(msg.content);
      }

      if (mentioned && msg.message_type === "text") {
        if (!activelyViewing) {
          notify(`💬 ${msg.sender_name} mencionou-o`, msg.content, "/");
          toast(`${msg.sender_name} mencionou-o`, { description: truncate(msg.content), duration: 7000, action: { label: "Abrir", onClick: () => openChatEvent(msg.room) } });
        }
      } else if (!activelyViewing) {
        notify(notifTitle, notifBody, "/");
        toast(notifTitle, { description: notifBody, duration: 5000, action: { label: "Abrir", onClick: () => openChatEvent(msg.room) } });
        setUnread(u => u + 1);
      }
    });
    return unsub;
  }, [user, room, open, minimized, notify]);

  // Smart scroll: only auto-scroll if user is at bottom or it's my message
  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
    setIsAtBottom(atBottom);
    if (atBottom) setShowNewMsg(false);
  };

  useEffect(() => {
    if (!open || minimized) return;
    const lastMsg = messages[messages.length - 1];
    const isMyMsg = lastMsg?._status === "sending" || lastMsg?.sender_id === user?.id;
    if (isMyMsg || isAtBottom) {
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
    } else if (messages.length > 0) {
      setShowNewMsg(true);
    }
  }, [messages, open, minimized, isAtBottom, user]);

  // Mark messages as read when viewing
  useEffect(() => {
    if (!open || minimized || !user) return;
    messages.forEach(msg => {
      if (msg.sender_id === user.id || !msg.id || msg.id.startsWith("temp-")) return;
      let readBy = [];
      try { readBy = JSON.parse(msg.read_by || "[]"); } catch { readBy = []; }
      if (!readBy.includes(user.id)) {
        readBy.push(user.id);
        base44.entities.ChatMessage.update(msg.id, { read_by: JSON.stringify(readBy) }).catch(() => {});
      }
    });
  }, [messages, open, minimized, user]);

  const handleOpen = useCallback(() => {
    setOpen(true);
    setMinimized(false);
    setUnread(0);
    setTimeout(() => { bottomRef.current?.scrollIntoView({ behavior: "instant" }); }, 100);
    setTimeout(() => inputRef.current?.focus(), 200);
  }, []);

  const handleSend = async () => {
    if (!input.trim() || !user || sending) return;
    const content = input.trim();
    setInput("");
    setMentionCtx(null);
    const tempId = `temp-${Date.now()}`;
    setMessages(prev => [...prev, {
      id: tempId, content, message_type: "text",
      sender_name: user.full_name || user.email, sender_id: user.id,
      sender_role: user.role || "user", room, created_date: new Date().toISOString(),
      _status: "sending",
    }]);
    setIsAtBottom(true);
    setShowNewMsg(false);
    setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
    setSending(true);
    if (permission === "default") requestPermission().catch(() => {});
    try {
      const created = await base44.entities.ChatMessage.create({
        content, message_type: "text",
        sender_name: user.full_name || user.email, sender_id: user.id,
        sender_role: user.role || "user", room,
      });
      setMessages(prev => prev.map(m => m.id === tempId ? { ...created, _status: "sent" } : m));
    } catch {
      setMessages(prev => prev.map(m => m.id === tempId ? { ...m, _status: "error" } : m));
      toast.error("Erro ao enviar mensagem");
    } finally {
      setSending(false);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  };

  // File upload
  const handleFileUpload = async (files) => {
    if (!user || !files.length) return;
    for (const file of files) {
      const fileId = `${Date.now()}-${Math.random()}`;
      setUploadingFiles(prev => [...prev, { id: fileId, name: file.name, size: file.size }]);
      try {
        const { file_url } = await base44.integrations.Core.UploadFile({ file });
        await base44.entities.ChatMessage.create({
          content: "",
          message_type: "file",
          sender_name: user.full_name || user.email,
          sender_id: user.id,
          sender_role: user.role || "user",
          room,
          file_url,
          file_name: file.name,
          file_size: file.size,
          file_type: file.type || "",
          file_extension: getFileExtension(file.name),
          file_status: "sent",
        });
      } catch {
        toast.error(`Erro ao enviar "${file.name}"`);
      }
      setUploadingFiles(prev => prev.filter(f => f.id !== fileId));
    }
    setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 100);
  };

  // Mark file as viewed
  const handleViewFile = useCallback((msg) => {
    if (msg.file_status === "viewed" || msg.sender_id === user?.id) return;
    base44.entities.ChatMessage.update(msg.id, { file_status: "viewed" }).catch(() => {});
  }, [user]);

  // Drag & drop
  const handleDragOver = (e) => { e.preventDefault(); setDragging(true); };
  const handleDragLeave = (e) => { e.preventDefault(); setDragging(false); };
  const handleDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) handleFileUpload(files);
  };

  // Meeting handlers
  const handleJoinMeeting = useCallback((msg) => {
    setActiveMeeting({
      id: msg.meeting_id,
      title: msg.meeting_title,
      type: msg.meeting_type,
      jitsi_room: msg.meeting_jitsi_room,
      start_time: null,
    });
  }, []);

  const handleEndMeeting = async () => {
    if (activeMeeting?.id) {
      try {
        const endTime = new Date().toISOString();
        const start = activeMeeting.start_time ? new Date(activeMeeting.start_time).getTime() : Date.now();
        const duration = Math.max(1, Math.round((Date.now() - start) / 60000));
        await base44.entities.Meeting.update(activeMeeting.id, {
          status: "completed",
          end_time: endTime,
          duration_minutes: duration,
        });
        toast.success(`Reunião terminada (${duration} min).`);
      } catch {
        // Meeting may not belong to this user — silent
      }
    }
    setActiveMeeting(null);
  };

  const handleKeyDown = (e) => {
    if (mentionCtx && mentionSuggestions.length > 0) {
      if (e.key === "ArrowDown") { e.preventDefault(); setMentionIdx(i => (i + 1) % mentionSuggestions.length); return; }
      if (e.key === "ArrowUp") { e.preventDefault(); setMentionIdx(i => (i - 1 + mentionSuggestions.length) % mentionSuggestions.length); return; }
      if (e.key === "Enter" || e.key === "Tab") { e.preventDefault(); applyMention(mentionSuggestions[mentionIdx]); return; }
      if (e.key === "Escape") { setMentionCtx(null); return; }
    }
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); }
  };

  const handleChange = (e) => {
    const val = e.target.value;
    setInput(val);
    const cursor = e.target.selectionStart;
    const ctx = getMentionContext(val, cursor);
    setMentionCtx(ctx);
    setMentionIdx(0);
  };

  const applyMention = (suggestion) => {
    if (!suggestion || !mentionCtx) { setMentionCtx(null); return; }
    const insert = `@${suggestion.firstName} `;
    const newVal = input.slice(0, mentionCtx.start) + insert + input.slice(mentionCtx.start + mentionCtx.query.length + 1);
    setInput(newVal);
    setMentionCtx(null);
    setMentionIdx(0);
    setTimeout(() => inputRef.current?.focus(), 0);
  };

  const mentionSuggestions = mentionCtx
    ? mentionable.filter(u => u.firstName && u.firstName.toLowerCase().startsWith(mentionCtx.query.toLowerCase())).slice(0, 6)
    : [];

  // Meeting room full screen
  if (activeMeeting) {
    return <MeetingRoom meeting={activeMeeting} userName={user?.full_name} onEnd={handleEndMeeting} />;
  }

  return (
    <>
      {/* Floating button */}
      {!open && (
        <button onClick={handleOpen} className="fixed bottom-6 right-6 z-50 w-14 h-14 bg-blue-600 hover:bg-blue-700 rounded-full shadow-2xl flex items-center justify-center transition-all hover:scale-110" title="Chat MECTS">
          <MessageCircle className="w-6 h-6 text-white" />
          {unread > 0 && <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 rounded-full text-white text-xs flex items-center justify-center font-bold">{unread > 9 ? "9+" : unread}</span>}
        </button>
      )}

      {/* Chat window */}
      {open && (
        <div className={cn("fixed bottom-6 right-6 z-50 w-80 sm:w-96 rounded-2xl shadow-2xl border border-slate-700 flex flex-col overflow-hidden transition-all duration-300", minimized ? "h-14" : "h-[560px]", "bg-slate-900")}>
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 bg-slate-800 border-b border-slate-700 flex-shrink-0">
            <div className="flex items-center gap-2">
              <MessageCircle className="w-4 h-4 text-blue-400" />
              <span className="text-sm font-semibold text-white">Chat MECTS</span>
              <span className="text-xs bg-blue-600 text-white rounded-full px-2 py-0.5">{room}</span>
            </div>
            <div className="flex items-center gap-0.5">
              <button onClick={() => setMeetingDialogOpen(true)} title="Reuniões" className="p-1.5 rounded-lg hover:bg-slate-700 text-slate-400 hover:text-white transition-colors">
                <Video className="w-3.5 h-3.5" />
              </button>
              <button onClick={() => { setMinimized(m => !m); setUnread(0); }} className="p-1.5 rounded-lg hover:bg-slate-700 text-slate-400 hover:text-white transition-colors">
                {minimized ? <Maximize2 className="w-3.5 h-3.5" /> : <Minimize2 className="w-3.5 h-3.5" />}
              </button>
              <button onClick={() => setOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-700 text-slate-400 hover:text-white transition-colors">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {!minimized && (
            <>
              {/* Room tabs */}
              <div className="flex gap-1 px-3 py-2 border-b border-slate-700/50 flex-shrink-0" style={{ background: "rgba(15,23,42,0.9)" }}>
                {ROOMS.map(r => (
                  <button key={r.key} onClick={() => setRoom(r.key)} className={cn("px-2.5 py-1 rounded-lg text-xs font-medium transition-all", room === r.key ? "bg-blue-600 text-white" : "text-slate-400 hover:text-white hover:bg-slate-700")}>
                    {r.label}
                  </button>
                ))}
              </div>

              {/* Messages with drag & drop */}
              <div
                ref={scrollRef}
                onScroll={handleScroll}
                className="flex-1 overflow-y-auto px-3 py-3 space-y-3 relative"
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
              >
                {/* Drag overlay */}
                {dragging && (
                  <div className="absolute inset-0 z-10 bg-blue-600/20 border-2 border-dashed border-blue-400 rounded-xl flex items-center justify-center pointer-events-none">
                    <div className="text-center">
                      <Paperclip className="w-8 h-8 text-blue-400 mx-auto mb-2" />
                      <p className="text-blue-400 font-medium text-sm">Largar ficheiros para enviar</p>
                    </div>
                  </div>
                )}

                {messages.length === 0 && (
                  <div className="text-center py-8">
                    <Users className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                    <p className="text-xs text-slate-500">Nenhuma mensagem nesta sala.<br />Seja o primeiro a escrever!</p>
                  </div>
                )}
                {messages.map((msg, i) => (
                  <MessageBubble
                    key={msg.id || i}
                    msg={msg}
                    isMe={msg.sender_id === user?.id}
                    user={user}
                    isMentionToMe={isMentioned(msg.content, user)}
                    onJoinMeeting={handleJoinMeeting}
                    onViewFile={handleViewFile}
                    sendStatus={msg.sender_id === user?.id ? msg._status : undefined}
                  />
                ))}

                {/* Uploading indicators */}
                {uploadingFiles.map(f => (
                  <div key={f.id} className="flex gap-2 flex-row-reverse">
                    <div className="w-7 h-7 rounded-full bg-slate-600 flex items-center justify-center text-white text-xs font-bold flex-shrink-0 mt-0.5">U</div>
                    <div className="max-w-[75%]">
                      <div className="rounded-2xl px-3 py-2 bg-blue-600/50 rounded-tr-sm">
                        <div className="flex items-center gap-2">
                          <Loader2 className="w-3.5 h-3.5 text-white animate-spin" />
                          <span className="text-xs text-white truncate">{f.name}</span>
                        </div>
                        <div className="mt-1.5 w-full h-1 bg-white/20 rounded-full overflow-hidden">
                          <div className="h-full bg-white/60 animate-pulse" style={{ width: "60%" }} />
                        </div>
                        <p className="text-[10px] text-blue-200 mt-0.5">A carregar... {formatFileSize(f.size)}</p>
                      </div>
                    </div>
                  </div>
                ))}

                {showNewMsg && !isAtBottom && (
                  <div className="sticky bottom-2 flex justify-center pointer-events-none z-10">
                    <button
                      onClick={() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); setShowNewMsg(false); setIsAtBottom(true); }}
                      className="bg-blue-600 text-white text-xs px-3 py-1.5 rounded-full shadow-lg flex items-center gap-1 pointer-events-auto"
                    >
                      Nova mensagem ↓
                    </button>
                  </div>
                )}
                <div ref={bottomRef} />
              </div>

              {/* Input */}
              <div className="px-3 py-3 border-t border-slate-700 bg-slate-800 flex-shrink-0 relative">
                {!user ? (
                  <p className="text-xs text-slate-400 text-center">A carregar utilizador...</p>
                ) : (
                  <div className="flex gap-2 items-center">
                    <input ref={fileInputRef} type="file" multiple className="hidden" onChange={(e) => { const files = Array.from(e.target.files); if (files.length > 0) handleFileUpload(files); e.target.value = ""; }} />
                    <div className="flex-1 relative">
                      {mentionCtx && mentionSuggestions.length > 0 && (
                        <MentionSuggestions suggestions={mentionSuggestions} activeIndex={mentionIdx} onSelect={applyMention} onHover={setMentionIdx} />
                      )}
                      <Input ref={inputRef} value={input} onChange={handleChange} onKeyDown={handleKeyDown} placeholder="Mensagem... (@ mencionar)" className="flex-1 text-sm bg-slate-700 border-slate-600 text-white placeholder:text-slate-400 h-9 pr-9" maxLength={500} />
                      <button onClick={() => fileInputRef.current?.click()} title="Anexar ficheiro" className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white p-0.5">
                        <Paperclip className="w-4 h-4" />
                      </button>
                    </div>
                    <Button onClick={() => setMeetingDialogOpen(true)} size="icon" variant="ghost" className="h-9 w-9 text-amber-400 hover:bg-slate-700 hover:text-amber-300 flex-shrink-0" title="Reunião de áudio">
                      <Phone className="w-4 h-4" />
                    </Button>
                    <Button onClick={() => setMeetingDialogOpen(true)} size="icon" variant="ghost" className="h-9 w-9 text-blue-400 hover:bg-slate-700 hover:text-blue-300 flex-shrink-0" title="Reunião de vídeo">
                      <Video className="w-4 h-4" />
                    </Button>
                    <Button onClick={handleSend} disabled={!input.trim() || sending} size="icon" className="h-9 w-9 bg-blue-600 hover:bg-blue-700 flex-shrink-0">
                      <Send className="w-4 h-4" />
                    </Button>
                  </div>
                )}
                {mentionable.length > 0 && (
                  <p className="text-[10px] text-slate-500 mt-1.5 flex items-center gap-1">
                    <AtSign className="w-3 h-3" /> Escreva @ para mencionar ({mentionable.length} utilizadores)
                  </p>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* Meeting dialog */}
      <MeetingDialog
        open={meetingDialogOpen}
        onClose={() => setMeetingDialogOpen(false)}
        user={user}
        room={room}
        onMeetingCreated={(meeting) => {
          setActiveMeeting(meeting);
          setMeetingDialogOpen(false);
        }}
      />
    </>
  );
}