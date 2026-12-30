import { SIGMA_THEME } from "@/lib/sigmaTheme";
import { useTranslation } from "@/lib/i18n";

export default function SigmaHeader({ data }) {
  const { t } = useTranslation();
  return (
    <div style={{ background: SIGMA_THEME.institutional, color: "#fff", borderRadius: `${SIGMA_THEME.radius} ${SIGMA_THEME.radius} 0 0`, padding: "20px 24px" }}>
      <div className="flex items-center gap-3">
        <img src={SIGMA_THEME.logo} alt="SIGMA-MECTS" style={{ width: 44, height: 44, borderRadius: 10, objectFit: "cover", background: "#fff", padding: 2 }} />
        <div className="leading-tight">
          <p style={{ fontWeight: 700, fontSize: 18, letterSpacing: 0.3 }}>{t("sigma.system_name")}</p>
          <p style={{ fontSize: 11.5, opacity: 0.82 }}>{t("sigma.system_desc")}</p>
        </div>
      </div>
    </div>
  );
}