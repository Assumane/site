import React, { useState } from "react";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Mail,
  Lock,
  Loader2,
  AlertCircle,
  ShieldCheck,
  ArrowLeft,
  ArrowUpRight,
  Fingerprint,
  Activity,
  CheckCircle2,
  RefreshCw,
} from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { safeReturnTo } from "@/lib/authReturnTo";
import MicrosoftButton from "@/components/auth/MicrosoftButton";
import { useTranslation } from "@/lib/i18n";

const LOGO_URL =
  "https://media.base44.com/images/public/6996fba6fde677717ea5bea4/611ef03f8_MECTS1.jpg";

export default function Register() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [step, setStep] = useState("register");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);

  const reduceMotion = useReducedMotion();
  const returnTo = safeReturnTo();
  const { t } = useTranslation();

  const loginUrl =
    "/login" +
    (returnTo !== "/"
      ? "?returnTo=" + encodeURIComponent(returnTo)
      : "");

  // Definir palavra-passe: valida o convite e cria a conta com a senha do SIGMA.
  const validatePassword = (value) => {
    if (!value || value.length < 8) return "mínimo de 8 caracteres.";
    if (!/[A-Z]/.test(value)) return "inclua uma letra maiúscula.";
    if (!/[a-z]/.test(value)) return "inclua uma letra minúscula.";
    if (!/[0-9]/.test(value)) return "inclua um número.";
    return "";
  };

  const handleRegister = async (event) => {
    event.preventDefault();

    if (loading) return;

    setError("");
    setNotice("");

    const normalizedEmail = email.trim().toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError("Introduza um endereço de e-mail válido.");
      return;
    }

    const pwdError = validatePassword(password);
    if (pwdError) {
      setError("Palavra-passe inválida: " + pwdError);
      return;
    }

    if (password !== confirmPassword) {
      setError("As palavras-passe não coincidem.");
      return;
    }

    setLoading(true);

    try {
      // Validar o estado do e-mail relativamente ao convite.
      const checkRes = await base44.functions.invoke("checkInvitedEmail", {
        email: normalizedEmail,
      });
      const status = checkRes?.data?.status;

      if (status === "not_found") {
        setError(
          "Este e-mail não tem um convite válido. Apenas utilizadores convidados pelo administrador podem criar conta."
        );
        return;
      }
      if (status === "approved") {
        setError(
          "Esta conta já está registada. Utilize o login ou a recuperação de palavra-passe."
        );
        return;
      }
      if (status === "rejected") {
        setError("O seu acesso foi rejeitado. Contacte o administrador.");
        return;
      }
      if (status === "inactive") {
        setError("Esta conta está suspensa. Contacte o administrador.");
        return;
      }
      if (status !== "invited") {
        setError("Não foi possível validar o convite. Tente novamente.");
        return;
      }

      await base44.auth.register({
        email: normalizedEmail,
        password,
      });

      setEmail(normalizedEmail);
      setStep("verify");
      setNotice(
        "Conta criada. Consulte o seu e-mail para obter o código de verificação."
      );
    } catch (err) {
      setError(
        err?.message ||
          "Não foi possível criar a conta. Verifique os dados e tente novamente."
      );
    } finally {
      setLoading(false);
    }
  };

  // Validação OTP: mantém o método original Base44.
  const handleVerify = async (event) => {
    event.preventDefault();

    if (loading) return;

    setError("");
    setNotice("");
    setLoading(true);

    try {
      const result = await base44.auth.verifyOtp({
        email: email.trim(),
        otpCode: otpCode.trim(),
      });

      if (result?.access_token) {
        base44.auth.setToken(result.access_token);
      }

      // Activar a conta (confirmar o convite do administrador).
      try {
        await base44.functions.invoke("finalizeInvite", {});
      } catch (e) {
        // Não bloqueia o fluxo; o administrador pode aprovar manualmente.
      }

      // Ir para o login para validar o acesso com e-mail + palavra-passe do SIGMA.
      const loginUrl =
        "/login" +
        (returnTo !== "/"
          ? "?returnTo=" + encodeURIComponent(returnTo)
          : "");
      window.location.href = loginUrl;
    } catch (err) {
      setError(
        err?.message ||
          "Não foi possível validar o código. Confirme o código recebido e tente novamente."
      );
    } finally {
      setLoading(false);
    }
  };

  // Reenvio do código OTP.
  const handleResend = async () => {
    if (resending || loading) return;

    setError("");
    setNotice("");
    setResending(true);

    try {
      await base44.auth.resendOtp(email.trim());

      setNotice(
        "Pedido de reenvio efectuado. Verifique a caixa de entrada e a pasta de spam."
      );
    } catch (err) {
      setError(
        err?.message ||
          "Não foi possível reenviar o código. Tente novamente mais tarde."
      );
    } finally {
      setResending(false);
    }
  };

  const particles = [
    { left: "12%", top: "24%", delay: 0 },
    { left: "82%", top: "19%", delay: 1 },
    { left: "72%", top: "76%", delay: 2 },
    { left: "24%", top: "81%", delay: 1.5 },
    { left: "52%", top: "12%", delay: 0.7 },
    { left: "91%", top: "48%", delay: 2.4 },
    { left: "8%", top: "57%", delay: 1.2 },
    { left: "61%", top: "91%", delay: 0.4 },
    { left: "42%", top: "67%", delay: 1.8 },
    { left: "94%", top: "83%", delay: 0.9 },
  ];

  const circuitPaths = [
    "M0 180 H180 V250 H300",
    "M1200 140 H1020 V220 H900",
    "M0 610 H140 V540 H260",
    "M1200 620 H1050 V550 H930",
    "M420 0 V90 H500 V150",
    "M780 800 V700 H700 V640",
  ];

  const circuitNodes = [
    [180, 250],
    [1020, 220],
    [140, 540],
    [1050, 550],
    [500, 150],
    [700, 640],
  ];

  return (
    <main className="relative isolate min-h-screen overflow-hidden bg-[#061329] text-white selection:bg-cyan-400/30">
      {/* FUNDO TECNOLÓGICO SEM LOGÓTIPO */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
      >
        {/* Grelha digital */}
        <div
          className="absolute inset-0 opacity-[0.12]"
          style={{
            backgroundImage:
              "linear-gradient(90deg, rgba(56,189,248,.35) 1px, transparent 1px), linear-gradient(rgba(56,189,248,.25) 1px, transparent 1px)",
            backgroundSize: "72px 72px",
            maskImage:
              "radial-gradient(ellipse at center, black, transparent 78%)",
          }}
        />

        {/* Luz azul animada */}
        <motion.div
          className="absolute -left-32 top-[15%] h-72 w-72 rounded-full bg-blue-600/20 blur-[100px]"
          animate={
            reduceMotion
              ? {}
              : {
                  x: [0, 55, 0],
                  y: [0, 35, 0],
                  opacity: [0.35, 0.7, 0.35],
                }
          }
          transition={{
            duration: 16,
            repeat: Infinity,
            ease: "easeInOut",
          }}
        />

        <motion.div
          className="absolute -right-32 bottom-[10%] h-80 w-80 rounded-full bg-cyan-400/15 blur-[110px]"
          animate={
            reduceMotion
              ? {}
              : {
                  x: [0, -45, 0],
                  y: [0, -30, 0],
                  opacity: [0.3, 0.65, 0.3],
                }
          }
          transition={{
            duration: 19,
            repeat: Infinity,
            ease: "easeInOut",
          }}
        />

        {/* Circuitos animados */}
        <svg
          className="absolute inset-0 h-full w-full opacity-30"
          viewBox="0 0 1200 800"
          preserveAspectRatio="xMidYMid slice"
          fill="none"
        >
          <defs>
            <linearGradient
              id="sigmaCircuitRegister"
              x1="0"
              y1="0"
              x2="1"
              y2="1"
            >
              <stop
                offset="0%"
                stopColor="#38bdf8"
                stopOpacity="0"
              />
              <stop
                offset="50%"
                stopColor="#38bdf8"
                stopOpacity="0.8"
              />
              <stop
                offset="100%"
                stopColor="#2563eb"
                stopOpacity="0.1"
              />
            </linearGradient>
          </defs>

          {circuitPaths.map((path, index) => (
            <motion.path
              key={path}
              d={path}
              stroke="url(#sigmaCircuitRegister)"
              strokeWidth="1.5"
              strokeLinecap="round"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={
                reduceMotion
                  ? { pathLength: 1, opacity: 0.45 }
                  : {
                      pathLength: [0, 1],
                      opacity: [0.15, 0.65, 0.15],
                    }
              }
              transition={{
                duration: 5 + index,
                repeat: Infinity,
                repeatType: "reverse",
                ease: "easeInOut",
                delay: index * 0.5,
              }}
            />
          ))}

          {circuitNodes.map(([cx, cy]) => (
            <motion.circle
              key={`${cx}-${cy}`}
              cx={cx}
              cy={cy}
              r="3"
              fill="#67e8f9"
              animate={
                reduceMotion
                  ? { opacity: 0.6 }
                  : {
                      opacity: [0.2, 1, 0.2],
                      r: [2, 4, 2],
                    }
              }
              transition={{
                duration: 3,
                repeat: Infinity,
                ease: "easeInOut",
                delay: cx / 500,
              }}
            />
          ))}
        </svg>

        {/* Partículas digitais */}
        {particles.map((particle, index) => (
          <motion.span
            key={index}
            className="absolute h-1 w-1 rounded-full bg-cyan-300"
            style={{
              left: particle.left,
              top: particle.top,
            }}
            animate={
              reduceMotion
                ? { opacity: 0.35 }
                : {
                    opacity: [0.15, 0.8, 0.15],
                    scale: [0.8, 1.5, 0.8],
                    y: [0, -12, 0],
                  }
            }
            transition={{
              duration: 4 + (index % 3),
              repeat: Infinity,
              ease: "easeInOut",
              delay: particle.delay,
            }}
          />
        ))}

        {/* Linha de luz */}
        <motion.div
          className="absolute left-0 right-0 h-px bg-gradient-to-r from-transparent via-cyan-300/30 to-transparent"
          animate={
            reduceMotion
              ? { top: "50%", opacity: 0.2 }
              : { top: ["12%", "88%"] }
          }
          transition={{
            duration: 14,
            repeat: Infinity,
            repeatType: "reverse",
            ease: "linear",
          }}
        />

        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-400/70 to-transparent" />
      </div>

      {/* CABEÇALHO */}
      <header className="relative z-10 flex items-center justify-between border-b border-white/[0.08] px-5 py-4 sm:px-8 lg:px-12">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-xl border border-cyan-300/20 bg-white p-1 shadow-lg shadow-cyan-950/20">
            <img
              src={LOGO_URL}
              alt="Logótipo SIGMA-MECTS"
              className="h-full w-full object-contain"
              onError={(event) => {
                event.currentTarget.style.display = "none";
              }}
            />
          </div>

          <div>
            <p className="text-sm font-bold tracking-[0.12em]">
              SIGMA<span className="text-cyan-400">-</span>MECTS
            </p>
            <p className="mt-1 text-[9px] tracking-[0.13em] text-slate-400 sm:text-[10px]">
              SISTEMA INTEGRADO DE GESTÃO &amp; MONITORIA DE ACTIVOS
            </p>
          </div>
        </div>

        <div className="hidden items-center gap-2 rounded-full border border-cyan-300/20 bg-cyan-300/[0.06] px-3 py-2 sm:flex">
          <Activity className="h-3.5 w-3.5 text-cyan-300" />
          <span className="text-[10px] font-medium tracking-wide text-cyan-200">
            REGISTO SEGURO
          </span>
        </div>
      </header>

      {/* CONTEÚDO PRINCIPAL */}
      <div className="relative z-10 mx-auto grid min-h-[calc(100vh-130px)] max-w-[1200px] grid-cols-1 items-center gap-10 px-5 py-10 sm:px-8 lg:grid-cols-[1fr_0.9fr] lg:gap-16 lg:px-14 lg:py-14">
        {/* APRESENTAÇÃO */}
        <motion.section
          initial={reduceMotion ? false : { opacity: 0, x: -18 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.6, ease: "easeOut" }}
          className="mx-auto w-full max-w-[520px]"
        >
          <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-cyan-300/20 bg-cyan-300/[0.06] px-3.5 py-2">
            <ShieldCheck className="h-3.5 w-3.5 text-cyan-300" />
            <span className="text-[10px] font-semibold tracking-[0.2em] text-cyan-200">
              IDENTIDADE DIGITAL
            </span>
          </div>

          <h1 className="text-4xl font-semibold leading-[1.12] tracking-tight sm:text-5xl lg:text-[54px]">
            Um acesso.
            <span className="mt-2 block bg-gradient-to-r from-cyan-300 via-blue-300 to-white bg-clip-text text-transparent">
              Mais controlo.
            </span>
          </h1>

          <p className="mt-6 max-w-lg text-sm leading-7 text-slate-400 sm:text-base">
            O SIGMA centraliza a gestão e a monitoria de activos,
            manutenção e operações numa plataforma integrada.
          </p>

          <div className="mt-9 space-y-4">
            {[
              "Validação de identidade por código de verificação",
              "Acompanhamento centralizado de activos",
              "Acesso sujeito às permissões atribuídas",
            ].map((item, index) => (
              <motion.div
                key={item}
                initial={
                  reduceMotion ? false : { opacity: 0, x: -8 }
                }
                animate={{ opacity: 1, x: 0 }}
                transition={{
                  delay: reduceMotion ? 0 : 0.15 + index * 0.1,
                  duration: 0.4,
                }}
                className="flex items-start gap-3"
              >
                <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-cyan-300/20 bg-cyan-300/[0.08]">
                  <CheckCircle2 className="h-3.5 w-3.5 text-cyan-300" />
                </div>
                <p className="text-sm leading-6 text-slate-300">
                  {item}
                </p>
              </motion.div>
            ))}
          </div>
        </motion.section>

        {/* CARTÃO DE REGISTO */}
        <motion.section
          initial={reduceMotion ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: 0.6,
            delay: 0.1,
            ease: "easeOut",
          }}
          className="mx-auto w-full max-w-[440px]"
        >
          <div className="relative">
            <div className="absolute -inset-px rounded-[26px] bg-gradient-to-b from-cyan-300/30 via-blue-400/10 to-transparent" />

            <div className="relative rounded-[25px] border border-white/[0.1] bg-[#0b1b35]/95 p-6 shadow-2xl shadow-black/30 backdrop-blur-xl sm:p-9">
              <Link
                to={loginUrl}
                className="mb-7 inline-flex items-center gap-2 text-xs text-slate-400 transition-colors hover:text-cyan-300"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Voltar ao início de sessão
              </Link>

              <div className="mb-7">
                <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl border border-cyan-300/20 bg-cyan-300/[0.08]">
                  {step === "register" ? (
                    <Fingerprint className="h-6 w-6 text-cyan-300" />
                  ) : (
                    <Mail className="h-6 w-6 text-cyan-300" />
                  )}
                </div>

                <p className="text-[10px] font-semibold tracking-[0.22em] text-cyan-300">
                  {step === "register"
                    ? "DEFINIR PALAVRA-PASSE"
                    : "VALIDAR IDENTIDADE"}
                </p>

                <h2 className="mt-3 text-2xl font-semibold tracking-tight">
                  {step === "register"
                    ? "Criar palavra-passe do SIGMA"
                    : "Confirme o seu e-mail"}
                </h2>

                <p className="mt-2 text-sm leading-6 text-slate-400">
                  {step === "register"
                    ? "Utilize o e-mail que recebeu o convite e crie uma palavra-passe exclusiva para o SIGMA."
                    : "Introduza o código de seis dígitos enviado para o seu e-mail."}
                </p>
              </div>

              {error && (
                <motion.div
                  initial={reduceMotion ? false : { opacity: 0, y: -5 }}
                  animate={{ opacity: 1, y: 0 }}
                  role="alert"
                  className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-400/20 bg-red-400/[0.08] p-3.5 text-sm text-red-200"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </motion.div>
              )}

              {notice && (
                <div
                  role="status"
                  className="mb-5 flex items-start gap-2.5 rounded-xl border border-emerald-400/20 bg-emerald-400/[0.07] p-3.5 text-sm text-emerald-200"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{notice}</span>
                </div>
              )}

              {step === "register" ? (
                <form onSubmit={handleRegister} className="space-y-5">
                  <div className="space-y-2">
                    <Label
                      htmlFor="register-email"
                      className="text-xs font-medium text-slate-300"
                    >
                      E-mail
                    </Label>

                    <div className="group relative">
                      <Mail className="absolute left-3.5 top-1/2 h-[17px] w-[17px] -translate-y-1/2 text-slate-500 transition-colors group-focus-within:text-cyan-300" />
                      <Input
                        id="register-email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        placeholder="nome@empresa.co.mz"
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        className="h-12 rounded-xl border-white/[0.12] bg-[#061329]/70 pl-11 text-sm text-white placeholder:text-slate-500 focus-visible:border-cyan-300/60 focus-visible:ring-2 focus-visible:ring-cyan-300/10"
                        required
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label
                      htmlFor="register-password"
                      className="text-xs font-medium text-slate-300"
                    >
                      Nova palavra-passe
                    </Label>

                    <div className="group relative">
                      <Lock className="absolute left-3.5 top-1/2 h-[17px] w-[17px] -translate-y-1/2 text-slate-500 transition-colors group-focus-within:text-cyan-300" />
                      <Input
                        id="register-password"
                        name="password"
                        type="password"
                        autoComplete="new-password"
                        placeholder="Crie uma palavra-passe para o SIGMA"
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        className="h-12 rounded-xl border-white/[0.12] bg-[#061329]/70 pl-11 text-sm text-white placeholder:text-slate-500 focus-visible:border-cyan-300/60 focus-visible:ring-2 focus-visible:ring-cyan-300/10"
                        required
                        minLength={8}
                      />
                    </div>

                    <p className="text-[10px] leading-5 text-slate-500">
                      Mínimo 8 caracteres, com maiúscula, minúscula e número. Esta palavra-passe é exclusiva do SIGMA, independente da senha do seu e-mail.
                    </p>
                  </div>

                  <div className="space-y-2">
                    <Label
                      htmlFor="register-confirm-password"
                      className="text-xs font-medium text-slate-300"
                    >
                      Confirmar palavra-passe
                    </Label>

                    <div className="group relative">
                      <Lock className="absolute left-3.5 top-1/2 h-[17px] w-[17px] -translate-y-1/2 text-slate-500 transition-colors group-focus-within:text-cyan-300" />
                      <Input
                        id="register-confirm-password"
                        name="confirm-password"
                        type="password"
                        autoComplete="new-password"
                        placeholder="Repita a palavra-passe"
                        value={confirmPassword}
                        onChange={(event) => setConfirmPassword(event.target.value)}
                        className="h-12 rounded-xl border-white/[0.12] bg-[#061329]/70 pl-11 text-sm text-white placeholder:text-slate-500 focus-visible:border-cyan-300/60 focus-visible:ring-2 focus-visible:ring-cyan-300/10"
                        required
                        minLength={8}
                      />
                    </div>
                  </div>

                  <Button
                    type="submit"
                    disabled={loading}
                    className="group h-12 w-full rounded-xl border border-cyan-200/20 bg-gradient-to-r from-blue-600 to-blue-500 text-sm font-semibold text-white shadow-lg shadow-blue-950/40 transition-all duration-300 hover:from-blue-500 hover:to-cyan-500 disabled:opacity-60"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        A processar...
                      </>
                    ) : (
                      <>
                        Definir palavra-passe
                        <ArrowUpRight className="ml-2 h-4 w-4" />
                      </>
                    )}
                  </Button>

                  <div className="my-4 flex items-center gap-3 text-[11px] text-slate-500">
                    <span className="h-px flex-1 bg-white/10" />
                    {t("auth.or_continue_with")}
                    <span className="h-px flex-1 bg-white/10" />
                  </div>

                  <MicrosoftButton returnTo={returnTo} />
                </form>
              ) : (
                <form onSubmit={handleVerify} className="space-y-5">
                  <div className="space-y-2">
                    <Label
                      htmlFor="verification-email"
                      className="text-xs font-medium text-slate-300"
                    >
                      E-mail de registo
                    </Label>

                    <div className="relative">
                      <Mail className="absolute left-3.5 top-1/2 h-[17px] w-[17px] -translate-y-1/2 text-slate-500" />
                      <Input
                        id="verification-email"
                        type="email"
                        value={email}
                        readOnly
                        className="h-12 rounded-xl border-white/[0.12] bg-[#061329]/70 pl-11 text-sm text-slate-300"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label
                      htmlFor="otp-code"
                      className="text-xs font-medium text-slate-300"
                    >
                      Código de verificação
                    </Label>

                    <Input
                      id="otp-code"
                      name="otpCode"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      placeholder="000000"
                      value={otpCode}
                      onChange={(event) =>
                        setOtpCode(
                          event.target.value
                            .replace(/\D/g, "")
                            .slice(0, 6)
                        )
                      }
                      maxLength={6}
                      pattern="[0-9]{6}"
                      className="h-14 rounded-xl border-white/[0.12] bg-[#061329]/70 text-center text-2xl font-semibold tracking-[0.45em] text-white placeholder:text-slate-600 focus-visible:border-cyan-300/60 focus-visible:ring-2 focus-visible:ring-cyan-300/10"
                      required
                    />

                    <p className="text-[10px] leading-5 text-slate-500">
                      Consulte a caixa de entrada e a pasta de spam.
                    </p>
                  </div>

                  <Button
                    type="submit"
                    disabled={loading || otpCode.trim().length !== 6}
                    className="h-12 w-full rounded-xl border border-cyan-200/20 bg-gradient-to-r from-blue-600 to-blue-500 text-sm font-semibold text-white shadow-lg shadow-blue-950/40 transition-all duration-300 hover:from-blue-500 hover:to-cyan-500 disabled:opacity-60"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        A validar código...
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="mr-2 h-4 w-4" />
                        Validar e continuar
                      </>
                    )}
                  </Button>

                  <button
                    type="button"
                    onClick={handleResend}
                    disabled={resending || loading}
                    className="flex w-full items-center justify-center gap-2 py-2 text-xs font-medium text-cyan-300 transition-colors hover:text-white disabled:opacity-50"
                  >
                    {resending ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="h-3.5 w-3.5" />
                    )}
                    Reenviar código
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setStep("register");
                      setOtpCode("");
                      setError("");
                      setNotice("");
                    }}
                    className="w-full text-center text-xs text-slate-400 transition-colors hover:text-white"
                  >
                    Corrigir os dados do registo
                  </button>
                </form>
              )}

              <div className="mt-7 border-t border-white/[0.08] pt-5 text-center">
                <p className="text-xs text-slate-400">
                  Já tem uma conta?
                </p>

                <Link
                  to={loginUrl}
                  className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-cyan-300 transition-colors hover:text-white"
                >
                  Entrar na plataforma
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="mt-6 flex items-center justify-center gap-2">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                <span className="text-[10px] text-slate-300">
                  SIGMA-MECTS, SA · Acesso protegido
                </span>
              </div>
            </div>
          </div>
        </motion.section>
      </div>

      {/* RODAPÉ */}
      <footer className="relative z-10 flex flex-col items-center justify-between gap-2 border-t border-white/[0.07] px-5 py-4 text-center sm:flex-row sm:px-8 lg:px-12">
        <p className="text-[10px] tracking-wide text-slate-400">
          SIGMA-MECTS, SA · Sistema Integrado de Gestão &amp; Monitoria de Activos
        </p>
        <p className="text-[10px] text-slate-400">
          Inovação digital, Impacto real.
        </p>
      </footer>
    </main>
  );
}