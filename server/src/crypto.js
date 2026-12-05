// Small crypto helpers on Web Crypto (native in Workers: cheap in CPU time).

const enc = new TextEncoder();
const dec = new TextDecoder();

export function b64url(bytes) {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function fromB64(str) {
  const s = str.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(s + '='.repeat((4 - (s.length % 4)) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

/** Random id, `bytes` long, base64url. 32 bytes = 256 bits: impossible to guess. */
export function randomId(bytes = 32) {
  return b64url(crypto.getRandomValues(new Uint8Array(bytes)));
}

export async function sha256(text) {
  const d = await crypto.subtle.digest('SHA-256', enc.encode(text));
  return b64url(new Uint8Array(d));
}

const keyCache = new Map();
async function importKey(secretB64, usage) {
  const id = usage + ':' + secretB64;
  if (!keyCache.has(id)) {
    const raw = fromB64(secretB64);
    if (raw.length !== 32) throw new Error('bad_key_length');
    const key = usage === 'hmac'
      ? await crypto.subtle.importKey('raw', raw, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
      : await crypto.subtle.importKey('raw', raw, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
    keyCache.set(id, key);
  }
  return keyCache.get(id);
}

/** Irreversible fingerprint of an email address (keyed, so it cannot be brute-forced without the pepper). */
export async function emailHash(email, pepperB64) {
  const key = await importKey(pepperB64, 'hmac');
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(String(email).trim().toLowerCase()));
  return b64url(new Uint8Array(sig));
}

/** AES-GCM encryption bound to `context` (the user's id), so a ciphertext cannot be moved to another user. */
export async function encrypt(plain, keyB64, context) {
  const key = await importKey(keyB64, 'aes');
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(context) }, key, enc.encode(plain));
  return 'v1.' + b64url(iv) + '.' + b64url(new Uint8Array(ct));
}

export async function decrypt(box, keyB64, context) {
  const [v, iv, ct] = String(box).split('.');
  if (v !== 'v1' || !iv || !ct) throw new Error('bad_box');
  const key = await importKey(keyB64, 'aes');
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(iv), additionalData: enc.encode(context) }, key, fromB64(ct));
  return dec.decode(pt);
}
