import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { FileText, Image, FileSpreadsheet, File, Download, Loader2, Hash } from "lucide-react";
import { Badge } from "@/components/ui/badge";

function getFileIcon(fileType, fileName) {
  const ext = (fileName || "").split(".").pop()?.toLowerCase();
  if (fileType?.startsWith("image/") || ["png", "jpg", "jpeg", "gif", "webp"].includes(ext)) return Image;
  if (["xls", "xlsx", "csv"].includes(ext)) return FileSpreadsheet;
  if (["pdf"].includes(ext)) return FileText;
  return File;
}

function formatSize(bytes) {
  if (!bytes) return "—";
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / 1024 / 1024).toFixed(2) + " MB";
}

export default function FilesTab({ user }) {
  const { data: messages = [], isLoading } = useQuery({
    queryKey: ["fileMessages"],
    queryFn: () => base44.entities.ChatMessage.filter({ message_type: "file" }, "-created_date", 100),
  });

  const files = messages.filter(m => m.file_url);

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">Ficheiros partilhados em todos os canais e conversas</p>
      {isLoading ? (
        <div className="flex justify-center py-10"><Loader2 className="w-6 h-6 animate-spin text-blue-400" /></div>
      ) : files.length === 0 ? (
        <div className="text-center py-10 text-slate-400"><File className="w-12 h-12 mx-auto mb-2 opacity-50" /><p>Sem ficheiros partilhados.</p></div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {files.map(f => {
            const Icon = getFileIcon(f.file_type, f.file_name);
            return (
              <div key={f.id} className="bg-white rounded-xl border border-slate-200 p-4 flex items-start gap-3">
                <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center flex-shrink-0">
                  <Icon className="w-5 h-5 text-blue-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-800 truncate">{f.file_name || "Ficheiro"}</p>
                  <p className="text-xs text-slate-500">{f.sender_name} · {formatSize(f.file_size)}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <Badge className="text-xs bg-slate-100 text-slate-600 flex items-center gap-0.5"><Hash className="w-2.5 h-2.5" />{f.room}</Badge>
                    {f.created_date && <span className="text-xs text-slate-400">{new Date(f.created_date).toLocaleDateString("pt-PT")}</span>}
                  </div>
                  <a href={f.file_url} target="_blank" rel="noreferrer" className="text-xs text-blue-600 hover:text-blue-800 flex items-center gap-1 mt-2">
                    <Download className="w-3 h-3" />Descarregar
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}