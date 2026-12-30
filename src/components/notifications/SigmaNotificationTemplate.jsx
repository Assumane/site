import { SIGMA_THEME } from "@/lib/sigmaTheme";
import { useTranslation } from "@/lib/i18n";
import { typeMeta } from "@/lib/notificationTypes";
import SigmaHeader from "./sigma/SigmaHeader";
import SigmaFooter from "./sigma/SigmaFooter";
import SigmaKpiCard from "./sigma/SigmaKpiCard";
import SigmaDataTable from "./sigma/SigmaDataTable";
import SigmaStatusBadge from "./sigma/SigmaStatusBadge";
import SigmaSection from "./sigma/SigmaSection";
import { FileText, Hash, CalendarClock, CalendarRange, User, BarChart3, Table2, Coins, Info, CheckCircle2 } from "lucide-react";

// Componente reutilizável institucional SIGMA-MECTS, SA.
// `data` vem de buildInstitutionalNotification() / legacyToTemplateData().
export default function SigmaNotificationTemplate({ data, printable = false }) {
  const { t } = useTranslation();
  if (!data) return null;
  const meta = typeMeta(data.type);
  const Icon = meta.icon;
  const issued = data.issuedAt
    ? new Date(data.issuedAt).toLocaleString("pt-PT", { date: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })
    : "—";

  return (
    <div className={`sigma-print ${printable ? "sigma-printable" : ""}`} style={{ maxWidth: 720, margin: "0 auto", fontFamily: "'Inter', Arial, sans-serif" }}>
      <SigmaHeader data={data} />

      <div style={{ background: SIGMA_THEME.card, border: `1px solid ${SIGMA_THEME.border}`, borderTop: "none", padding: 20 }}>
        {/* Título + emblema de tipo */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <div style={{ width: 38, height: 38, borderRadius: 9, background: SIGMA_THEME.primaryLight, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Icon style={{ width: 19, height: 19, color: SIGMA_THEME.primary }} />
            </div>
            <h2 style={{ fontSize: 18, fontWeight: 700, color: SIGMA_THEME.heading, margin: 0 }}>{data.title}</h2>
          </div>
        </div>

        <SigmaStatusBadge status={data.status} priority={data.priority} />

        {/* Meta: referência, emissão, período, destinatário */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 mt-4">
          <MetaRow icon={Hash} label={t("sigma.reference")} value={data.reference} />
          <MetaRow icon={CalendarClock} label={t("sigma.issued_at")} value={issued} />
          <MetaRow icon={CalendarRange} label={t("sigma.period")} value={data.period} />
          <MetaRow icon={User} label={t("sigma.recipient")} value={data.recipient} />
        </div>

        {/* Resumo executivo */}
        <SigmaSection title={t("sigma.summary")} icon={FileText}>
          <p style={{ fontSize: 14, lineHeight: 1.55, color: SIGMA_THEME.text, margin: 0 }}>{data.summary}</p>
        </SigmaSection>

        {/* Indicadores */}
        {data.indicators?.length > 0 && (
          <SigmaSection title={t("sigma.indicators")} icon={BarChart3}>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {data.indicators.map((ind, i) => (
                <SigmaKpiCard key={i} label={ind.label} value={ind.value} accent={ind.accent} />
              ))}
            </div>
          </SigmaSection>
        )}

        {/* Detalhamento / registos */}
        {data.tables?.length > 0 && (
          <SigmaSection title={t("sigma.records")} icon={Table2}>
            <div className="space-y-3">
              {data.tables.map((tbl, i) => (
                <div key={i}>
                  {tbl.title && <p style={{ fontSize: 12, fontWeight: 600, color: SIGMA_THEME.heading, margin: "0 0 6px 0" }}>{tbl.title}</p>}
                  <SigmaDataTable table={tbl} />
                </div>
              ))}
            </div>
          </SigmaSection>
        )}

        {/* Custos */}
        {data.costs?.length > 0 && (
          <SigmaSection title={t("sigma.costs")} icon={Coins}>
            <div style={{ background: SIGMA_THEME.bg, border: `1px solid ${SIGMA_THEME.border}`, borderRadius: 10, padding: "10px 14px" }}>
              {data.costs.map((c, i) => (
                <div key={i} className="flex items-center justify-between py-1" style={{ borderBottom: i < data.costs.length - 1 ? `1px solid ${SIGMA_THEME.border}` : "none" }}>
                  <span style={{ fontSize: 13, color: SIGMA_THEME.text }}>{c.label}</span>
                  <span style={{ fontSize: 14, fontWeight: 700, color: SIGMA_THEME.heading }}>{c.value}</span>
                </div>
              ))}
            </div>
          </SigmaSection>
        )}

        {/* Observações */}
        {data.observations && (
          <SigmaSection title={t("sigma.observations")} icon={Info}>
            <p style={{ fontSize: 13, lineHeight: 1.5, color: SIGMA_THEME.text, margin: 0 }}>{data.observations}</p>
          </SigmaSection>
        )}

        {/* Recomendações */}
        {data.recommendations?.length > 0 && (
          <SigmaSection title={t("sigma.recommendations")} icon={CheckCircle2}>
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {data.recommendations.map((r, i) => (
                <li key={i} style={{ fontSize: 13, lineHeight: 1.5, color: SIGMA_THEME.text, marginBottom: 4 }}>{r}</li>
              ))}
            </ul>
          </SigmaSection>
        )}
      </div>

      <SigmaFooter />
    </div>
  );
}

function MetaRow({ icon: Icon, label, value }) {
  if (!value) return null;
  return (
    <div className="flex items-center gap-2">
      <Icon style={{ width: 13, height: 13, color: SIGMA_THEME.muted, flexShrink: 0 }} />
      <span style={{ fontSize: 11, color: SIGMA_THEME.muted, textTransform: "uppercase", letterSpacing: 0.05, fontWeight: 600 }}>{label}:</span>
      <span style={{ fontSize: 13, color: SIGMA_THEME.heading, fontWeight: 600 }}>{value}</span>
    </div>
  );
}