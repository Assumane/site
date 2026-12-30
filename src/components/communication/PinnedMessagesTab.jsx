import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Pin, Loader2, Hash } from "lucide-react";
import { toast } from "sonner";

export default function PinnedMessagesTab({ user }) {
  const queryClient = useQueryClient();
  const { data: messages = [], isLoading } = useQuery({
    queryKey: ["pinnedMessages"],
    queryFn: () => base44.entities.ChatMessage.filter({ pinned: true }, "-created_date", 50),
  });

  const unpin = useMutation({
    mutationFn: (id) => base44.entities.ChatMessage.update(id, { pinned: false, pinned_by: "" }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["pinnedMessages"] }); toast.success("Mensagem desafixada!"); },
  });

  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-600">Mensagens fixadas em todos os canais</p>
      {isLoading ? (
        <div className="flex justify-center py-10"><Loader2 className="w-6 h-6 animate-spin text-blue-400" /></div>
      ) : messages.length === 0 ? (
        <div className="text-center py-10 text-slate-400">
          <Pin className="w-12 h-12 mx-auto mb-2 opacity-50" />
          <p>Sem mensagens fixadas</p>
        </div>
      ) : messages.map(msg => (
        <div key={msg.id} className="bg-white rounded-xl border border-amber-200 p-4">
          <div className="flex items-center gap-2 mb-1">
            <Pin className="w-4 h-4 text-amber-500" />
            <span className="text-xs font-semibold text-slate-700">{msg.sender_name}</span>
            <span className="text-xs text-slate-400 flex items-center gap-0.5"><Hash className="w-3 h-3" />{msg.room}</span>
          </div>
          {msg.reply_to && <p className="text-xs text-slate-400 mb-1">Em resposta a {msg.reply_to_sender}</p>}
          <p className="text-sm text-slate-800">{msg.content}</p>
          {msg.file_url && <a href={msg.file_url} target="_blank" rel="noreferrer" className="text-xs text-blue-600 underline mt-1 block">{msg.file_name || "Ficheiro"}</a>}
          {user?.role === "admin" && <button onClick={() => unpin.mutate(msg.id)} className="text-xs text-red-500 hover:text-red-700 mt-2">Desafixar</button>}
        </div>
      ))}
    </div>
  );
}