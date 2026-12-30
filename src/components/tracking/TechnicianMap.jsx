import { useEffect, useRef } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";

// Fix default marker icons
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

const STATUS_COLORS = {
  available: "#22c55e",
  busy: "#f59e0b",
  off_duty: "#94a3b8",
};

const STATUS_LABELS = {
  available: "Disponível",
  busy: "Ocupado",
  off_duty: "Folga",
};

function createTechIcon(color) {
  return L.divIcon({
    html: `<div style="
      width:34px;height:34px;border-radius:50%;
      background:${color};border:3px solid white;
      box-shadow:0 2px 8px rgba(0,0,0,0.4);
      display:flex;align-items:center;justify-content:center;
    ">
      <svg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='white'>
        <path d='M12 12c2.7 0 4.8-2.1 4.8-4.8S14.7 2.4 12 2.4 7.2 4.5 7.2 7.2 9.3 12 12 12zm0 2.4c-3.2 0-9.6 1.6-9.6 4.8v2.4h19.2v-2.4c0-3.2-6.4-4.8-9.6-4.8z'/>
      </svg>
    </div>`,
    className: "",
    iconSize: [34, 34],
    iconAnchor: [17, 34],
    popupAnchor: [0, -36],
  });
}

function FitBounds({ technicians }) {
  const map = useMap();
  useEffect(() => {
    const points = technicians.filter(t => t.gps_lat && t.gps_lng).map(t => [t.gps_lat, t.gps_lng]);
    if (points.length > 0) {
      map.fitBounds(points, { padding: [40, 40], maxZoom: 14 });
    }
  }, [technicians, map]);
  return null;
}

export default function TechnicianMap({ technicians }) {
  const withGps = technicians.filter(t => t.gps_lat && t.gps_lng);

  // Mozambique center
  const center = [-18.665695, 35.529562];

  return (
    <MapContainer
      center={center}
      zoom={6}
      style={{ height: "100%", width: "100%", borderRadius: "0.75rem" }}
      className="z-0"
    >
      <TileLayer
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='© <a href="https://www.openstreetmap.org/">OpenStreetMap</a>'
      />
      <FitBounds technicians={withGps} />
      {withGps.map(tech => {
        const color = STATUS_COLORS[tech.status] || STATUS_COLORS.available;
        const updatedAgo = tech.gps_updated_at
          ? formatDistanceToNow(new Date(tech.gps_updated_at), { addSuffix: true, locale: ptBR })
          : "desconhecido";
        return (
          <Marker key={tech.id} position={[tech.gps_lat, tech.gps_lng]} icon={createTechIcon(color)}>
            <Popup>
              <div className="min-w-[160px]">
                <p className="font-bold text-slate-800">{tech.name}</p>
                <p className="text-xs text-slate-500">{tech.corridor} · {tech.training_area || "—"}</p>
                <span style={{ background: color }} className="inline-block mt-1 text-white text-xs px-2 py-0.5 rounded-full">
                  {STATUS_LABELS[tech.status] || tech.status}
                </span>
                <p className="text-xs text-slate-400 mt-1">Actualizado {updatedAgo}</p>
                <p className="text-xs text-slate-400">
                  {tech.gps_lat?.toFixed(5)}, {tech.gps_lng?.toFixed(5)}
                </p>
              </div>
            </Popup>
          </Marker>
        );
      })}
    </MapContainer>
  );
}