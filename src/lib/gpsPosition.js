export const GPS_TARGET_ACCURACY = 50;
export const GPS_MAX_AGE = 120000;

export function positionToFix(position, now = Date.now()) {
  const { latitude: lat, longitude: lng, accuracy, speed } = position.coords;
  const timestamp = position.timestamp;
  if (![lat, lng, accuracy, timestamp].every(Number.isFinite)) return null;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180 || accuracy <= 0) return null;
  if (now - timestamp > GPS_MAX_AGE || timestamp > now + 5000) return null;
  return { lat, lng, accuracy, timestamp, speed: Number.isFinite(speed) && speed >= 0 ? speed : null };
}

export function distanceBetweenFixes(a, b) {
  const rad = (value) => value * Math.PI / 180;
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371000 * 2 * Math.asin(Math.sqrt(Math.min(1, h)));
}

export function shouldUseFix(previous, next) {
  if (!previous) return true;
  if (next.timestamp <= previous.timestamp) return false;
  if (next.timestamp - previous.timestamp >= 30000) return true;
  return next.accuracy <= previous.accuracy * 1.25 || distanceBetweenFixes(previous, next) > previous.accuracy + next.accuracy;
}

export function fixMovement(previous, next) {
  if (next.speed != null) return { speed: next.speed, moving: next.speed > 0.5 };
  if (!previous || next.timestamp <= previous.timestamp) return { speed: 0, moving: false };
  const distance = distanceBetweenFixes(previous, next);
  if (distance <= previous.accuracy + next.accuracy) return { speed: 0, moving: false };
  const speed = distance / ((next.timestamp - previous.timestamp) / 1000);
  return { speed, moving: speed > 0.5 };
}