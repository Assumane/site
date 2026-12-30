import { useEffect } from "react";
import { MapContainer, TileLayer, CircleMarker, Popup, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

// Corridor reference locations in Mozambique
export const CORRIDOR_COORDS = {
  Norte:  { lat: -13.3, lng: 35.2, label: "Corredor Norte (Nacala)" },
  Centro: { lat: -18.1, lng: 35.0, label: "Corredor Centro (Beira)" },
  Sul:    { lat: -25.9, lng: 32.6, label: "Corredor Sul (Maputo)" },
};

const SEAL_COLORS = {
  Granel:     "#3b82f6", // blue
  Contentor:  "#8b5cf6", // purple
  Combustivel:"#f59e0b", // amber
};

const STATUS_COLORS = {
  "entrada":             "#22c55e",
  "saida":               "#6366f1",
  "sob-manutencao":      "#f59e0b",
  "danificados-totalidade": "#ef4444",
  "backlog":             "#94a3b8",
};

const STATUS_LABELS = {
  "entrada": "Entrada",
  "saida": "Saída",
  "sob-manutencao": "Sob Manutenção",
  "danificados-totalidade": "Danificado",
  "backlog": "Backlog",
};

function AutoZoom({ corridors }) {
  const map = useMap();
  useEffect(() => {
    const points = Object.keys(corridors)
      .filter(c => CORRIDOR_COORDS[c])
      .map(c => [CORRIDOR_COORDS[c].lat, CORRIDOR_COORDS[c].lng]);
    if (points.length > 0) {
      map.fitBounds(points, { padding: [60, 60], maxZoom: 8 });
    }
  }, []);
  return null;
}

export default function SealMap({ equipment, sealFilter, statusFilter }) {
  // Group equipment by corridor
  const byCorridorRaw = {};
  equipment.forEach(eq => {
    if (!eq.corridor) return;
    if (!byCorridorRaw[eq.corridor]) byCorridorRaw[eq.corridor] = [];
    byCorridorRaw[eq.corridor].push(eq);
  });

  // Apply filters for display, but always show corridor circles
  const corridors = Object.keys(CORRIDOR_COORDS);

  return (
    <MapContainer
      center={[-18.5, 34.0]}
      zoom={5}
      style={{ height: "100%", width: "100%", borderRadius: "0.75rem" }}
      className="z-0"
    >
      <TileLayer
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='© <a href="https://www.openstreetmap.org/">OpenStreetMap</a>'
      />
      <AutoZoom corridors={byCorridorRaw} />

      {corridors.map(corridor => {
        const coord = CORRIDOR_COORDS[corridor];
        const allEq = byCorridorRaw[corridor] || [];

        // Apply filters
        const filtered = allEq.filter(eq => {
          const matchSeal = sealFilter === "all" || eq.seal_type === sealFilter;
          const matchStatus = statusFilter === "all" || eq.status === statusFilter;
          return matchSeal && matchStatus;
        });

        // Count by status
        const statusCounts = {};
        filtered.forEach(eq => {
          statusCounts[eq.status] = (statusCounts[eq.status] || 0) + 1;
        });

        // Count by seal type
        const sealCounts = {};
        filtered.forEach(eq => {
          sealCounts[eq.seal_type] = (sealCounts[eq.seal_type] || 0) + 1;
        });

        const total = filtered.length;
        const radius = Math.max(20, Math.min(50, 20 + total * 1.5));

        // Pick dominant status color
        const topStatus = Object.entries(statusCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || "entrada";
        const color = STATUS_COLORS[topStatus] || "#3b82f6";

        return (
          <CircleMarker
            key={corridor}
            center={[coord.lat, coord.lng]}
            radius={radius}
            pathOptions={{
              color: "white",
              weight: 2,
              fillColor: color,
              fillOpacity: 0.85,
            }}
          >
            <Popup minWidth={220}>
              <div className="font-sans">
                <p className="font-bold text-slate-800 text-sm mb-1">{coord.label}</p>
                <p className="text-slate-500 text-xs mb-2">{total} selo(s) filtrado(s) de {allEq.length} total</p>

                <div className="mb-2">
                  <p className="text-xs font-semibold text-slate-600 mb-1">Por Tipo:</p>
                  {Object.entries(sealCounts).map(([type, count]) => (
                    <div key={type} className="flex items-center gap-2 text-xs mb-0.5">
                      <span style={{ background: SEAL_COLORS[type] || "#64748b" }}
                        className="inline-block w-2.5 h-2.5 rounded-full flex-shrink-0" />
                      <span className="text-slate-700">{type}: <strong>{count}</strong></span>
                    </div>
                  ))}
                </div>

                <div>
                  <p className="text-xs font-semibold text-slate-600 mb-1">Por Estado:</p>
                  {Object.entries(statusCounts).map(([st, count]) => (
                    <div key={st} className="flex items-center gap-2 text-xs mb-0.5">
                      <span style={{ background: STATUS_COLORS[st] || "#64748b" }}
                        className="inline-block w-2.5 h-2.5 rounded-full flex-shrink-0" />
                      <span className="text-slate-700">{STATUS_LABELS[st] || st}: <strong>{count}</strong></span>
                    </div>
                  ))}
                </div>
              </div>
            </Popup>
          </CircleMarker>
        );
      })}
    </MapContainer>
  );
}