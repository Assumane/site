import { SIGMA_THEME } from "@/lib/sigmaTheme";

export default function SigmaDataTable({ table }) {
  if (!table || !table.columns || !table.rows || table.rows.length === 0) return null;
  return (
    <div style={{ overflowX: "auto", borderRadius: 10, border: `1px solid ${SIGMA_THEME.border}` }}>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
        <thead>
          <tr style={{ background: SIGMA_THEME.primaryLight }}>
            {table.columns.map((c, i) => (
              <th key={i} style={{ textAlign: "left", padding: "10px 12px", color: SIGMA_THEME.heading, fontWeight: 700, fontSize: 11.5, textTransform: "uppercase", letterSpacing: 0.05, borderBottom: `1px solid ${SIGMA_THEME.border}` }}>{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, ri) => (
            <tr key={ri} style={{ background: ri % 2 === 0 ? "#fff" : SIGMA_THEME.bg }}>
              {row.map((cell, ci) => (
                <td key={ci} style={{ padding: "10px 12px", color: SIGMA_THEME.text, borderBottom: `1px solid ${SIGMA_THEME.border}` }}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}