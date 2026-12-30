import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Loader2, Users, MapPin, Wifi, Smartphone, Monitor, Globe, Navigation, Activity, Clock, Radio } from "lucide-react";
import { cn } from "@/lib/utils";
import { useEffect, useState } from "react";
import { MapContainer, TileLayer, Marker, Popup, Circle } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

const DEFAULT_CENTER = [-25.9692, 32.5732]; // Maputo

const PRESENCE_COLORS = {
  available: "bg-emerald-500/20 text-emerald-300 border-emerald-400/30",
  busy: "bg-red-500/20 text-red-300 border-red-400/30",
  away: "bg-amber-500/20 text-amber-300 border-amber-400/30",
  offline: "bg-slate-500/20 text-slate-300 border-slate-400/30",
  in_meeting: "bg-purple-500/20 text-purple-300 border-purple-400/30",
  dnd: "bg-red-500/20 text-red-300 border-red-400/30",
};

function userIcon(isMoving, isSelected) {
  const color = isMoving ? "#f97316" : "#00ff88";
  return L.divIcon({
    className: "custom-marker",
    html: `<div style="position:relative;width:28px;height:28px;">
      <div style="width:14px;height:14px;border-radius:50%;background:${color};border:2px solid white;box-shadow:0 0 8px ${color};position:absolute;top:7px;left:7px;"></div>
      ${isMoving ? '<div style="position:absolute;top:0;left:0;width:28px;height:28px;border-radius:50%;border:2px solid #f97316;opacity:0.5;animation:pulse-ring 1.5s ease-out infinite;"></div>' : ''}
    </div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

export default function OnlineUsersPanel() {
  const { data: activities = [], isLoading } = useQuery({
    queryKey: ["userActivitiesOnline"],
    queryFn: () => base44.entities.UserActivity.list(),
    refetchInterval: 15000,
  });

  const [selectedUser, setSelectedUser] = useState(null);
  const onlineUsers = activities.filter(a => a.is_online !== false && a.presence_status !== "offline");

  const usersWithGPS = onlineUsers.filter(u => u.gps_lat && u.gps_lng);
  const usersWithIP = onlineUsers.filter(u => !u.gps_lat && u.ip_lat && u.ip_lng);
  const allMapped = [...usersWithGPS, ...usersWithIP];

  const mapCenter = selectedUser
    ? [(selectedUser.gps_lat || selectedUser.ip_lat), (selectedUser.gps_lng || selectedUser.ip_lng)]
    : allMapped.length > 0
    ? [(allMapped[0].gps_lat || allMapped[0].ip_lat), (allMapped[0].gps_lng || allMapped[0].ip_lng)]
    : DEFAULT_CENTER;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="w-6 h-6 animate-spin text-cyan-400" />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* User List */}
      <div className="rounded-2xl border border-slate-700/50 bg-[#161c2d]/80 backdrop-blur-md p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-cyan-400" />
            <h4 className="text-sm font-semibold text-slate-200">Utilizadores Online</h4>
          </div>
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-xs text-emerald-300 font-bold">{onlineUsers.length}</span>
          </div>
        </div>

        {onlineUsers.length === 0 ? (
          <div className="text-center py-8">
            <Users className="w-8 h-8 text-slate-600 mx-auto mb-2" />
            <p className="text-sm text-slate-500">Nenhum utilizador online</p>
          </div>
        ) : (
          <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
            {onlineUsers.map((u) => {
              const hasGPS = !!(u.gps_lat && u.gps_lng);
              const hasIP = !!(u.ip_lat && u.ip_lng);
              const isSel = selectedUser?.id === u.id;
              return (
                <div
                  key={u.id}
                  onClick={() => setSelectedUser(isSel ? null : u)}
                  className={cn(
                    "rounded-xl border p-3 cursor-pointer transition-all",
                    isSel
                      ? "bg-cyan-500/10 border-cyan-400/40 shadow-[0_0_15px_-3px_rgba(0,242,255,0.3)]"
                      : "bg-[#0a0e17]/60 border-slate-700/40 hover:border-slate-600"
                  )}
                >
                  <div className="flex items-center gap-3">
                    <div className="relative flex-shrink-0">
                      <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-cyan-500/30 to-blue-600/30 flex items-center justify-center text-sm font-bold text-cyan-300">
                        {u.user_name?.charAt(0)?.toUpperCase() || "U"}
                      </div>
                      <span className={cn("absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-[#161c2d]",
                        u.is_moving ? "bg-orange-400" : "bg-emerald-400")} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-200 truncate">{u.user_name}</p>
                      <p className="text-xs text-slate-500 truncate">{u.user_email}</p>
                      <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                        <span className={cn("text-[10px] px-1.5 py-0.5 rounded-full border", PRESENCE_COLORS[u.presence_status] || PRESENCE_COLORS.available)}>
                          {u.presence_status || "available"}
                        </span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-slate-700/50 text-slate-400 border border-slate-600/30">
                          {u.user_role}
                        </span>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1 flex-shrink-0">
                      {hasGPS ? (
                        <span className="flex items-center gap-1 text-[10px] text-emerald-400">
                          <Navigation className="w-3 h-3" /> GPS
                        </span>
                      ) : hasIP ? (
                        <span className="flex items-center gap-1 text-[10px] text-cyan-400">
                          <Globe className="w-3 h-3" /> IP
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 text-[10px] text-slate-500">
                          <MapPin className="w-3 h-3" /> —
                        </span>
                      )}
                      {u.is_moving && (
                        <span className="flex items-center gap-1 text-[10px] text-orange-400 animate-pulse">
                          <Activity className="w-3 h-3" /> Movimento
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 mt-2 pt-2 border-t border-slate-700/30 text-[10px]">
                    <div className="flex items-center gap-1 text-slate-400">
                      {u.device === "Mobile" || u.os?.includes("Android") || u.os?.includes("iOS") ? <Smartphone className="w-3 h-3" /> : <Monitor className="w-3 h-3" />}
                      <span className="truncate">{u.device || "—"}</span>
                    </div>
                    <div className="flex items-center gap-1 text-slate-400">
                      <MapPin className="w-3 h-3" />
                      <span className="truncate">{u.city || u.country || "—"}</span>
                    </div>
                    <div className="flex items-center gap-1 text-slate-400">
                      <Clock className="w-3 h-3" />
                      <span className="truncate">{u.last_seen ? timeAgo(u.last_seen) : "—"}</span>
                    </div>
                  </div>

                  {(u.current_page || u.last_action) && (
                    <div className="mt-1.5 text-[10px] text-slate-500 flex items-center gap-1">
                      <Radio className="w-3 h-3 text-cyan-400" />
                      <span className="truncate">{u.current_page || u.last_action}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Map */}
      <div className="rounded-2xl border border-slate-700/50 bg-[#161c2d]/80 backdrop-blur-md p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Radio className="w-5 h-5 text-cyan-400" />
            <h4 className="text-sm font-semibold text-slate-200">Mapa de Localizações em Tempo Real</h4>
          </div>
          <div className="flex items-center gap-3 text-[10px]">
            <span className="flex items-center gap-1 text-emerald-400"><span className="w-2 h-2 rounded-full bg-emerald-400" />GPS</span>
            <span className="flex items-center gap-1 text-cyan-400"><span className="w-2 h-2 rounded-full bg-cyan-400" />IP</span>
            <span className="flex items-center gap-1 text-orange-400"><span className="w-2 h-2 rounded-full bg-orange-400" />Em movimento</span>
          </div>
        </div>

        <div className="rounded-xl overflow-hidden border border-slate-700/50" style={{ height: "500px" }}>
          <MapContainer center={mapCenter} zoom={6} style={{ height: "100%", width: "100%", background: "#0a0e17" }}>
            <TileLayer
              url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
              attribution='&copy; OpenStreetMap &copy; CARTO'
            />
            {allMapped.map((u) => {
              const lat = u.gps_lat || u.ip_lat;
              const lng = u.gps_lng || u.ip_lng;
              const hasGPS = !!(u.gps_lat && u.gps_lng);
              return (
                <Marker key={u.id} position={[lat, lng]} icon={userIcon(u.is_moving, selectedUser?.id === u.id)}>
                  <Popup>
                    <div style={{ minWidth: 180 }}>
                      <p style={{ fontWeight: 700, fontSize: 13, margin: 0 }}>{u.user_name}</p>
                      <p style={{ fontSize: 11, color: "#64748b", margin: "2px 0" }}>{u.user_email}</p>
                      <p style={{ fontSize: 11, margin: "4px 0" }}>Função: {u.user_role || "—"}</p>
                      <p style={{ fontSize: 11, margin: "2px 0" }}>Local: {u.city || u.country || "—"}</p>
                      <p style={{ fontSize: 11, margin: "2px 0" }}>Origem: {hasGPS ? "GPS" : "IP"}</p>
                      {u.gps_accuracy && <p style={{ fontSize: 11, margin: "2px 0" }}>Precisão: ±{u.gps_accuracy}m</p>}
                      {u.is_moving && <p style={{ fontSize: 11, color: "#f97316", margin: "2px 0" }}>Em movimento</p>}
                      <p style={{ fontSize: 11, margin: "2px 0" }}>Dispositivo: {u.device || "—"}</p>
                    </div>
                  </Popup>
                  {u.gps_accuracy && hasGPS && (
                    <Circle center={[lat, lng]} radius={u.gps_accuracy} pathOptions={{ color: "#00ff88", fillColor: "#00ff88", fillOpacity: 0.1 }} />
                  )}
                </Marker>
              );
            })}
          </MapContainer>
        </div>

        <div className="mt-3 grid grid-cols-4 gap-2 text-center">
          <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/20 p-2">
            <p className="text-lg font-bold text-emerald-400">{usersWithGPS.length}</p>
            <p className="text-[10px] text-slate-500">Com GPS</p>
          </div>
          <div className="rounded-lg bg-cyan-500/10 border border-cyan-500/20 p-2">
            <p className="text-lg font-bold text-cyan-400">{usersWithIP.length}</p>
            <p className="text-[10px] text-slate-500">Por IP</p>
          </div>
          <div className="rounded-lg bg-orange-500/10 border border-orange-500/20 p-2">
            <p className="text-lg font-bold text-orange-400">{onlineUsers.filter(u => u.is_moving).length}</p>
            <p className="text-[10px] text-slate-500">Em movimento</p>
          </div>
          <div className="rounded-lg bg-slate-500/10 border border-slate-500/20 p-2">
            <p className="text-lg font-bold text-slate-300">{onlineUsers.length}</p>
            <p className="text-[10px] text-slate-500">Total online</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function timeAgo(iso) {
  if (!iso) return "—";
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "agora";
  if (mins < 60) return `${mins}min`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  return `${Math.floor(hrs / 24)}d`;
}