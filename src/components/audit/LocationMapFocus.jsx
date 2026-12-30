import { useEffect } from "react";
import { useMap } from "react-leaflet";
import { latLng } from "leaflet";
import { getActivityLocation } from "@/lib/auditLocations";

export default function LocationMapFocus({ selection, activities, now }) {
  const map = useMap();
  const activity = selection && activities.find((item) => item.id === selection.id);
  const location = activity && getActivityLocation(activity, now);
  const latitude = location?.center[0] ?? selection?.center[0];
  const longitude = location?.center[1] ?? selection?.center[1];
  const accuracy = location?.accuracy;
  const zoom = location?.type === "ip" ? 13 : selection?.zoom;
  useEffect(() => {
    let frame;
    const resize = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => map.invalidateSize({ pan: false }));
    };
    const observer = new ResizeObserver(resize);
    observer.observe(map.getContainer());
    resize();
    return () => { observer.disconnect(); cancelAnimationFrame(frame); };
  }, [map]);
  useEffect(() => {
    if (latitude == null || longitude == null) return;
    map.invalidateSize({ pan: false });
    map.stop();
    const center = latLng(latitude, longitude);
    if (accuracy) map.fitBounds(center.toBounds(accuracy * 2), { padding: [40, 40], maxZoom: zoom, animate: false });
    else map.setView(center, zoom, { animate: false });
  }, [map, latitude, longitude, accuracy, zoom, selection?.key]);
  return null;
}