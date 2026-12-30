import { Circle } from "react-leaflet";

export default function LocationAccuracyCircle({ location, selected }) {
  if (location.type !== "gps" || !location.accuracy || !selected) return null;
  return <Circle center={location.center} radius={location.accuracy} interactive={false}
    pathOptions={{ color: "hsl(var(--primary))", fillColor: "hsl(var(--primary))", fillOpacity: 0.08, weight: 1, dashArray: "5 5" }} />;
}