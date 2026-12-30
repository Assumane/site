import { cn } from "@/lib/utils";
import { AtSign } from "lucide-react";

export default function MentionSuggestions({ suggestions, activeIndex, onSelect, onHover }) {
  if (!suggestions || suggestions.length === 0) return null;
  return (
    <div className="absolute bottom-full left-0 right-0 mb-1 bg-slate-800 border border-slate-600 rounded-lg shadow-2xl overflow-hidden max-h-48 overflow-y-auto z-50">
      {suggestions.map((s, i) => (
        <button
          key={s.id || s.label}
          onMouseDown={(e) => { e.preventDefault(); onSelect(s); }}
          onMouseEnter={() => onHover && onHover(i)}
          className={cn(
            "w-full flex items-center gap-2 px-3 py-2 text-left text-sm transition-colors",
            i === activeIndex ? "bg-blue-600 text-white" : "text-slate-200 hover:bg-slate-700"
          )}
        >
          <div className="w-6 h-6 rounded-full bg-slate-600 flex items-center justify-center text-xs font-bold text-white flex-shrink-0">
            {(s.label || "?")[0].toUpperCase()}
          </div>
          <span className="truncate">{s.label}</span>
          {s.role && (
            <span className="ml-auto text-[10px] uppercase text-slate-400">{s.role}</span>
          )}
          <AtSign className="w-3 h-3 opacity-50" />
        </button>
      ))}
    </div>
  );
}