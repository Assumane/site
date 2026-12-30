/**
 * Utilitários para manipulação de ficheiros no chat.
 */

export function formatFileSize(bytes) {
  if (!bytes || bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
}

export function getFileExtension(filename) {
  if (!filename) return "";
  const parts = filename.split(".");
  if (parts.length < 2) return "";
  return parts.pop().toLowerCase();
}

export function getPreviewType(msg) {
  const ext = msg?.file_extension || getFileExtension(msg?.file_name);
  const type = msg?.file_type || "";
  if (type.startsWith("image/") || ["jpg", "jpeg", "png", "gif", "bmp", "svg", "webp"].includes(ext)) return "image";
  if (type.startsWith("video/") || ["mp4", "webm", "ogg", "mov", "mkv", "avi", "wmv"].includes(ext)) return "video";
  if (type.startsWith("audio/") || ["mp3", "wav", "aac", "ogg", "m4a"].includes(ext)) return "audio";
  if (ext === "pdf" || type === "application/pdf") return "pdf";
  return null;
}

export function getFileCategory(msg) {
  const ext = msg?.file_extension || getFileExtension(msg?.file_name);
  const type = msg?.file_type || "";
  if (type.startsWith("image/")) return "image";
  if (type.startsWith("video/")) return "video";
  if (type.startsWith("audio/")) return "audio";
  if (["pdf"].includes(ext)) return "pdf";
  if (["doc", "docx"].includes(ext)) return "document";
  if (["xls", "xlsx", "csv"].includes(ext)) return "spreadsheet";
  if (["ppt", "pptx"].includes(ext)) return "presentation";
  if (["txt"].includes(ext)) return "text";
  if (["zip", "rar", "7z"].includes(ext)) return "archive";
  if (["exe", "msi"].includes(ext)) return "executable";
  return "file";
}

export function formatDuration(seconds) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${m}:${String(s).padStart(2, "0")}`;
}

/**
 * Aceita todos os formatos sem restrição.
 */
export const ACCEPTED_FORMATS = "*/*";