// HTTP plumbing: JSON responses, errors, CORS, cookies, request bodies.

export const DAY = 86400000;

export class HttpError extends Error {
  constructor(status, code) { super(code); this.status = status; this.code = code; }
}

export function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers },
  });
}

export function allowedOrigins(env) {
  return String(env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
}

/** Adds CORS headers for the app's own origin only; any other origin gets none (the browser blocks it). */
export function withCors(res, req, env) {
  const origin = req.headers.get('Origin');
  const h = new Headers(res.headers);
  h.append('Vary', 'Origin');
  if (origin && allowedOrigins(env).includes(origin)) {
    h.set('Access-Control-Allow-Origin', origin);
    h.set('Access-Control-Allow-Credentials', 'true');
    h.set('Access-Control-Expose-Headers', 'Content-Disposition, Content-Length');
  }
  h.set('X-Content-Type-Options', 'nosniff');
  h.set('Referrer-Policy', 'no-referrer');
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
}

export function preflight(req, env) {
  const origin = req.headers.get('Origin');
  if (!origin || !allowedOrigins(env).includes(origin)) return new Response(null, { status: 403 });
  return new Response(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Methods': 'GET, POST, DELETE',
      'Access-Control-Allow-Headers': 'Content-Type, X-Jinglera',
      'Access-Control-Max-Age': '86400',
      Vary: 'Origin',
    },
  });
}

/**
 * CSRF guard for every call that uses the session cookie: the custom header forces a CORS preflight,
 * which only the app's origin passes; when the browser sends Origin, it must be the app's.
 */
export function requireAppRequest(req, env) {
  if (req.headers.get('X-Jinglera') !== '1') throw new HttpError(403, 'forbidden');
  const origin = req.headers.get('Origin');
  if (origin && !allowedOrigins(env).includes(origin)) throw new HttpError(403, 'forbidden');
}

export async function readJson(req, maxBytes = 8192) {
  const type = req.headers.get('Content-Type') || '';
  if (!type.startsWith('application/json')) throw new HttpError(415, 'json_required');
  const text = await req.text();
  if (text.length > maxBytes) throw new HttpError(413, 'too_large');
  try {
    const v = JSON.parse(text);
    if (!v || typeof v !== 'object' || Array.isArray(v)) throw 0;
    return v;
  } catch { throw new HttpError(400, 'bad_json'); }
}

export const COOKIE = '__Host-jinglera_session';

export function getCookie(req, name) {
  const raw = req.headers.get('Cookie') || '';
  for (const part of raw.split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return null;
}

export function sessionCookie(value, maxAgeSeconds) {
  return `${COOKIE}=${value}; Path=/; Max-Age=${maxAgeSeconds}; HttpOnly; Secure; SameSite=Lax`;
}

/** Text from users: trimmed, control characters removed, length capped. The app escapes it again on display. */
export function cleanText(v, max) {
  return String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);
}

export function today() {
  return new Date().toISOString().slice(0, 10);
}

/** How long a sent show or a link lasts: the sender picks 7, 30 or 90 days; anything else gets the default (30). */
export const SHARE_DAYS = [7, 30, 90];
export const SHARE_DAYS_DEFAULT = 30;
export function shareDays(v) {
  const n = Number(v);
  return SHARE_DAYS.includes(n) ? n : SHARE_DAYS_DEFAULT;
}
