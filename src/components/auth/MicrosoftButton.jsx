import React, { useState } from "react";
import { loginWithSocial } from "@/lib/authMfa";
import { useTranslation } from "@/lib/i18n";
import { LoaderCircle } from "lucide-react";

function MicrosoftLogo({ className = "h-4 w-4" }) {
  return (
    <svg viewBox="0 0 23 23" className={className} aria-hidden="true">
      <rect x="1" y="1" width="10" height="10" fill="#F25022" />
      <rect x="12" y="1" width="10" height="10" fill="#7FBA00" />
      <rect x="1" y="12" width="10" height="10" fill="#00A4EF" />
      <rect x="12" y="12" width="10" height="10" fill="#FFB900" />
    </svg>
  );
}

export default function MicrosoftButton({ returnTo, className = "" }) {
  const { t } = useTranslation();
  const [loading, setLoading] = useState(false);

  const handleClick = async (event) => {
    event.preventDefault();
    if (loading) return;
    setLoading(true);
    try {
      await loginWithSocial("microsoft", returnTo);
    } catch (err) {
      console.error("Microsoft sign-in error:", err);
      setLoading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={loading}
      className={
        "flex h-11 w-full items-center justify-center gap-3 rounded-xl border border-white/10 bg-white/[0.06] text-sm font-medium text-slate-100 transition-colors hover:bg-white/[0.1] disabled:cursor-not-allowed disabled:opacity-60 " +
        className
      }
    >
      {loading ? (
        <LoaderCircle size={18} className="animate-spin" />
      ) : (
        <MicrosoftLogo className="h-4 w-4" />
      )}
      {t("auth.continue_microsoft")}
    </button>
  );
}