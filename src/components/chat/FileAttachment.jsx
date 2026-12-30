import { useState } from "react";
import { Download, Eye, FileText, FileSpreadsheet, FileVideo, FileAudio, FileArchive, FileCode, File as FileIcon, Check, CheckCheck, Loader2, X } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { formatFileSize, getPreviewType, getFileCategory } from "@/lib/fileUtils";
import { isSafeUrl } from "@/lib/safeUrl";

const CATEGORY_ICONS = {
  image: FileText,
  video: FileVideo,
  audio: FileAudio,
  pdf: FileText,
  document: FileText,
  spreadsheet: FileSpreadsheet,
  presentation: FileText,
  text: FileText,
  archive: FileArchive,
  executable: FileCode,
  file: FileIcon,
};

const STATUS_CONFIG = {
  uploading: { label: "A carregar", icon: Loader2, color: "text-slate-400" },
  sent: { label: "Enviado", icon: Check, color: "text-slate-400" },
  delivered: { label: "Entregue", icon: CheckCheck, color: "text-blue-400" },
  viewed: { label: "Visualizado", icon: CheckCheck, color: "text-emerald-400" },
};

export default function FileAttachment({ msg, isMe, onView }) {
  const [imgOpen, setImgOpen] = useState(false);
  const previewType = getPreviewType(msg);
  const category = getFileCategory(msg);
  const Icon = CATEGORY_ICONS[category] || FileIcon;
  const status = STATUS_CONFIG[msg.file_status] || STATUS_CONFIG.sent;
  const StatusIcon = status.icon;

  const handleDownload = () => {
    if (msg.file_url && isSafeUrl(msg.file_url)) {
      const a = document.createElement("a");
      a.href = msg.file_url;
      a.download = msg.file_name || "ficheiro";
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
    onView?.(msg);
  };

  const handlePreview = () => {
    if (previewType === "image") setImgOpen(true);
    else if (msg.file_url && isSafeUrl(msg.file_url)) window.open(msg.file_url, "_blank", "noopener,noreferrer");
    onView?.(msg);
  };

  return (
    <div className={cn("w-full max-w-[280px]", isMe ? "ml-auto" : "")}>
      {/* Preview */}
      {previewType === "image" && isSafeUrl(msg.file_url) && (
        <button onClick={handlePreview} className="block w-full mb-1.5">
          <img src={msg.file_url} alt={msg.file_name} className="rounded-lg max-h-48 w-full object-cover cursor-pointer hover:opacity-90 transition-opacity" />
        </button>
      )}
      {previewType === "video" && isSafeUrl(msg.file_url) && (
        <video src={msg.file_url} controls className="rounded-lg w-full max-h-48 mb-1.5" />
      )}
      {previewType === "audio" && isSafeUrl(msg.file_url) && (
        <audio src={msg.file_url} controls className="w-full mb-1.5" />
      )}
      {previewType === "pdf" && isSafeUrl(msg.file_url) && (
        <button onClick={handlePreview} className="block w-full mb-1.5">
          <div className="rounded-lg border border-slate-600 bg-slate-800 p-3 flex items-center gap-3 hover:bg-slate-700 transition-colors cursor-pointer">
            <FileText className="w-8 h-8 text-red-400 flex-shrink-0" />
            <div className="text-left flex-1 min-w-0">
              <p className="text-xs text-blue-300 truncate">Clique para abrir PDF</p>
            </div>
            <Eye className="w-4 h-4 text-slate-400" />
          </div>
        </button>
      )}

      {/* File info bar */}
      <div className={cn(
        "rounded-lg px-3 py-2 flex items-center gap-2.5",
        isMe ? "bg-blue-700/40" : "bg-slate-700/50"
      )}>
        <Icon className="w-4 h-4 text-slate-300 flex-shrink-0" />
        <div className="flex-1 min-w-0">
          <p className="text-xs font-medium text-white truncate">{msg.file_name}</p>
          <div className="flex items-center gap-2 text-[10px] text-slate-400">
            <span>{formatFileSize(msg.file_size)}</span>
            <span>·</span>
            <span>{msg.created_date ? format(new Date(msg.created_date), "dd/MM HH:mm") : ""}</span>
            <span>·</span>
            <span className={cn("flex items-center gap-0.5", status.color)}>
              <StatusIcon className={cn("w-2.5 h-2.5", status.icon === Loader2 && "animate-spin")} />
              {status.label}
            </span>
          </div>
        </div>
        <button onClick={handleDownload} className="p-1.5 rounded-lg hover:bg-slate-600/50 text-slate-300 hover:text-white transition-colors flex-shrink-0" title="Download">
          <Download className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Full-size image overlay */}
      {imgOpen && previewType === "image" && isSafeUrl(msg.file_url) && (
        <div className="fixed inset-0 z-[200] bg-black/90 flex items-center justify-center p-4" onClick={() => setImgOpen(false)}>
          <button className="absolute top-4 right-4 text-white/70 hover:text-white p-2" onClick={() => setImgOpen(false)}>
            <X className="w-6 h-6" />
          </button>
          <img src={msg.file_url} alt={msg.file_name} className="max-w-full max-h-full object-contain rounded-lg" />
          <button onClick={handleDownload} className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 text-sm">
            <Download className="w-4 h-4" /> Download
          </button>
        </div>
      )}
    </div>
  );
}