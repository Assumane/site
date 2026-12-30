import { TONE_COLORS, SIGMA_THEME, PRIORITY_KEYS } from "@/lib/sigmaTheme";
import { useTranslation } from "@/lib/i18n";

export default function SigmaStatusBadge({ status, priority }) {
  const { t } = useTranslation();
  const tone = TONE_COLORS[status?.tone] || TONE_COLORS.info;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {status?.label && (
        <span style={{ background: tone.bg, color: tone.fg, fontWeight: 700, fontSize: 11.5, padding: "5px 12px", borderRadius: 999, letterSpacing: 0.04, textTransform: "uppercase" }}>{status.label}</span>
      )}
      {priority && (
        <span style={{ background: SIGMA_THEME.primaryLight, color: SIGMA_THEME.primary, fontWeight: 600, fontSize: 11.5, padding: "5px 12px", borderRadius: 999 }}>
          {t("sigma.priority")}: {t(PRIORITY_KEYS[priority] || "sigma.priority.normal")}
        </span>
      )}
    </div>
  );
}