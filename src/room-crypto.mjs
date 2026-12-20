export function requireSecureCrypto() {
  if (!globalThis.crypto?.subtle) throw new Error("Password rooms need a secure connection (https or localhost).");
}
export async function deriveRoomSecret(salt, purpose, password) {
  requireSecureCrypto();
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: encoder.encode(`${purpose}:${salt}`), iterations: 210000 }, key, 256);
  return Array.from(new Uint8Array(bits), (value) => value.toString(16).padStart(2, "0")).join("");
}
export async function legacyRoomSecret(salt, purpose, password) {
  requireSecureCrypto();
  const text = new TextEncoder().encode(`${salt}:${purpose === "check" ? "check" : "chan"}:${password}`);
  const bits = await crypto.subtle.digest("SHA-256", text);
  return Array.from(new Uint8Array(bits), (value) => value.toString(16).padStart(2, "0")).join("");
}
export function randomString(length, alphabet) {
  const values = new Uint32Array(length); crypto.getRandomValues(values);
  return Array.from(values, (n) => alphabet[n % alphabet.length]).join("");
}
