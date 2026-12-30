import { GPS_TARGET_ACCURACY } from "@/lib/gpsPosition";

const PRESENCE_AGE = 120000;

export function isActivityOnline(activity, now = Date.now()) {
  const seen = Date.parse(activity.last_seen);
  return activity.is_online !== false && Number.isFinite(seen) && now - seen < PRESENCE_AGE;
}

function coordinates(lat, lng) {
  if (lat == null || lng == null || lat === "" || lng === "") return null;
  const center = [Number(lat), Number(lng)];
  return center.every(Number.isFinite) && Math.abs(center[0]) <= 90 && Math.abs(center[1]) <= 180 ? center : null;
}

export function getActivityLocation(activity, now = Date.now()) {
  const gps = coordinates(activity.gps_lat, activity.gps_lng);
  const ip = coordinates(activity.ip_lat, activity.ip_lng);
  const captured = Date.parse(activity.gps_captured_at);
  const fresh = Number.isFinite(captured) && captured <= Math.max(now, Date.now()) + 5000 && now - captured < PRESENCE_AGE && (!activity.gps_status || activity.gps_status === "captured");
  const accuracy = Number.isFinite(activity.gps_accuracy) && activity.gps_accuracy > 0 ? activity.gps_accuracy : null;
  if (gps) return { center: gps, type: "gps", stale: !fresh, time: activity.gps_captured_at, accuracy, precise: accuracy != null && accuracy <= GPS_TARGET_ACCURACY };
  if (ip) return { center: ip, type: "ip", stale: false, time: activity.login_time, accuracy: null, precise: false };
  return null;
}

export function activityIsMoving(activity, now = Date.now()) {
  const location = getActivityLocation(activity, now);
  return activity.is_moving === true && location?.type === "gps" && !location.stale;
}

export function formatLocationTime(value, locale = "pt-MZ") {
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? new Date(timestamp).toLocaleString(locale) : "-";
}