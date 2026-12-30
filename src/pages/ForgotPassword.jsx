
import React, { useState } from "react";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Mail,
  ArrowLeft,
  Loader2,
  ShieldCheck,
} from "lucide-react";

const LOGO_URL =
  "https://media.base44.com/images/public/6996fba6fde677717ea5bea4/611ef03f8_MECTS1.jpg";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (loading) return;

    const normalizedEmail = email.trim().toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError("Introduza um endereço de email válido.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      await base44.auth.resetPasswordRequest(normalizedEmail);
      setSent(true);
    } catch (err) {
      console.error("SIGMA password recovery:", err);

      setError(
        "Não foi possível processar o pedido. Tente novamente dentro de alguns minutos."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#020817] px-4 py-10 text-white">
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            "linear-gradient(rgba(0,153,255,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(0,153,255,0.06) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
        }}
      />

      <section className="relative z-10 w-full max-w-md rounded-3xl border border-white/10 bg-slate-950/90 p-7 shadow-2xl sm:p-9">
        <div className="mb-8 flex items-center gap-3">
          <img
            src={LOGO_URL}
            alt="SIGMA-MECTS"
            className="h-12 w-12 rounded-xl bg-white object-contain p-1"
          />
          <div>
            <h1 className="text-lg font-bold tracking-wider">
              SIGMA
            </h1>
            <p className="text-xs text-cyan-300">
              MECTS, SA
            </p>
          </div>
        </div>

        <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-cyan-400/10 text-cyan-300">
          <Mail size={24} />
        </div>

        <h2 className="text-2xl font-bold">
          Recuperar palavra-passe
        </h2>

        <p className="mt-3 text-sm leading-6 text-slate-400">
          Introduza o email associado à sua conta SIGMA para
          solicitar as instruções de recuperação.
        </p>

        {error && (
          <div
            role="alert"
            className="mt-5 rounded-xl border border-red-400/20 bg-red-500/10 p-3 text-sm text-red-200"
          >
            {error}
          </div>
        )}

        {sent ? (
          <div className="mt-6 space-y-5" role="status">
            <div className="rounded-xl border border-emerald-400/20 bg-emerald-500/10 p-4">
              <p className="text-sm leading-6 text-emerald-200">
                Se existir uma conta associada a esse email,
                receberá as instruções para recuperar o acesso.
                Verifique também a pasta de spam.
              </p>
            </div>

            <Button
              type="button"
              variant="outline"
              className="w-full"
              onClick={() => {
                setSent(false);
                setError("");
              }}
            >
              Solicitar novamente
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            <div className="space-y-2">
              <Label
                htmlFor="recovery-email"
                className="text-slate-200"
              >
                Email registado
              </Label>

              <Input
                id="recovery-email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="nome@empresa.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="h-12 border-white/10 bg-white/5 text-white placeholder:text-slate-500"
                required
                disabled={loading}
              />
            </div>

            <Button
              type="submit"
              className="h-12 w-full bg-blue-600 font-semibold text-white hover:bg-blue-500"
              disabled={loading}
            >
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  A processar...
                </>
              ) : (
                "Enviar link de recuperação"
              )}
            </Button>
          </form>
        )}

        <div className="mt-7 border-t border-white/10 pt-5">
          <Link
            to="/Login"
            className="inline-flex items-center gap-2 text-sm text-cyan-300 hover:text-cyan-200"
          >
            <ArrowLeft size={16} />
            Voltar ao início de sessão
          </Link>
        </div>

        <p className="mt-6 flex items-center justify-center gap-2 text-xs text-slate-500">
          <ShieldCheck size={14} />
          Acesso protegido · SIGMA-MECTS, SA
        </p>
      </section>
    </main>
  );
}
