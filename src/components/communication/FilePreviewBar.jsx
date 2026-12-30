import { FileText, Image, Video, FileSpreadsheet, File, X, RefreshCw, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

function formatSize(bytes) {
  if (!bytes) return "—";
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / 1024 / 1024).toFixed(2) + " MB";
}

function getIcon(file) {
  const type = file?.type || "";
  const ext = file?.name?.split(".").pop()?.toLowerCase() || "";
  if (type.startsWith("image/")) return Image;
  if (type.startsWith("video/")) return Video;
  if (["pdf"].includes(ext)) return FileText;
  if (["xls", "xlsx", "csv"].includes(ext)) return FileSpreadsheet;
  if (["doc", "docx"].includes(ext)) return FileText;
  return File;
}

export default function FilePreviewBar({ pendingFile, onRetry, onRemove }) {
  if (!pendingFile) return null;
  const Icon = getIcon(pendingFile.file);
  const { status, file } = pendingFile;

  return (
    <div className="px-4 py-2 bg-slate-50 border-t border-slate-200">
      <div className="flex items-center gap-3 bg-white rounded-lg border border-slate-200 p-2.5">
        <div className="w-9 h-9 rounded-lg bg-blue-50 flex items-center justify-center flex-shrink-0">
          <Icon className="w-4 h-4 text-blue-600" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-slate-800 truncate">{file.name}</p>
          <p className="text-xs text-slate-500">{formatSize(file.size)}</p>
          {status === "uploading" && (
            <div className="flex items-center gap-1.5 mt-1">
              <Loader2 className="w-3 h-3 animate-spin text-blue-600" />
              <span className="text-xs text-blue-600">A carregar ficheiro...</span>
            </div>
          )}
          {status === "done" && (
            <div className="flex items-center gap-1 mt-1">
              <CheckCircle2 className="w-3 h-3 text-green-600" />
              <span className="text-xs text-green-600">Carregado com sucesso</span>
            </div>
          )}
          {status === "error" && (
            <div className="flex items-center gap-1 mt-1">
              <AlertCircle className="w-3 h-3 text-red-600" />
              <span className="text-xs text-red-600">Não foi possível carregar o ficheiro</span>
            </div>
          )}
        </div>
        {status === "error" && (
          <Button type="button" variant="ghost" size="sm" onClick={onRetry} className="text-blue-600 hover:text-blue-800 text-xs">
            <RefreshCw className="w-3.5 h-3.5 mr-1" />Tentar novamente
          </Button>
        )}
        <button type="button" onClick={onRemove} className="p-1 rounded text-slate-400 hover:text-red-500 hover:bg-red-50">
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}