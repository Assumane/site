import { useEffect, useRef, useState } from "react";
import { base44 } from "@/api/base44Client";
import { useTranslation } from "@/lib/i18n";
import { getActivityLocation, isActivityOnline, activityIsMoving } from "@/lib/auditLocations";
import { buildPopupHTML } from "@/lib/googleMapsPopup";
import { Map, Satellite, Building2 } from "lucide-react";
import { cn } from "@/lib/utils";
import GoogleMapsStatus from "@/components/audit/GoogleMapsStatus";
import GoogleMapsFallback from "@/components/audit/GoogleMapsFallback";

const STATUS_COLORS = {
  moving: "#22c55e",
  stationary: "#3b82f6",
  offline: "#64748b",
  ip: "#f59e0b",
  stale: "#a78bfa",
};

const LAYERS = [
  { key: "streets", id: "roadmap", icon: Map, tKey: "audit.map.streets" },
  { key: "satellite", id: "satellite", icon: Satellite, tKey: "audit.map.satellite" },
  { key: "neighborhoods", id: "hybrid", icon: Building2, tKey: "audit.map.neighborhoods" },
];

let apiPromise = null;

function loadGoogleMaps(apiKey) {
  if (window.google?.maps?.Map) return Promise.resolve();
  if (apiPromise) return apiPromise;
  apiPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    const fail = () => {
      clearTimeout(timer);
      delete window.__sigmaGoogleMapsReady;
      script.remove();
      apiPromise = null;
      reject(new Error("load_failed"));
    };
    const timer = setTimeout(fail, 20000);
    window.__sigmaGoogleMapsReady = () => {
      clearTimeout(timer);
      delete window.__sigmaGoogleMapsReady;
      resolve();
    };
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&v=weekly&loading=async&callback=__sigmaGoogleMapsReady`;
    script.async = true;
    script.onerror = fail;
    document.head.appendChild(script);
  });
  return apiPromise;
}

function markerIcon(color, size, selected) {
  const stroke = selected ? 3 : 2;
  const dim = size * 2 + stroke * 2;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${dim}" height="${dim}"><circle cx="${dim / 2}" cy="${dim / 2}" r="${size}" fill="${color}" fill-opacity="0.9" stroke="white" stroke-width="${stroke}"/></svg>`;
  return {
    url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`,
    scaledSize: new window.google.maps.Size(dim, dim),
  };
}

export default function GoogleMapsCanvas({ activities, selection, now }) {
  const { t, lang } = useTranslation();
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef([]);
  const overlaysRef = useRef([]);
  const infoRef = useRef(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [mapType, setMapType] = useState("satellite");

  // Load API key + script, create map once
  useEffect(() => {
    let cancelled = false;
    let googleAuthFailed = false;
    const previousAuthFailure = window.gm_authFailure;
    const handleAuthFailure = () => {
      googleAuthFailed = true;
      if (!cancelled) {
        setError("load_failed");
        setLoading(false);
      }
    };
    window.gm_authFailure = handleAuthFailure;
    (async () => {
      try {
        const res = await base44.functions.invoke("getGoogleMapsKey", {});
        const apiKey = res.data?.apiKey;
        if (!apiKey) throw new Error("key_missing");
        await loadGoogleMaps(apiKey);
        if (cancelled || googleAuthFailed) return;
        const first = activities.find((a) => isActivityOnline(a, now) && getActivityLocation(a, now));
        const loc = first && getActivityLocation(first, now);
        mapRef.current = new window.google.maps.Map(containerRef.current, {
          center: loc ? { lat: loc.center[0], lng: loc.center[1] } : { lat: -18.6657, lng: 35.5296 },
          zoom: loc ? 13 : 6,
          mapTypeId: "satellite",
          mapTypeControl: false,
          streetViewControl: true,
          fullscreenControl: true,
          zoomControl: true,
          gestureHandling: "greedy",
        });
        infoRef.current = new window.google.maps.InfoWindow();
        setLoading(false);
      } catch (e) {
        if (!cancelled) {
          const missingKey = e.message === "key_missing" || e.response?.data?.error?.includes("Google Maps API key not configured");
          setError(missingKey ? "key_missing" : "load_failed");
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
      if (window.gm_authFailure === handleAuthFailure) window.gm_authFailure = previousAuthFailure;
      markersRef.current.forEach((m) => m.setMap(null));
      overlaysRef.current.forEach((o) => o.setMap(null));
      markersRef.current = [];
      overlaysRef.current = [];
    };
  }, []);

  // Switch map type
  useEffect(() => {
    if (mapRef.current) mapRef.current.setMapTypeId(LAYERS.find((layer) => layer.key === mapType)?.id || "satellite");
  }, [mapType]);

  // Render markers when activities change
  useEffect(() => {
    if (!mapRef.current || loading || error) return;
    const g = window.google.maps;
    markersRef.current.forEach((m) => m.setMap(null));
    overlaysRef.current.forEach((o) => o.setMap(null));
    markersRef.current = [];
    overlaysRef.current = [];

    activities.forEach((activity) => {
      const location = getActivityLocation(activity, now);
      if (!location) return;
      const online = isActivityOnline(activity, now);
      const moving = activityIsMoving(activity, now);
      const selected = selection?.id === activity.id;
      const statusKey = !online ? "offline" : moving ? "moving" : location.type === "ip" ? "ip" : location.stale ? "stale" : "stationary";
      const color = STATUS_COLORS[statusKey];
      const size = selected ? 13 : online ? 9 : 6;

      const marker = new g.Marker({
        position: { lat: location.center[0], lng: location.center[1] },
        map: mapRef.current,
        icon: markerIcon(color, size, selected),
        zIndex: selected ? 1000 : 1,
        title: activity.user_name,
      });

      marker.addListener("click", () => {
        if (!infoRef.current) return;
        infoRef.current.setContent(buildPopupHTML(activity, location, statusKey, color, t, lang));
        infoRef.current.open(mapRef.current, marker);
      });

      if (location.type === "gps" && location.accuracy && selected) {
        overlaysRef.current.push(new g.Circle({
          map: mapRef.current,
          center: { lat: location.center[0], lng: location.center[1] },
          radius: location.accuracy,
          fillColor: "#51689a",
          fillOpacity: 0.08,
          strokeColor: "#51689a",
          strokeOpacity: 0.6,
          strokeWeight: 1,
          clickable: false,
        }));
      }

      if (moving) {
        overlaysRef.current.push(new g.Circle({
          map: mapRef.current,
          center: { lat: location.center[0], lng: location.center[1] },
          radius: size * 8,
          fillColor: color,
          fillOpacity: 0.06,
          strokeColor: color,
          strokeOpacity: 0.3,
          strokeWeight: 1,
          clickable: false,
        }));
      }

      if (selected && infoRef.current) {
        infoRef.current.setContent(buildPopupHTML(activity, location, statusKey, color, t, lang));
        infoRef.current.open(mapRef.current, marker);
      }

      markersRef.current.push(marker);
    });
  }, [activities, selection, now, loading, error, t, lang]);

  // Focus on selection
  useEffect(() => {
    if (!mapRef.current || loading || error || !selection) return;
    const activity = activities.find((a) => a.id === selection.id);
    const location = activity && getActivityLocation(activity, now);
    const lat = location?.center[0] ?? selection.center[0];
    const lng = location?.center[1] ?? selection.center[1];
    const accuracy = location?.accuracy;
    const zoom = location?.type === "ip" ? 13 : selection.zoom || 17;
    if (lat == null || lng == null) return;
    if (accuracy) {
      const bounds = new window.google.maps.Circle({ center: { lat, lng }, radius: accuracy }).getBounds();
      mapRef.current.fitBounds(bounds, 40);
    } else {
      mapRef.current.setCenter({ lat, lng });
      mapRef.current.setZoom(zoom);
    }
  }, [selection?.key, loading, error, activities, now]);

  if (error) return <GoogleMapsFallback activities={activities} selection={selection} now={now} />;

  return (
    <div className="relative h-[560px] overflow-hidden rounded-2xl border border-border bg-card shadow-lg" aria-busy={loading}>
      <div ref={containerRef} className="h-full w-full" />
      <GoogleMapsStatus loading={loading} error={error} />
      {!loading && !error && <div className="absolute right-3 top-3 z-[1000] rounded-xl border border-white/10 bg-slate-900/80 p-1 shadow-xl backdrop-blur-md"
        onPointerDown={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}>
        <div className="flex gap-0.5">
          {LAYERS.map((layer) => {
            const Icon = layer.icon;
            const active = layer.key === mapType;
            return (
              <button key={layer.key} type="button" aria-pressed={active}
                title={t(layer.tKey)}
                onClick={(e) => { e.stopPropagation(); setMapType(layer.key); }}
                className={cn("flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-all duration-200",
                  active ? "bg-primary text-primary-foreground shadow-md" : "text-slate-300 hover:bg-white/10 hover:text-white")}>
                <Icon className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{t(layer.tKey)}</span>
              </button>
            );
          })}
        </div>
      </div>}
    </div>
  );
}