// Calls to Google. Every function returns plain data or throws GoogleError; tokens are never logged.

const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const REVOKE_URL = 'https://oauth2.googleapis.com/revoke';
const DRIVE_FILES = 'https://www.googleapis.com/drive/v3/files/';
export const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';

export class GoogleError extends Error {
  constructor(code, status) { super(code); this.code = code; this.status = status; }
}

async function postForm(url, params) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(params),
  });
  let data = {};
  try { data = await res.json(); } catch { /* empty body */ }
  return { res, data };
}

/** Authorization code (from the GIS popup, redirect_uri "postmessage") → tokens + verified identity. */
export async function exchangeCode(env, code) {
  const { res, data } = await postForm(TOKEN_URL, {
    code, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET,
    redirect_uri: 'postmessage', grant_type: 'authorization_code',
  });
  if (!res.ok) throw data.error === 'invalid_grant' ? new GoogleError('bad_code', 400) : new GoogleError('google_error', 502);
  const id = decodeIdToken(data.id_token, env.GOOGLE_CLIENT_ID);
  return {
    accessToken: data.access_token,
    expiresIn: data.expires_in,
    refreshToken: data.refresh_token || null,
    scopes: String(data.scope || '').split(' '),
    ...id,
  };
}

/**
 * The id_token comes straight from Google's token endpoint over TLS, so its signature need not be checked
 * (Google's OpenID Connect guide says so); its audience, issuer, expiry and verified email still are.
 */
export function decodeIdToken(idToken, clientId) {
  try {
    const part = String(idToken).split('.')[1];
    const bin = atob(part.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (part.length % 4)) % 4));
    // The payload is UTF-8 JSON: decode the bytes, not the binary string (names like «Jiménez»).
    const json = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))));
    const issOk = json.iss === 'https://accounts.google.com' || json.iss === 'accounts.google.com';
    if (!issOk || json.aud !== clientId || !json.sub || json.exp * 1000 < Date.now()) throw 0;
    if (!json.email || json.email_verified !== true) throw new GoogleError('email_not_verified', 400);
    return { sub: String(json.sub), email: String(json.email), name: String(json.name || '') };
  } catch (e) {
    if (e instanceof GoogleError) throw e;
    throw new GoogleError('bad_id_token', 400);
  }
}

/** Refresh token → new 1-hour access token. `revoked` means the user withdrew access: they must consent again. */
export async function refreshAccess(env, refreshToken) {
  const { res, data } = await postForm(TOKEN_URL, {
    refresh_token: refreshToken, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET,
    grant_type: 'refresh_token',
  });
  if (!res.ok) throw data.error === 'invalid_grant' ? new GoogleError('revoked', 401) : new GoogleError('google_error', 502);
  return { accessToken: data.access_token, expiresIn: data.expires_in, scopes: String(data.scope || '').split(' ') };
}

export async function revoke(token) {
  try { await postForm(REVOKE_URL, { token }); } catch { /* best effort */ }
}

/** Metadata of a Drive file the token can see (drive.file: only files Jinglera created or the user picked). */
export async function fileMeta(accessToken, fileId) {
  const res = await fetch(DRIVE_FILES + encodeURIComponent(fileId) + '?fields=id,name,mimeType,size,trashed&supportsAllDrives=true', {
    headers: { Authorization: 'Bearer ' + accessToken },
  });
  if (res.status === 404 || res.status === 403) throw new GoogleError('file_not_found', 404);
  if (!res.ok) throw new GoogleError('google_error', 502);
  const m = await res.json();
  if (m.trashed) throw new GoogleError('file_not_found', 404);
  return m;
}

/** The file's bytes as a stream (passed through to the client, never stored). */
export async function fileStream(accessToken, fileId) {
  const res = await fetch(DRIVE_FILES + encodeURIComponent(fileId) + '?alt=media&supportsAllDrives=true', {
    headers: { Authorization: 'Bearer ' + accessToken },
  });
  if (res.status === 404 || res.status === 403) throw new GoogleError('file_not_found', 404);
  if (!res.ok) throw new GoogleError('google_error', 502);
  return res;
}
