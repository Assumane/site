import React, { createContext, useContext, useState, useCallback, useMemo } from "react";
import { translations } from "./translations";

const STORAGE_KEY = "sigma-lang";
export const LANGUAGES = ["pt", "en"];

function getInitialLang() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === "pt" || stored === "en") return stored;
  } catch (_) {
    /* ignore */
  }
  return "pt";
}

const I18nContext = createContext(null);

// Minimal interpolation: replaces {name} tokens in the value.
function interpolate(str, vars) {
  if (!vars || typeof str !== "string") return str;
  return str.replace(/\{(\w+)\}/g, (_, k) => (vars[k] != null ? String(vars[k]) : `{${k}}`));
}

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(getInitialLang);

  const setLang = useCallback((next) => {
    setLangState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch (_) {
      /* ignore */
    }
  }, []);

  // Restore an authenticated user's saved preference (called by Layout on user load).
  const syncFromUser = useCallback((userLang) => {
    if (userLang === "pt" || userLang === "en") {
      setLangState(userLang);
      try {
        localStorage.setItem(STORAGE_KEY, userLang);
      } catch (_) {
        /* ignore */
      }
    }
  }, []);

  const t = useCallback(
    (key, fallbackOrVars, maybeVars) => {
      const fallback = typeof fallbackOrVars === "string" ? fallbackOrVars : undefined;
      const vars = typeof fallbackOrVars === "object" ? fallbackOrVars : maybeVars;
      const dict = translations[lang] || translations.pt;
      const value = dict[key] ?? fallback ?? key;
      return interpolate(value, vars);
    },
    [lang]
  );

  const value = useMemo(() => ({ lang, setLang, syncFromUser, t }), [lang, setLang, syncFromUser, t]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useTranslation() {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    // Fallback so components rendered outside the provider (rare) still work.
    return {
      lang: "pt",
      setLang: () => {},
      syncFromUser: () => {},
      t: (key) => (translations.pt[key] ?? key),
    };
  }
  return ctx;
}