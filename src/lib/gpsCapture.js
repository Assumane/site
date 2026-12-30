// Captura automática da localização GPS real do dispositivo no momento do login.
// Solicita autorização ao utilizador; nunca substitui coordenadas manuais.
// Retorna sempre um objecto com status — nunca lança exceções.

export async function captureGPS(timeoutMs = 10000) {
  if (typeof navigator === "undefined" || !navigator.geolocation) {
    return { status: "unsupported", lat: null, lng: null, accuracy: null, captured_at: null };
  }
  return new Promise((resolve) => {
    let settled = false;
    const done = (result) => { if (!settled) { settled = true; resolve(result); } };
    const timer = setTimeout(() => done({ status: "unavailable", lat: null, lng: null, accuracy: null, captured_at: null }), timeoutMs);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        clearTimeout(timer);
        done({
          status: "captured",
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          captured_at: new Date().toISOString(),
        });
      },
      (err) => {
        clearTimeout(timer);
        const status = err.code === err.PERMISSION_DENIED ? "denied" : "unavailable";
        done({ status, lat: null, lng: null, accuracy: null, captured_at: null });
      },
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 0 }
    );
  });
}