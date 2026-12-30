import { useState, useEffect, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { MapContainer, TileLayer, CircleMarker, Popup } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { CITY_COORDS } from "@/lib/opsMetrics";
import { Globe, MapPin } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

export default function WorldAccessMap() {
  const [logs, setLogs] = useState([]);
  useEffect(() => {
    base44.entities.AuditLog.list("-created_date", 300).then(setLogs).catch(() => {});
    const unsub = base44.entities.AuditLog.subscribe(e => { if (e.type === "create") setLogs(prev => [e.data, ...prev].slice(0, 300)); });
    return unsub;
  }, []);

  const locations = useMemo(() => {
    const c = {};
    logs.forEach(l => {
      const city = l.city;
      if (!city) return;
      const coords = CITY_COORDS[city];
      if (!coords) return;
      const key = `${city}-${l.ip_address || ""}`;
      if (!c[key]) c[key] = { city, country: l.country || "Moçambique", ip: l.ip_address, coords, users: new Set(), count: 0, devices: new Set(), browsers: new Set(), lastTime: l.timestamp };
      c[key].users.add(l.user_name);
      c[key].count++;
      if (l.device) c[key].devices.add(l.device);
      if (l.browser) c[key].browsers.add(l.browser);
      if (l.timestamp > c[key].lastTime) c[key].lastTime = l.timestamp;
    });
    return Object.values(c).sort((a, b) => b.count - a.count);
  }, [logs]);

  return (
    <div className="space-y-4">
      <div className="bg-slate-800/40 rounded-xl border border-slate-700/50 p-2 overflow-hidden" style={{ height: 400 }}>
        <MapContainer center={[-18, 35]} zoom={5} style={{ height: "100%", width: "100%", background: "#1e293b" }} attributionControl={false}>
          <TileLayer url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png" />
          {locations.map((loc, i) => (
            <CircleMarker key={i} center={loc.coords} radius={Math.min(20, 6 + loc.count / 3)} pathOptions={{ color: "#3b82f6", fillColor: "#3b82f6", fillOpacity: 0.5 }}>
              <Popup>
                <div style={{ fontSize: 12 }}>
                  <strong>{loc.city}, {loc.country}</strong><br />
                  IP: {loc.ip || "—"}<br />
                  Acessos: {loc.count}<br />
                  Utilizadores: {loc.users.size}<br />
                  Dispositivos: {[...loc.devices].join(", ") || "—"}<br />
                  Navegadores: {[...loc.browsers].join(", ") || "—"}<br />
                  Último: {loc.lastTime ? format(new Date(loc.lastTime), "dd/MM HH:mm") : "—"}
                </div>
              </Popup>
            </CircleMarker>
          ))}
        </MapContainer>
      </div>
      <div className="bg-slate-800/40 rounded-xl border border-slate-700/50 p-3 max-h-[300px] overflow-y-auto">
        <h3 className="text-sm font-semibold text-white mb-2 flex items-center gap-2"><MapPin className="w-4 h-4 text-blue-400" /> Origem dos Acessos</h3>
        {locations.length === 0 ? <p className="text-sm text-slate-500 text-center py-4">Sem dados de localização</p> : locations.map((loc, i) => (
          <div key={i} className="flex items-center gap-3 py-2 border-b border-slate-700/30 last:border-0">
            <Globe className="w-4 h-4 text-slate-400 flex-shrink-0" />
            <div className="flex-1">
              <p className="text-sm text-white">{loc.city}, {loc.country}</p>
              <p className="text-xs text-slate-400">IP: {loc.ip || "—"} · {loc.count} acessos · {loc.users.size} utilizadores</p>
            </div>
            <span className="text-xs text-slate-500">{loc.lastTime ? format(new Date(loc.lastTime), "HH:mm") : ""}</span>
          </div>
        ))}
      </div>
    </div>
  );
}