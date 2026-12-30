// Validates that a URL is safe to open in a new tab / use as a media source.
// Only http(s) is allowed — blocks javascript:, data:, blob:, vbscript:,
// file: schemes that would execute in the app's origin. Chat file_url is
// client-supplied (ChatMessage create is open), so a javascript: URL clicked
// via window.open or an anchor would run as the viewing user.
export function isSafeUrl(url) {
  if (!url || typeof url !== "string") return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  // Allow only http: and https: absolute URLs. Relative URLs are also safe.
  if (/^https?:\/\//i.test(trimmed)) return true;
  if (trimmed.startsWith("/")) return true;
  return false;
}