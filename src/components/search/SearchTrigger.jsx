import { useState, useEffect } from "react";
import { Search } from "lucide-react";
import GlobalSearch from "./GlobalSearch";
import { useTranslation } from "@/lib/i18n";

export default function SearchTrigger() {
  const [open, setOpen] = useState(false);
  const { t } = useTranslation();

  useEffect(() => {
    const handler = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(o => !o);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-slate-300 hover:text-white transition-colors text-sm"
        title={t("search.trigger_title")}
      >
        <Search className="w-4 h-4" />
        <span className="hidden sm:inline">{t("search.button_label")}</span>
        <kbd className="hidden md:inline text-xs text-slate-400 border border-white/15 rounded px-1 py-0.5">Ctrl+K</kbd>
      </button>
      {open && <GlobalSearch onClose={() => setOpen(false)} />}
    </>
  );
}