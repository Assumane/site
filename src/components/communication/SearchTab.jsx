import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Search, MessageSquare, Users, Video, FileText, Loader2, Hash } from "lucide-react";

export default function SearchTab({ user }) {
  const [query, setQuery] = useState("");
  const trimmed = query.trim().toLowerCase();

  const { data: messages = [] } = useQuery({ queryKey: ["searchMessages"], queryFn: () => base44.entities.ChatMessage.list("-created_date", 200), enabled: trimmed.length >= 2 });
  const { data: users = [] } = useQuery({ queryKey: ["searchUsers"], queryFn: () => base44.entities.User.list(), enabled: trimmed.length >= 2 });
  const { data: meetings = [] } = useQuery({ queryKey: ["searchMeetings"], queryFn: () => base44.entities.Meeting.list("-start_time"), enabled: trimmed.length >= 2 });
  const { data: files = [] } = useQuery({ queryKey: ["searchFiles"], queryFn: () => base44.entities.ChatMessage.filter({ message_type: "file" }, "-created_date", 100), enabled: trimmed.length >= 2 });

  const msgResults = trimmed.length >= 2 ? messages.filter(m => m.content?.toLowerCase().includes(trimmed)).slice(0, 10) : [];
  const userResults = trimmed.length >= 2 ? users.filter(u => u.full_name?.toLowerCase().includes(trimmed) || u.email?.toLowerCase().includes(trimmed)).slice(0, 10) : [];
  const meetingResults = trimmed.length >= 2 ? meetings.filter(m => m.title?.toLowerCase().includes(trimmed)).slice(0, 10) : [];
  const fileResults = trimmed.length >= 2 ? files.filter(f => f.file_name?.toLowerCase().includes(trimmed)).slice(0, 10) : [];
  const totalResults = msgResults.length + userResults.length + meetingResults.length + fileResults.length;

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <Input value={query} onChange={e => setQuery(e.target.value)} placeholder="Pesquisar mensagens, utilizadores, reuniões, ficheiros..." className="pl-9" autoFocus />
      </div>
      {query.length < 2 ? (
        <p className="text-center text-slate-400 py-10">Digite pelo menos 2 caracteres para pesquisar.</p>
      ) : totalResults === 0 ? (
        <p className="text-center text-slate-400 py-10">Nenhum resultado encontrado para "{query}".</p>
      ) : (
        <div className="space-y-4">
          {msgResults.length > 0 && (
            <div>
              <p className="text-sm font-semibold text-slate-700 mb-2 flex items-center gap-1.5"><MessageSquare className="w-4 h-4 text-blue-600" />Mensagens ({msgResults.length})</p>
              <div className="space-y-1">
                {msgResults.map(m => (
                  <div key={m.id} className="bg-white rounded-lg border border-slate-200 p-3 text-sm">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="text-xs font-semibold text-slate-700">{m.sender_name}</span>
                      <Badge className="text-xs bg-slate-100 text-slate-500 flex items-center gap-0.5"><Hash className="w-2.5 h-2.5" />{m.room}</Badge>
                    </div>
                    <p className="text-slate-600">{m.content}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
          {userResults.length > 0 && (
            <div>
              <p className="text-sm font-semibold text-slate-700 mb-2 flex items-center gap-1.5"><Users className="w-4 h-4 text-green-600" />Utilizadores ({userResults.length})</p>
              <div className="space-y-1">
                {userResults.map(u => (
                  <div key={u.id} className="bg-white rounded-lg border border-slate-200 p-3 text-sm flex items-center gap-2">
                    <span className="font-medium text-slate-800">{u.full_name}</span>
                    <span className="text-xs text-slate-500">{u.email}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
          {meetingResults.length > 0 && (
            <div>
              <p className="text-sm font-semibold text-slate-700 mb-2 flex items-center gap-1.5"><Video className="w-4 h-4 text-purple-600" />Reuniões ({meetingResults.length})</p>
              <div className="space-y-1">
                {meetingResults.map(m => (
                  <div key={m.id} className="bg-white rounded-lg border border-slate-200 p-3 text-sm">
                    <span className="font-medium text-slate-800">{m.title}</span>
                    <span className="text-xs text-slate-500 ml-2">{m.start_time ? new Date(m.start_time).toLocaleDateString("pt-PT") : "—"}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
          {fileResults.length > 0 && (
            <div>
              <p className="text-sm font-semibold text-slate-700 mb-2 flex items-center gap-1.5"><FileText className="w-4 h-4 text-amber-600" />Ficheiros ({fileResults.length})</p>
              <div className="space-y-1">
                {fileResults.map(f => (
                  <a key={f.id} href={f.file_url} target="_blank" rel="noreferrer" className="bg-white rounded-lg border border-slate-200 p-3 text-sm flex items-center gap-2 hover:bg-slate-50 block">
                    <FileText className="w-4 h-4 text-amber-600" />
                    <span className="font-medium text-slate-800">{f.file_name}</span>
                    <span className="text-xs text-slate-500">· {f.sender_name}</span>
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}