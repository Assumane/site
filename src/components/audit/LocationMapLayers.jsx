import { useState } from "react";
import LocationMapTiles from "@/components/audit/LocationMapTiles";
import { Building2, Map, Satellite } from "lucide-react";
import { useTranslation } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const OSM = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const OSM_ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

const LAYERS = {
  streets: {
    icon: Map,
    url: OSM,
    native: 19,
    attribution: OSM_ATTR,
    dark: false,
  },
  satellite: {
    icon: Satellite,
    // Missing Esri tiles otherwise arrive as successful grey placeholder images.
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}?blankTile=false",
    // Higher view zoom enlarges these tiles instead of requesting missing detail.
    native: 16,
    attribution: "Tiles &copy; Esri, Maxar, Earthstar Geographics",
    dark: true,
    labels: "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}?blankTile=false",
  },
  neighborhoods: {
    icon: Building2,
    url: "https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png",
    native: 19,
    attribution: OSM_ATTR + " &copy; HOT",
    dark: false,
  },
};

export default function LocationMapLayers({ initialLayer = "satellite" }) {
  const { t } = useTranslation();
  const [style, setStyle] = useState(initialLayer);
  const [failed, setFailed] = useState(false);
  const layer = failed ? LAYERS.streets : LAYERS[style];

  const handleTileError = () => setFailed(true);

  return (
    <>
      <LocationMapTiles key={`${style}-${failed}`} layer={layer} onTileError={handleTileError} />

      {/* Modern segmented layer control */}
      <div
        className="absolute right-3 top-3 z-[1000] rounded-xl border border-white/10 bg-slate-900/80 p-1 shadow-xl backdrop-blur-md"
        onPointerDown={(e) => e.stopPropagation()}
        onDoubleClick={(e) => e.stopPropagation()}
      >
        <div className="flex gap-0.5">
          {Object.entries(LAYERS).map(([key, val]) => {
            const Icon = val.icon;
            const active = key === (failed ? "streets" : style);
            return (
              <button
                key={key}
                type="button"
                aria-pressed={active}
                title={t(`audit.map.${key}`)}
                onClick={(e) => {
                  e.stopPropagation();
                  setStyle(key);
                  setFailed(false);
                }}
                className={cn(
                  "flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-all duration-200",
                  active
                    ? "bg-primary text-primary-foreground shadow-md"
                    : "text-slate-300 hover:bg-white/10 hover:text-white"
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{t(`audit.map.${key}`)}</span>
              </button>
            );
          })}
        </div>
      </div>

      {failed && (
        <div className="absolute bottom-12 left-3 right-3 z-[1000] rounded-lg border border-amber-400/30 bg-amber-950/80 px-4 py-2.5 text-xs text-amber-200 shadow-lg backdrop-blur-sm">
          {t(style === "streets" ? "audit.map.tiles_unavailable" : "audit.map.tiles_fallback")}
        </div>
      )}
    </>
  );
}