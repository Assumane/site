import { MapContainer } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import LocationMapFocus from "@/components/audit/LocationMapFocus";
import LocationMapLayers from "@/components/audit/LocationMapLayers";
import UserLocationMarker from "@/components/audit/UserLocationMarker";
import { getActivityLocation, isActivityOnline } from "@/lib/auditLocations";

export default function AuditLocationsCanvas({ activities, selection, now, initialLayer = "satellite" }) {
  const first = activities.find((a) => isActivityOnline(a, now) && getActivityLocation(a, now));
  const location = first && getActivityLocation(first, now);
  return (
    <div className="relative isolate h-[560px] overflow-hidden rounded-2xl border border-border shadow-lg">
      <MapContainer
        center={location?.center || [-18.6657, 35.5296]}
        zoom={location ? 13 : 6}
        minZoom={2}
        maxZoom={19}
        zoomControl={true}
        className="h-full w-full"
        attributionControl
      >
        <LocationMapLayers initialLayer={initialLayer} />
        <LocationMapFocus selection={selection} activities={activities} now={now} />
        {activities.map((activity) => (
          <UserLocationMarker key={activity.id} activity={activity} selection={selection} now={now} />
        ))}
      </MapContainer>
    </div>
  );
}