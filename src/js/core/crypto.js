// End-to-end encryption for synced data (Web Crypto).
// A 256-bit AES-GCM key is derived from the user's password with PBKDF2-SHA256, so the server
// only ever stores ciphertext and can't read anyone's 2FA keys.

const ITERATIONS = 600_000;
const enc = new TextEncoder();
const dec = new TextDecoder();

export const toB64 = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes)));
export const fromB64 = b64 => Uint8Array.from(atob(b64), c => c.charCodeAt(0));
export const randomB64 = length => toB64(crypto.getRandomValues(new Uint8Array(length)));

/** Derives the sync key from a password and a per-account salt (base64). */
export async function deriveKey(password, saltB64, iterations = ITERATIONS) {
  const material = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt: fromB64(saltB64), iterations },
    material, { name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
}

export const exportKey = async key => toB64(await crypto.subtle.exportKey("raw", key));
export const importKey = b64 => crypto.subtle.importKey("raw", fromB64(b64), { name: "AES-GCM" }, true, ["encrypt", "decrypt"]);

/** Encrypts a JSON-serialisable value. Returns { iv, data } in base64. */
export async function encryptJson(key, value) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, enc.encode(JSON.stringify(value)));
  return { iv: toB64(iv), data: toB64(data) };
}

/** Decrypts { iv, data }. Throws if the key is wrong or the data was tampered with. */
export async function decryptJson(key, { iv, data }) {
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64(iv) }, key, fromB64(data));
  return JSON.parse(dec.decode(plain));
}

export { ITERATIONS };
