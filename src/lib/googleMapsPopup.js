import { formatLocationTime } from "@/lib/auditLocations";

function esc(v) {
  if (!v) return "";
  const el = document.createElement("span");
  el.textContent = String(v);
  return el.innerHTML;
}

export function buildPopupHTML(activity, location, statusKey, color, t, lang) {
  const moving = statusKey === "moving";
  const initials = (activity.user_name || "?")
    .split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2);
  const locale = lang === "en" ? "en-GB" : "pt-MZ";
  const coords = location.center.map((v) => v.toFixed(6)).join(", ");
  const statusLabel = t(`audit.map.${statusKey === "offline" ? "offline" : moving ? "moving" : "stationary"}`);
  const locTypeKey = location.stale ? "audit.map.last_location"
    : location.type === "gps" && !location.precise ? "audit.map.low_accuracy"
    : `audit.map.${location.type}`;
  const locTypeLabel = t(locTypeKey);

  let details = `<div class="gm-row"><span>\u{1F4CD}</span><span class="gm-mono">${esc(coords)}</span></div>`;
  if (location.type === "gps") {
    const accText = location.accuracy
      ? `${t("audit.map.accuracy")}: \u00B1${Math.ceil(location.accuracy)} m`
      : t("audit.map.accuracy_unknown");
    details += `<div class="gm-row"><span>\u{1F3AF}</span><span>${esc(accText)}</span></div>`;
    details += `<div class="gm-row"><span>\u26A1</span><span>${Math.max(0, Number(activity.gps_speed) || 0).toFixed(1)} m/s</span></div>`;
  }
  details += `<div class="gm-row"><span>\u{1F551}</span><span>${esc(formatLocationTime(location.time, locale))}</span></div>`;
  if (location.type === "ip") {
    details += `<div class="gm-row"><span>\u{1F310}</span><span>${esc([activity.city, activity.country].filter(Boolean).join(", ") || "-")}</span></div>`;
  }
  details += `<div class="gm-row"><span>\u{1F4F1}</span><span>${esc(activity.device || "-")} \u00B7 ${esc(activity.browser || "-")}</span></div>`;
  details += `<div class="gm-row"><span>\u{1F441}</span><span>${esc(t("audit.map.last_seen"))}: ${esc(formatLocationTime(activity.last_seen, locale))}</span></div>`;

  let notes = "";
  if (location.type === "ip") notes += `<div class="gm-note gm-note-amber">${esc(t("audit.map.ip_note"))}</div>`;
  if (location.stale) notes += `<div class="gm-note gm-note-violet">${esc(t("audit.map.stale_note"))}</div>`;
  if (location.type === "gps" && !location.stale && !location.precise) {
    const lowAcc = location.accuracy
      ? t("audit.map.gps_low_accuracy", { accuracy: Math.ceil(location.accuracy) })
      : t("audit.map.accuracy_unknown");
    notes += `<div class="gm-note gm-note-muted">${esc(lowAcc)}</div>`;
  }

  const externalUrl = `https://www.google.com/maps?q=${location.center.join(",")}`;
  return `<div class="gm-popup">
    <div class="gm-header">
      <div class="gm-avatar" style="background:${color}">${esc(initials)}</div>
      <div class="gm-info">
        <div class="gm-name">${esc(activity.user_name)}</div>
        <div class="gm-meta">${esc(activity.user_role || "-")} \u00B7 ${esc(activity.user_email || "")}</div>
      </div>
    </div>
    <div class="gm-badges">
      <span class="gm-badge" style="background:${color}1a;color:${color}"><span class="gm-dot" style="background:${color}"></span>${esc(statusLabel)}</span>
      <span class="gm-badge gm-badge-muted">${esc(locTypeLabel)}</span>
    </div>
    <div class="gm-details">${details}</div>
    ${notes}
    <a class="gm-btn" href="${esc(externalUrl)}" target="_blank" rel="noopener noreferrer">\u{1F517} ${esc(t("audit.map.external"))}</a>
  </div>`;
}