// TOTP codes, Base32 and otpauth:// links.
import { $ } from "./dom.js";
import { t } from "./i18n.js";

/* ---------- TOTP ---------- */
export function decodeBase32(secret) {
  const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const ch of secret.toUpperCase().replace(/[\s=-]/g, "")) {
    const v = A.indexOf(ch);
    if (v < 0) throw new Error(t("error.keyInvalidChars"));
    bits += v.toString(2).padStart(5, "0");
  }
  const bytes = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2));
  if (bytes.length < 10) throw new Error(t("error.keyTooShort"));
  return new Uint8Array(bytes);
}
export const keyCache = new Map();
export async function totp(a, offset = 0) {
  const period = a.period || 30, digits = a.digits || 6;
  let key = keyCache.get(a.secret);
  if (!key) {
    key = await crypto.subtle.importKey("raw", decodeBase32(a.secret), { name: "HMAC", hash: "SHA-1" }, false, ["sign"]);
    keyCache.set(a.secret, key);
  }
  const msg = new ArrayBuffer(8);
  new DataView(msg).setUint32(4, Math.floor(Date.now() / 1000 / period) + offset);
  const d = new Uint8Array(await crypto.subtle.sign("HMAC", key, msg));
  const o = d[d.length - 1] & 15;
  const bin = ((d[o] & 127) << 24) | (d[o + 1] << 16) | (d[o + 2] << 8) | d[o + 3];
  return String(bin % 10 ** digits).padStart(digits, "0");
}
export const fmt = c => c.length === 6 ? `${c.slice(0, 3)} ${c.slice(3)}` : c.length === 8 ? `${c.slice(0, 4)} ${c.slice(4)}` : c;

export function parseUri(text) {
  const u = new URL(text.trim());
  if (u.protocol !== "otpauth:" || u.host !== "totp") throw new Error(t("error.onlyTotp"));
  const label = decodeURIComponent(u.pathname.slice(1));
  const [li, la] = label.includes(":") ? label.split(/:(.*)/) : ["", label];
  return {
    issuer: u.searchParams.get("issuer") || li || la,
    account: li || u.searchParams.get("issuer") ? la.trim() : "",
    secret: (u.searchParams.get("secret") || "").toUpperCase(),
    digits: +u.searchParams.get("digits") || 6,
    period: +u.searchParams.get("period") || 30
  };
}

export function toUri(a) {
  const label = encodeURIComponent(a.issuer) + (a.account ? ":" + encodeURIComponent(a.account) : "");
  const q = new URLSearchParams({ secret: a.secret, issuer: a.issuer });
  if ((a.digits || 6) !== 6) q.set("digits", a.digits);
  if ((a.period || 30) !== 30) q.set("period", a.period);
  return `otpauth://totp/${label}?${q}`;
}

export function base32(bytes) {
  const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "", out = "";
  for (const b of bytes) bits += b.toString(2).padStart(8, "0");
  for (let i = 0; i < bits.length; i += 5) out += A[parseInt(bits.slice(i, i + 5).padEnd(5, "0"), 2)];
  return out;
}
