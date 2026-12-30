import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import {
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  ArrowRight,
  ShieldCheck,
  LoaderCircle,
} from "lucide-react";

import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { safeReturnTo } from "@/lib/authReturnTo";
import { useTranslation } from "@/lib/i18n";
import { useAuth } from "@/lib/AuthContext";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import MicrosoftButton from "@/components/auth/MicrosoftButton";
import LoginTechOverlay from "@/components/auth/LoginTechOverlay";
const LOGO_URL =
  "https://media.base44.com/images/public/6996fba6fde677717ea5bea4/611ef03f8_MECTS1.jpg";

const LOGIN_BG_URL =
  "https://base44.app/api/apps/6996fba6fde677717ea5bea4/files/mp/public/6996fba6fde677717ea5bea4/0674d4b4a_login-bg.jpeg";

export default function Login() {
  const reducedMotion = useReducedMotion();
  const { t } = useTranslation();
  const { isAuthenticated } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const returnTo = safeReturnTo(
    new URLSearchParams(window.location.search).get("returnTo")
  );

  // Utilizadores já autenticados são encaminhados para o sistema, evitando
  // reabrir o ecrã de OTP desnecessariamente.
  useEffect(() => {
    if (isAuthenticated) window.location.href = returnTo;
  }, [isAuthenticated, returnTo]);

  const handleLogin = async (event) => {
    event.preventDefault();
    if (loading) return;
    setError("");
    setNotice("");
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !password) {
      setError(t("login.error_empty"));
      return;
    }
    setLoading(true);
    try {
      // Mantém o método de autenticação Base44 existente.
      await base44.auth.loginViaEmailPassword(normalizedEmail, password);
      window.location.href = returnTo;
    } catch (err) {
      console.error("SIGMA login error:", err);
      const message = String(
        err?.message || err?.response?.data?.message || ""
      ).toLowerCase();
      if (
        message.includes("invalid") ||
        message.includes("incorrect") ||
        message.includes("password") ||
        message.includes("credentials")
      ) {
        setError(t("login.error_invalid"));
      } else if (
        message.includes("not recognized") ||
        message.includes("not found") ||
        message.includes("user")
      ) {
        setError(t("login.error_unknown"));
      } else {
        setError(t("login.error_generic"));
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <main
      className="relative min-h-screen overflow-hidden bg-[#050b16] text-white"
      style={{
        backgroundImage: `url("${LOGIN_BG_URL}")`,
        backgroundSize: "cover",
        backgroundPosition: "center center",
        backgroundAttachment: "fixed",
        backgroundRepeat: "no-repeat",
      }}
    >
      <div className="absolute inset-0 bg-gradient-to-b from-[#050b16]/75 via-[#050b16]/40 to-[#050b16]/85" />
      <div className="absolute inset-0 bg-gradient-to-r from-transparent via-transparent to-[#050b16]/80" />

      {/* Camada de animação tecnológica — transparente, não toca no fundo nem nos elementos */}
      <LoginTechOverlay />

      <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-[1440px] flex-col px-5 py-5 sm:px-8 lg:px-12">
        {/* Cabeçalho */}
        <header className="flex items-center justify-end gap-4">
          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-2 rounded-full border border-cyan-300/20 bg-cyan-300/5 px-4 py-2 text-xs text-cyan-100/80 sm:flex">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-50" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
              </span>
              {t("login.platform_badge")}
            </div>
            <LanguageSwitcher />
          </div>
        </header>

        {/* Conteúdo principal */}
        <section className="flex flex-1 items-center justify-end py-10 pr-5 sm:pr-8 lg:py-14 lg:pr-6 xl:pr-10">
          {/* Cartão de login */}
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: 22 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.1 }}
            className="ml-auto w-full max-w-xs"
          >
            <div className="rounded-3xl border border-white/15 bg-slate-950/25 p-4 shadow-2xl shadow-blue-950/30 backdrop-blur-md sm:p-6">
              <div className="mb-5">
                <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-2xl border border-blue-300/20 bg-gradient-to-br from-blue-500/20 to-cyan-400/10 text-cyan-300">
                  <LockKeyhole size={19} />
                </div>
                <h2 className="text-xl font-bold tracking-tight">{t("login.signin_title")}</h2>
                <p className="mt-1.5 text-sm leading-5 text-slate-400">{t("login.signin_subtitle")}</p>
              </div>

              {error && (
                <div
                  role="alert"
                  className="mb-5 rounded-xl border border-red-400/25 bg-red-500/10 px-4 py-3 text-sm leading-6 text-red-200"
                >
                  {error}
                </div>
              )}
              {notice && (
                <div
                  role="status"
                  className="mb-5 rounded-xl border border-emerald-400/25 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200"
                >
                  {notice}
                </div>
              )}

              <form onSubmit={handleLogin} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="sigma-email" className="text-sm text-slate-200">
                    {t("login.email_label")}
                  </Label>
                  <div className="relative">
                    <Mail size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
                    <Input
                      id="sigma-email"
                      name="email"
                      type="email"
                      autoComplete="username"
                      placeholder={t("login.email_placeholder")}
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      required
                      disabled={loading}
                      className="h-11 rounded-xl border-white/10 bg-white/[0.04] pl-11 text-white placeholder:text-slate-600 focus-visible:border-cyan-400/60 focus-visible:ring-cyan-400/30 focus-visible:shadow-[0_0_18px_-2px_rgba(34,211,238,0.35)]"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="sigma-password" className="text-sm text-slate-200">
                    {t("login.password_label")}
                  </Label>
                  <div className="relative">
                    <LockKeyhole size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
                    <Input
                      id="sigma-password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      placeholder={t("login.password_placeholder")}
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      required
                      disabled={loading}
                      className="h-11 rounded-xl border-white/10 bg-white/[0.04] pl-11 pr-12 text-white placeholder:text-slate-600 focus-visible:border-cyan-400/60 focus-visible:ring-cyan-400/30 focus-visible:shadow-[0_0_18px_-2px_rgba(34,211,238,0.35)]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((current) => !current)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-500 transition-colors hover:text-cyan-300"
                      aria-label={showPassword ? t("login.hide_password") : t("login.show_password")}
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-3">
                  <Link
                    to="/forgot-password"
                    className="inline-flex items-center gap-1 text-xs font-medium text-cyan-300/80 transition-colors hover:text-cyan-200"
                  >
                    {t("login.forgot")}
                  </Link>
                </div>

                <Button
                  type="submit"
                  disabled={loading}
                  className="sigma-btn-glow h-12 w-full rounded-xl bg-gradient-to-r from-blue-600 to-blue-500 font-semibold text-white shadow-lg shadow-blue-950/40 transition-all hover:from-blue-500 hover:to-cyan-500 disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {loading ? (
                    <>
                      <LoaderCircle size={18} className="mr-2 animate-spin" />
                      {t("login.loading")}
                    </>
                  ) : (
                    <>
                      {t("login.submit")}
                      <ArrowRight size={18} className="ml-2" />
                    </>
                  )}
                </Button>
              </form>

              <div className="my-5 flex items-center gap-3 text-[11px] text-slate-500">
                <span className="h-px flex-1 bg-white/10" />
                {t("auth.or_continue_with")}
                <span className="h-px flex-1 bg-white/10" />
              </div>

              <MicrosoftButton returnTo={returnTo} />
            </div>

            <div className="mt-5 flex justify-center">
              <span className="inline-flex items-center gap-2 rounded-full border border-cyan-300/20 bg-cyan-300/5 px-4 py-2 text-xs font-medium text-cyan-100">
                <ShieldCheck size={15} />
                {t("login.secure_access")}
              </span>
            </div>
          </motion.div>
        </section>

        {/* Rodapé em três colunas */}
        <footer className="grid grid-cols-1 items-center gap-3 border-t border-white/[0.07] py-5 text-center text-[11px] text-slate-500 sm:grid-cols-3 sm:text-left">
          <span>{t("login.copyright", { year: new Date().getFullYear() })}</span>
          <div className="flex items-center justify-center gap-2">
            <img src={LOGO_URL} alt="MECTS" className="h-5 w-5 rounded object-contain" />
            <span className="font-bold tracking-[0.22em] text-slate-300">MECTS</span>
          </div>
          <span className="sm:text-right">{t("login.footer_innovation")}</span>
        </footer>
      </div>
    </main>
  );
}