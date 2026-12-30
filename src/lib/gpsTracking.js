import { base44 } from "@/api/base44Client";
import { getActivityId, onActivityReady } from "@/lib/auditTracker";
import { GPS_TARGET_ACCURACY, positionToFix, shouldUseFix, fixMovement } from "@/lib/gpsPosition";

let snapshot = { status: "idle", accuracy: null };
const listeners = new Set();
let restartCapture = () => {};
export const getGPSStatus = () => snapshot;
export const subscribeGPSStatus = (listener) => { listeners.add(listener); return () => listeners.delete(listener); };
export const refreshGPS = () => restartCapture();
function publish(status, accuracy = snapshot.accuracy) {
  snapshot = { status, accuracy };
  listeners.forEach((listener) => listener());
}

export function startGPSTracking() {
  if (!navigator.geolocation) { publish("unsupported"); return () => {}; }
  let active = true, watchId = null, timer = null, pending = null, saving = false;
  let previous = null, lastWrite = 0, generation = 0;

  // Keep a trailing update: an early GPS fix must survive session initialization
  // and a more accurate fix must not be discarded by the write throttle.
  const flush = async () => {
    clearTimeout(timer);
    timer = null;
    if (!active || saving || !pending || !getActivityId()) return;
    const delay = 5000 - (Date.now() - lastWrite);
    if (delay > 0) { timer = setTimeout(flush, delay); return; }
    const payload = pending, activityId = getActivityId(), version = generation;
    pending = null;
    saving = true;
    lastWrite = Date.now();
    try {
      await base44.entities.UserActivity.update(activityId, payload);
      if (active && version === generation && !pending && payload.gps_status === "captured") {
        publish(payload.gps_accuracy <= GPS_TARGET_ACCURACY ? "captured" : "low_accuracy", payload.gps_accuracy);
      }
    } catch {
      if (active && version === generation) publish("save_error");
    } finally {
      saving = false;
      if (active && pending) flush();
    }
  };

  const restart = () => {
    if (!active) return;
    clearTimeout(timer);
    pending = null;
    if (watchId != null) navigator.geolocation.clearWatch(watchId);
    const version = ++generation;
    publish("acquiring");
    watchId = navigator.geolocation.watchPosition((position) => {
      if (!active || version !== generation) return;
      const fix = positionToFix(position);
      if (!fix || !shouldUseFix(previous, fix)) return;
      const movement = fixMovement(previous, fix);
      previous = fix;
      pending = {
        gps_lat: fix.lat, gps_lng: fix.lng, gps_accuracy: fix.accuracy,
        gps_captured_at: new Date(fix.timestamp).toISOString(), gps_status: "captured",
        gps_speed: movement.speed, is_moving: movement.moving, last_seen: new Date().toISOString(),
      };
      if (snapshot.status === "acquiring" || snapshot.status === "idle") publish("saving", fix.accuracy);
      flush();
    }, (error) => {
      if (!active || version !== generation) return;
      const status = error.code === 1 ? "denied" : "unavailable";
      pending = { gps_status: status, is_moving: false };
      publish(status);
      flush();
    }, { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 });
  };

  const unsubscribe = onActivityReady(flush);
  restartCapture = restart;
  restart();
  return () => {
    active = false;
    generation += 1;
    clearTimeout(timer);
    if (watchId != null) navigator.geolocation.clearWatch(watchId);
    unsubscribe();
    if (restartCapture === restart) restartCapture = () => {};
    publish("idle", null);
  };
}