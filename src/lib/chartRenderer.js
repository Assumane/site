/**
 * Canvas-based chart renderer for embedding charts as PNG images in
 * exported Word documents. Returns base64 PNG data URLs.
 */

const CHART_COLORS = ["#213773", "#3B82F6", "#F59E0B", "#EF4444", "#22C55E", "#A855F7", "#EC4899", "#14B8A6"];

export function renderBarChart(data, options = {}) {
  const { width = 800, height = 400, title } = options;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, width, height);

  let yOffset = 20;
  if (title) {
    ctx.fillStyle = "#213773";
    ctx.font = "bold 16px sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(title, 20, 28);
    yOffset = 45;
  }

  if (!data || data.length === 0) {
    ctx.fillStyle = "#94A3B8";
    ctx.font = "14px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Sem dados para apresentar", width / 2, height / 2);
    return canvas.toDataURL("image/png");
  }

  const chartX = 120;
  const chartY = yOffset + 10;
  const chartW = width - 140;
  const chartH = height - yOffset - 50;

  const maxVal = Math.max(...data.map((d) => d.value), 1);
  const slotH = chartH / data.length;
  const barH = Math.max(slotH * 0.65, 6);

  // Grid
  ctx.strokeStyle = "#E2E8F0";
  ctx.lineWidth = 1;
  for (let i = 0; i <= 5; i++) {
    const y = chartY + (chartH / 5) * i;
    ctx.beginPath();
    ctx.moveTo(chartX, y);
    ctx.lineTo(chartX + chartW, y);
    ctx.stroke();
  }

  // Bars
  data.forEach((item, i) => {
    const y = chartY + i * slotH + (slotH - barH) / 2;
    const w = (item.value / maxVal) * chartW;
    ctx.fillStyle = CHART_COLORS[i % CHART_COLORS.length];
    ctx.fillRect(chartX, y, w, barH);

    // Label
    ctx.fillStyle = "#475569";
    ctx.font = "11px sans-serif";
    ctx.textAlign = "right";
    ctx.fillText(String(item.name).substring(0, 18), chartX - 6, y + barH / 2 + 4);

    // Value
    ctx.fillStyle = "#0F172A";
    ctx.font = "bold 11px sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(String(item.value), chartX + w + 5, y + barH / 2 + 4);
  });

  return canvas.toDataURL("image/png");
}

export function renderPieChart(data, options = {}) {
  const { width = 600, height = 400, title } = options;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, width, height);

  let yOffset = 20;
  if (title) {
    ctx.fillStyle = "#213773";
    ctx.font = "bold 16px sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(title, 20, 28);
    yOffset = 45;
  }

  if (!data || data.length === 0) {
    ctx.fillStyle = "#94A3B8";
    ctx.font = "14px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Sem dados para apresentar", width / 2, height / 2);
    return canvas.toDataURL("image/png");
  }

  const cx = width * 0.3;
  const cy = yOffset + (height - yOffset - 20) / 2;
  const r = Math.min(width * 0.25, (height - yOffset - 40) / 2);

  const total = data.reduce((s, d) => s + d.value, 0) || 1;

  let angle = -Math.PI / 2;
  data.forEach((item, i) => {
    const slice = (item.value / total) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, angle, angle + slice);
    ctx.closePath();
    ctx.fillStyle = CHART_COLORS[i % CHART_COLORS.length];
    ctx.fill();
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 2;
    ctx.stroke();
    angle += slice;
  });

  // Legend
  const legendX = width * 0.58;
  let legendY = yOffset + 10;
  data.forEach((item, i) => {
    ctx.fillStyle = CHART_COLORS[i % CHART_COLORS.length];
    ctx.fillRect(legendX, legendY, 12, 12);
    ctx.fillStyle = "#1E293B";
    ctx.font = "11px sans-serif";
    ctx.textAlign = "left";
    const pctVal = ((item.value / total) * 100).toFixed(1);
    ctx.fillText(`${item.name}: ${item.value} (${pctVal}%)`, legendX + 18, legendY + 10);
    legendY += 20;
  });

  return canvas.toDataURL("image/png");
}

export function renderLineChart(data, options = {}) {
  const { width = 800, height = 400, title } = options;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, width, height);

  let yOffset = 20;
  if (title) {
    ctx.fillStyle = "#213773";
    ctx.font = "bold 16px sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(title, 20, 28);
    yOffset = 45;
  }

  if (!data || data.length < 2) {
    ctx.fillStyle = "#94A3B8";
    ctx.font = "14px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Dados insuficientes para evolução temporal", width / 2, height / 2);
    return canvas.toDataURL("image/png");
  }

  const chartX = 60;
  const chartY = yOffset + 10;
  const chartW = width - 80;
  const chartH = height - yOffset - 50;

  const maxVal = Math.max(...data.map((d) => d.value), 1);

  // Grid
  ctx.strokeStyle = "#E2E8F0";
  ctx.lineWidth = 1;
  for (let i = 0; i <= 5; i++) {
    const y = chartY + (chartH / 5) * i;
    ctx.beginPath();
    ctx.moveTo(chartX, y);
    ctx.lineTo(chartX + chartW, y);
    ctx.stroke();
  }

  // Area fill
  ctx.fillStyle = "rgba(33, 55, 115, 0.1)";
  ctx.beginPath();
  ctx.moveTo(chartX, chartY + chartH);
  data.forEach((item, i) => {
    const x = chartX + (chartW / (data.length - 1)) * i;
    const y = chartY + chartH - (item.value / maxVal) * chartH;
    ctx.lineTo(x, y);
  });
  ctx.lineTo(chartX + chartW, chartY + chartH);
  ctx.closePath();
  ctx.fill();

  // Line
  ctx.strokeStyle = "#213773";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  data.forEach((item, i) => {
    const x = chartX + (chartW / (data.length - 1)) * i;
    const y = chartY + chartH - (item.value / maxVal) * chartH;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();

  // Points + labels
  ctx.fillStyle = "#3B82F6";
  data.forEach((item, i) => {
    const x = chartX + (chartW / (data.length - 1)) * i;
    const y = chartY + chartH - (item.value / maxVal) * chartH;
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fill();

    // Value label
    ctx.fillStyle = "#0F172A";
    ctx.font = "bold 10px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(String(item.value), x, y - 8);
    ctx.fillStyle = "#3B82F6";
  });

  // X labels
  ctx.fillStyle = "#475569";
  ctx.font = "10px sans-serif";
  ctx.textAlign = "center";
  data.forEach((item, i) => {
    const x = chartX + (chartW / (data.length - 1)) * i;
    ctx.fillText(String(item.name), x, chartY + chartH + 16);
  });

  return canvas.toDataURL("image/png");
}

/** Convert a data URL to Uint8Array for embedding in docx ImageRun */
export function dataUrlToUint8Array(dataUrl) {
  const base64 = dataUrl.split(",")[1];
  const binaryString = atob(base64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}