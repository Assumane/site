import { SIGMA_THEME } from "@/lib/sigmaTheme";

export default function SigmaSection({ title, icon: Icon, children, empty = false }) {
  if (empty && !children) return null;
  return (
    <div style={{ marginTop: 16 }}>
      {title && (
        <div className="flex items-center gap-2 mb-2">
          {Icon && <Icon style={{ width: 16, height: 16, color: SIGMA_THEME.primary }} />}
          <h3 style={{ fontSize: 12, fontWeight: 700, color: SIGMA_THEME.heading, textTransform: "uppercase", letterSpacing: 0.07, margin: 0 }}>{title}</h3>
        </div>
      )}
      {children}
    </div>
  );
}