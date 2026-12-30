import { ACCENT_COLORS, SIGMA_THEME } from "@/lib/sigmaTheme";

export default function SigmaKpiCard({ label, value, accent = "blue" }) {
  const c = ACCENT_COLORS[accent] || ACCENT_COLORS.blue;
  return (
    <div style={{ background: SIGMA_THEME.card, border: `1px solid ${SIGMA_THEME.border}`, borderRadius: 10, padding: "12px 14px" }}>
      <p style={{ fontSize: 11, color: SIGMA_THEME.muted, textTransform: "uppercase", letterSpacing: 0.06, fontWeight: 600, margin: 0 }}>{label}</p>
      <p style={{ fontSize: 18, fontWeight: 700, color: c.fg, marginTop: 4, margin: 0 }}>{value}</p>
    </div>
  );
}