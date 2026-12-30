import React from "react";
import { useTranslation } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Check, Globe } from "lucide-react";
import { toast } from "sonner";

// Global language selector: 🇲🇿 Português / 🇬🇧 English
// Switch is instant, preserves session, no reload.
export default function LanguageSwitcher({ className }) {
  const { lang, setLang, t } = useTranslation();

  const handleSet = (next) => {
    if (next === lang) return;
    setLang(next);
    try {
      toast.success(t("lang.changed"));
    } catch (_) {
      /* toaster may be absent on some surfaces */
    }
  };

  const options = [
    { code: "pt", flag: "🇲🇿", label: t("lang.pt") },
    { code: "en", flag: "🇬🇧", label: t("lang.en") },
  ];
  const current = options.find((o) => o.code === lang) || options[0];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={t("lang.label")}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-white/10 transition-colors whitespace-nowrap",
            className
          )}
        >
          <Globe className="w-3.5 h-3.5 text-slate-300" />
          <span className="text-base leading-none">{current.flag}</span>
          <span className="hidden sm:inline">{current.label}</span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        {options.map((opt) => (
          <DropdownMenuItem
            key={opt.code}
            onClick={() => handleSet(opt.code)}
            className="flex items-center justify-between"
          >
            <span className="flex items-center gap-2">
              <span className="text-base leading-none">{opt.flag}</span>
              <span className="text-sm">{opt.label}</span>
            </span>
            {opt.code === lang && <Check className="w-4 h-4 text-blue-500" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}