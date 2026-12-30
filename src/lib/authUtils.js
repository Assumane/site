const BASE32_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function base32Encode(bytes) {
  let result = "", buffer = 0, bitsLeft = 0;
  for (const byte of bytes) {
    buffer = (buffer << 8) | byte;
    bitsLeft += 8;
    while (bitsLeft >= 5) {
      result += BASE32_CHARS[(buffer >> (bitsLeft - 5)) & 0x1f];
      bitsLeft -= 5;
    }
  }
  if (bitsLeft > 0) result += BASE32_CHARS[(buffer << (5 - bitsLeft)) & 0x1f];
  return result;
}

export function base32Decode(str) {
  const bytes = [];
  let buffer = 0, bitsLeft = 0;
  for (const char of str.toUpperCase().replace(/[^A-Z2-7]/g, "")) {
    const value = BASE32_CHARS.indexOf(char);
    if (value === -1) continue;
    buffer = (buffer << 5) | value;
    bitsLeft += 5;
    if (bitsLeft >= 8) {
      bytes.push((buffer >> (bitsLeft - 8)) & 0xff);
      bitsLeft -= 8;
    }
  }
  return new Uint8Array(bytes);
}

export function generateSecret(length = 20) {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return base32Encode(bytes);
}

export async function generateTOTP(secret, time = Date.now()) {
  const counter = Math.floor(Math.floor(time / 1000) / 30);
  const keyBytes = base32Decode(secret);
  const buffer = new ArrayBuffer(8);
  const view = new DataView(buffer);
  view.setUint32(0, Math.floor(counter / 0x100000000));
  view.setUint32(4, counter);
  const key = await crypto.subtle.importKey("raw", keyBytes, { name: "HMAC", hash: "SHA-1" }, false, ["sign"]);
  const hmac = new Uint8Array(await crypto.subtle.sign("HMAC", key, buffer));
  const offset = hmac[hmac.length - 1] & 0xf;
  const code = ((hmac[offset] & 0x7f) << 24) | ((hmac[offset + 1] & 0xff) << 16) | ((hmac[offset + 2] & 0xff) << 8) | (hmac[offset + 3] & 0xff);
  return (code % 1000000).toString().padStart(6, "0");
}

export async function verifyTOTP(secret, code, window = 1) {
  if (!code || code.length !== 6) return false;
  const now = Date.now();
  for (let i = -window; i <= window; i++) {
    const testCode = await generateTOTP(secret, now + i * 30000);
    if (testCode === code) return true;
  }
  return false;
}

export function getDeviceFingerprint() {
  const components = [
    navigator.userAgent, navigator.language, navigator.platform,
    screen.width + "x" + screen.height, screen.colorDepth,
    Intl.DateTimeFormat().resolvedOptions().timeZone,
    navigator.hardwareConcurrency || "unknown",
  ];
  const str = components.join("|");
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash) + str.charCodeAt(i);
    hash = hash & hash;
  }
  return "dev_" + Math.abs(hash).toString(36);
}

export function getDeviceInfo() {
  const ua = navigator.userAgent;
  let browser = "Desconhecido";
  if (ua.includes("Edg")) browser = "Edge";
  else if (ua.includes("Chrome")) browser = "Chrome";
  else if (ua.includes("Firefox")) browser = "Firefox";
  else if (ua.includes("Safari")) browser = "Safari";
  let os = "Desconhecido";
  if (ua.includes("Windows")) os = "Windows";
  else if (ua.includes("Mac")) os = "macOS";
  else if (ua.includes("Linux")) os = "Linux";
  else if (ua.includes("Android")) os = "Android";
  else if (ua.includes("iPhone") || ua.includes("iPad")) os = "iOS";
  let device = "PC";
  if (/Mobile|Android|iPhone/.test(ua)) device = "Smartphone";
  else if (/iPad|Tablet/.test(ua)) device = "Tablet";
  return { browser, os, device, userAgent: ua, fingerprint: getDeviceFingerprint() };
}

export function getOtpAuthUrl(secret, email) {
  return `otpauth://totp/SGM-MECTS:${email}?secret=${secret}&issuer=SGM-MECTS&algorithm=SHA1&digits=6&period=30`;
}