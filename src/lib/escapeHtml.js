// Shared HTML escaper for print/PDF generators that build HTML strings
// (document.write, iframe.contentDocument.write). Entity fields are
// user-controlled (technicians/gestors can edit them), so any value
// interpolated into HTML must be escaped to prevent stored XSS.
export function escapeHtml(value) {
  if (value === null || value === undefined) return "";
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}