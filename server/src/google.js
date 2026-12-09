// Calls to Google. Every function returns plain data or throws GoogleError; tokens are never logged.

const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const REVOKE_URL = 'https://oauth2.googleapis.com/revoke';
const DRIVE_FILES = 'https://www.googleapis.com/drive/v3/files/';
const DRIVE_ABOUT = 'https://www.googleapis.com/drive/v3/about?fields=user(emailAddress,displayName,permissionId)';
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

/**
 * Authorization code (from the GIS popup, redirect_uri "postmessage") → tokens + the account behind them.
 * The app asks only for drive.file (no openid/email/profile: with a single data scope Google shows no permission
 * checkbox), so there is no id_token: the account comes from Drive's «about» with the new access token.
 */
export async function exchangeCode(env, code) {
  const { res, data } = await postForm(TOKEN_URL, {
    code, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET,
    redirect_uri: 'postmessage', grant_type: 'authorization_code',
  });
  if (!res.ok) throw data.error === 'invalid_grant' ? new GoogleError('bad_code', 400) : new GoogleError('google_error', 502);
  const scopes = String(data.scope || '').split(' ');
  const out = { accessToken: data.access_token, expiresIn: data.expires_in, refreshToken: data.refresh_token || null, scopes };
  if (!scopes.includes(DRIVE_SCOPE)) return { ...out, sub: '', email: '', name: '' };
  return { ...out, ...(await driveUser(data.access_token)) };
}

/**
 * The Google account of an access token, from Drive: `permissionId` is Drive's stable id for the account (it never
 * changes, also when the email does) and becomes the user id here; the email is the account's Google email.
 * The token was just issued by Google's token endpoint for our client, so it is the account that consented.
 */
export async function driveUser(accessToken) {
  const res = await fetch(DRIVE_ABOUT, { headers: { Authorization: 'Bearer ' + accessToken } });
  if (!res.ok) throw new GoogleError('google_error', 502);
  const u = (await res.json()).user || {};
  if (!u.permissionId || !/^[A-Za-z0-9_-]{1,64}$/.test(u.permissionId)) throw new GoogleError('google_error', 502);
  if (!u.emailAddress) throw new GoogleError('no_email', 400);
  return { sub: String(u.permissionId), email: String(u.emailAddress), name: String(u.displayName || '') };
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

/** Withdraws Jinglera's permission for the account (the whole grant: every access and refresh token). true = done. */
export async function revoke(token) {
  try { return (await postForm(REVOKE_URL, { token })).res.ok; } catch { return false; }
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
