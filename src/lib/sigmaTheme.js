// Identidade visual institucional do SIGMA-MECTS, SA.
// Paleta usada por SigmaNotificationTemplate, emails e relatórios.
export const SIGMA_THEME = {
  institutional: "#213773", // azul-escuro institucional (cabeçalho)
  primary: "#51689a", // marca
  primaryLight: "#eef1f7",
  bg: "#f9fafb",
  card: "#ffffff",
  border: "#e5e7eb",
  text: "#64748b",
  heading: "#1e293b",
  muted: "#94a3b8",
  green: "#16a34a",
  greenLight: "#dcfce7",
  orange: "#ea580c",
  orangeLight: "#ffedd5",
  red: "#dc2626",
  redLight: "#fee2e2",
  blue: "#2563eb",
  blueLight: "#dbeafe",
  radius: "12px",
  logo: "https://media.base44.com/images/public/6996fba6fde677717ea5bea4/611ef03f8_MECTS1.jpg",
};

// Mapa de acentos → cores (para cartões de indicadores e emblemas)
export const ACCENT_COLORS = {
  blue: { fg: SIGMA_THEME.blue, bg: SIGMA_THEME.blueLight },
  green: { fg: SIGMA_THEME.green, bg: SIGMA_THEME.greenLight },
  orange: { fg: SIGMA_THEME.orange, bg: SIGMA_THEME.orangeLight },
  red: { fg: SIGMA_THEME.red, bg: SIGMA_THEME.redLight },
  gray: { fg: SIGMA_THEME.muted, bg: SIGMA_THEME.bg },
};

// Mapa de tons de estado → cores
export const TONE_COLORS = {
  operational: { fg: SIGMA_THEME.blue, bg: SIGMA_THEME.blueLight, labelKey: "sigma.tone.operational" },
  completed: { fg: SIGMA_THEME.green, bg: SIGMA_THEME.greenLight, labelKey: "sigma.tone.completed" },
  warning: { fg: SIGMA_THEME.orange, bg: SIGMA_THEME.orangeLight, labelKey: "sigma.tone.warning" },
  critical: { fg: SIGMA_THEME.red, bg: SIGMA_THEME.redLight, labelKey: "sigma.tone.critical" },
  info: { fg: SIGMA_THEME.primary, bg: SIGMA_THEME.primaryLight, labelKey: "sigma.tone.info" },
};

export const PRIORITY_KEYS = {
  critical: "sigma.priority.critical",
  high: "sigma.priority.high",
  normal: "sigma.priority.normal",
  low: "sigma.priority.low",
};