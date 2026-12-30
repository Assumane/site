import { SIGMA_THEME } from "@/lib/sigmaTheme";
import { useTranslation } from "@/lib/i18n";

export default function SigmaFooter() {
  const { t } = useTranslation();
  return (
    <div style={{ background: SIGMA_THEME.bg, borderTop: `1px solid ${SIGMA_THEME.border}`, padding: "14px 24px", borderRadius: `0 0 ${SIGMA_THEME.radius} ${SIGMA_THEME.radius}` }}>
      <p style={{ fontSize: 11, color: SIGMA_THEME.muted, margin: 0 }}>{t("sigma.footer_note")}</p>
      <p style={{ fontSize: 11, fontWeight: 600, color: SIGMA_THEME.primary, margin: "4px 0 0 0" }}>{t("sigma.system_name")} · {t("sigma.system_desc")}</p>
    </div>
  );
}