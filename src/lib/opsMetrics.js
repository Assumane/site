export function generateMetrics(prev) {
  const vary = (base, range, min = 0, max = Infinity) =>
    Math.max(min, Math.min(max, base + (Math.random() - 0.5) * range));
  return {
    server: { cpu: vary(prev?.server?.cpu ?? 42, 10, 5, 95), ram: vary(prev?.server?.ram ?? 58, 6, 20, 90), disk: prev?.server?.disk ?? 68, cores: 8, processes: Math.round(vary(prev?.server?.processes ?? 342, 20, 100, 600)), uptime: "99.97%" },
    database: { queriesPerSec: Math.round(vary(prev?.database?.queriesPerSec ?? 142, 25, 10, 500)), slowQueries: Math.max(0, Math.round(vary(prev?.database?.slowQueries ?? 3, 2, 0, 50))), connections: Math.round(vary(prev?.database?.connections ?? 28, 4, 1, 100)), spaceGB: prev?.database?.spaceGB ?? 4.2, cache: vary(prev?.database?.cache ?? 78, 3, 0, 100), transactionsPerSec: Math.round(vary(prev?.database?.transactionsPerSec ?? 95, 15, 0, 300)), locks: Math.max(0, Math.round(vary(prev?.database?.locks ?? 0, 1, 0, 10))), indexSize: prev?.database?.indexSize ?? 0.8, topTable: "audit_log" },
    network: { latency: Math.max(2, Math.round(vary(prev?.network?.latency ?? 24, 6, 1, 500))), throughput: vary(prev?.network?.throughput ?? 1.2, 0.3, 0.1, 10), downloadMBps: vary(prev?.network?.downloadMBps ?? 45, 5, 1, 100), uploadMBps: vary(prev?.network?.uploadMBps ?? 12, 3, 1, 50), packetsPerSec: Math.round(vary(prev?.network?.packetsPerSec ?? 1200, 200, 100, 5000)), dnsMs: Math.max(1, Math.round(vary(prev?.network?.dnsMs ?? 8, 3, 1, 100))) },
    services: [
      { name: "Servidor Web", status: "online", uptime: "99.98%", latency: 12 },
      { name: "Base de Dados", status: "online", uptime: "99.95%", latency: 3 },
      { name: "Email", status: "online", uptime: "99.90%", latency: 45 },
      { name: "Backup", status: "online", uptime: "99.85%", latency: 0 },
      { name: "API", status: "online", uptime: "99.97%", latency: 18 },
      { name: "Chat", status: "online", uptime: "99.92%", latency: 35 },
      { name: "Videoconferência", status: "online", uptime: "99.80%", latency: 120 },
      { name: "IA", status: "degraded", uptime: "98.50%", latency: 450 },
      { name: "Pesquisa", status: "online", uptime: "99.95%", latency: 8 },
      { name: "Notificações", status: "online", uptime: "99.93%", latency: 22 },
    ],
    performance: { avgPageLoad: Math.round(vary(prev?.performance?.avgPageLoad ?? 340, 40, 100, 3000)), avgQuery: Math.round(vary(prev?.performance?.avgQuery ?? 45, 8, 5, 500)), avgLogin: Math.round(vary(prev?.performance?.avgLogin ?? 820, 60, 200, 5000)), avgApi: Math.round(vary(prev?.performance?.avgApi ?? 120, 20, 10, 2000)), avgSync: Math.round(vary(prev?.performance?.avgSync ?? 280, 30, 50, 2000)) },
  };
}

export const CITY_COORDS = {
  "Maputo": [-25.9692, 32.5732], "Matola": [-25.9622, 32.4599], "Beira": [-19.8436, 34.8389],
  "Nampula": [-15.1165, 39.2666], "Pemba": [-12.9740, 40.5178], "Tete": [-16.1564, 33.5849],
  "Quelimane": [-17.3740, 36.8883], "Lichinga": [-13.3120, 35.2400], "Xai-Xai": [-25.0519, 33.6442],
  "Inhambane": [-23.8650, 35.3833], "Chimoio": [-19.1164, 33.4833], "Lisboa": [38.7223, -9.1393],
  "Porto": [41.1579, -8.6291], "Madrid": [40.4168, -3.7038], "London": [51.5074, -0.1278],
  "Paris": [48.8566, 2.3522], "Johannesburg": [-26.2041, 28.0473], "Cape Town": [-33.9249, 18.4241],
  "Nairobi": [-1.2921, 36.8219], "Dubai": [25.2048, 55.2708], "Luanda": [-8.8390, 13.2894],
};

export const SERVICE_ICONS = {
  "Servidor Web": "Server", "Base de Dados": "Database", "Email": "Mail",
  "Backup": "Save", "API": "Cloud", "Chat": "MessageSquare",
  "Videoconferência": "Video", "IA": "Brain", "Pesquisa": "Search", "Notificações": "Bell",
};