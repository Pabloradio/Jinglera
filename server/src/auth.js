// Google session kept server-side: the browser holds only an HttpOnly cookie; the refresh token stays here, encrypted.
import { DAY, HttpError, json, readJson, getCookie, COOKIE, sessionCookie, cleanText } from './http.js';
import { randomId, sha256, emailHash, encrypt, decrypt } from './crypto.js';
import { exchangeCode, refreshAccess, revoke, DRIVE_SCOPE, GoogleError } from './google.js';
import { useLimit } from './limits.js';

export const SESSION_DAYS = 90;   // a session unused this long expires
const TOUCH_EVERY = DAY;          // last_seen is written at most once a day (saves D1 writes)

/** The signed-in user of this request, or null. */
export async function getSession(req, env) {
  const raw = getCookie(req, COOKIE);
  if (!raw || raw.length > 100) return null;
  const idHash = await sha256(raw);
  const now = Date.now();
  const row = await env.DB.prepare(
    `SELECT s.id_hash, s.last_seen AS s_seen, u.sub, u.name, u.email_hash, u.refresh_enc, u.last_seen AS u_seen
     FROM sessions s JOIN users u ON u.sub = s.sub WHERE s.id_hash = ?1 AND s.expires_at > ?2`
  ).bind(idHash, now).first();
  if (!row) return null;
  if (now - row.s_seen > TOUCH_EVERY) {
    await env.DB.batch([
      env.DB.prepare('UPDATE sessions SET last_seen = ?1, expires_at = ?2 WHERE id_hash = ?3').bind(now, now + SESSION_DAYS * DAY, idHash),
      env.DB.prepare('UPDATE users SET last_seen = ?1 WHERE sub = ?2').bind(now, row.sub),
    ]);
  }
  return { idHash, sub: row.sub, name: row.name, emailHash: row.email_hash, refreshEnc: row.refresh_enc };
}

export async function requireSession(req, env) {
  const s = await getSession(req, env);
  if (!s) throw new HttpError(401, 'no_session');
  return s;
}

/** A fresh access token for a user, from their stored refresh token. */
export async function accessFor(env, sub, refreshEnc) {
  if (!refreshEnc) throw new HttpError(401, 'reauth');
  const refreshToken = await decrypt(refreshEnc, env.TOKEN_KEY, sub);
  try {
    return await refreshAccess(env, refreshToken);
  } catch (e) {
    if (e instanceof GoogleError && e.code === 'revoked') {
      // The permission was withdrawn (in the app on any device, or in the Google account): every session of the user
      // ended with it. Deleting them keeps them from coming back to life when the user allows Jinglera again.
      await endAllSessions(env, sub);
      throw new HttpError(401, 'reauth');
    }
    throw e;
  }
}

/** Ends every session of a user and forgets the refresh token (the Google permission is gone or being withdrawn). */
async function endAllSessions(env, sub) {
  await env.DB.batch([
    env.DB.prepare('UPDATE users SET refresh_enc = NULL WHERE sub = ?1').bind(sub),
    env.DB.prepare('DELETE FROM sessions WHERE sub = ?1').bind(sub),
  ]);
}

/**
 * Before a new refresh token replaces the stored one: if the stored one no longer works, the permission was withdrawn
 * outside this server (in the app through Google directly, or in the Google account), and the sessions made with it
 * must not come back to life with the new permission. A stored token that still works keeps its sessions.
 */
async function dropDeadSessions(env, sub) {
  const row = await env.DB.prepare('SELECT refresh_enc FROM users WHERE sub = ?1').bind(sub).first();
  if (!row) return;
  if (row.refresh_enc) {
    try {
      await refreshAccess(env, await decrypt(row.refresh_enc, env.TOKEN_KEY, sub));
      return;
    } catch (e) {
      if (!(e instanceof GoogleError && e.code === 'revoked')) return; // Google down: keep everything
    }
  }
  await env.DB.prepare('DELETE FROM sessions WHERE sub = ?1').bind(sub).run();
}

// POST /auth/google {code} — sign in with the code from Google's popup.
export async function signIn(req, env) {
  const body = await readJson(req);
  const code = cleanText(body.code, 512);
  if (!code) throw new HttpError(400, 'code_required');
  const g = await exchangeCode(env, code);
  if (!g.scopes.includes(DRIVE_SCOPE)) throw new HttpError(403, 'missing_drive_scope');
  await useLimit(env, g.sub, 'token');

  const now = Date.now();
  const hash = await emailHash(g.email, env.EMAIL_PEPPER);
  const name = cleanText(g.name, 80);
  const refreshEnc = g.refreshToken ? await encrypt(g.refreshToken, env.TOKEN_KEY, g.sub) : null;
  if (refreshEnc) await dropDeadSessions(env, g.sub);
  // Google only sends a refresh token on first consent; keep the stored one otherwise.
  await env.DB.prepare(
    `INSERT INTO users (sub, email_hash, name, refresh_enc, created_at, last_seen) VALUES (?1, ?2, ?3, ?4, ?5, ?5)
     ON CONFLICT (sub) DO UPDATE SET email_hash = ?2, name = ?3, refresh_enc = COALESCE(?4, refresh_enc), last_seen = ?5`
  ).bind(g.sub, hash, name, refreshEnc, now).run();
  const stored = await env.DB.prepare('SELECT refresh_enc FROM users WHERE sub = ?1').bind(g.sub).first();
  if (!stored.refresh_enc) {
    // Google sends a refresh token only when it shows its consent screen, and it skips that screen for an account that
    // already allowed Jinglera (for example in the app's 1-hour popup, or before this server knew the account). The
    // GIS code popup cannot ask for the screen (no «prompt» option), so the permission is revoked here: the next popup
    // then shows the consent screen and Google sends a refresh token. The app opens it after one more tap.
    await revoke(g.accessToken);
    throw new HttpError(409, 'consent_required');
  }

  const sid = randomId(32);
  await env.DB.prepare('INSERT INTO sessions (id_hash, sub, created_at, last_seen, expires_at) VALUES (?1, ?2, ?3, ?3, ?4)')
    .bind(await sha256(sid), g.sub, now, now + SESSION_DAYS * DAY).run();

  return json(
    { accessToken: g.accessToken, expiresIn: g.expiresIn, email: g.email, name },
    200,
    { 'Set-Cookie': sessionCookie(sid, SESSION_DAYS * 86400) }
  );
}

// POST /auth/token — a new 1-hour access token, without any Google window.
export async function token(req, env) {
  const s = await requireSession(req, env);
  await useLimit(env, s.sub, 'token');
  const a = await accessFor(env, s.sub, s.refreshEnc);
  // The cookie gets its full life again on every renewal, like the session row: a session ends after 90 days unused,
  // not 90 days after signing in
  return json({ accessToken: a.accessToken, expiresIn: a.expiresIn, name: s.name }, 200,
    { 'Set-Cookie': sessionCookie(getCookie(req, COOKIE), SESSION_DAYS * 86400) });
}

// POST /auth/logout — ends this device's session.
export async function logout(req, env) {
  const s = await getSession(req, env);
  if (s) await env.DB.prepare('DELETE FROM sessions WHERE id_hash = ?1').bind(s.idHash).run();
  return json({ ok: true }, 200, { 'Set-Cookie': sessionCookie('', 0) });
}

// POST /auth/logout-all — ends the user's sessions on every device and withdraws Jinglera's Google permission, so that
// no device (also those connected without the server, with a 1-hour token) can reach the user's Drive any more.
// `revoked: false` means Google did not confirm the withdrawal: the app then withdraws it with its own token.
export async function logoutAll(req, env) {
  const s = await requireSession(req, env);
  let revoked = false;
  if (s.refreshEnc) {
    try { revoked = await revoke(await decrypt(s.refreshEnc, env.TOKEN_KEY, s.sub)); } catch { /* app revokes too */ }
  }
  await endAllSessions(env, s.sub);
  return json({ ok: true, revoked }, 200, { 'Set-Cookie': sessionCookie('', 0) });
}

// DELETE /me — forget the user: revoke Google's permission and delete every row about them.
export async function deleteMe(req, env) {
  const s = await requireSession(req, env);
  if (s.refreshEnc) {
    try { await revoke(await decrypt(s.refreshEnc, env.TOKEN_KEY, s.sub)); } catch { /* still delete */ }
  }
  await deleteUser(env, s.sub, s.emailHash);
  return json({ ok: true }, 200, { 'Set-Cookie': sessionCookie('', 0) });
}

export async function deleteUser(env, sub, emailHash) {
  await env.DB.batch([
    env.DB.prepare('DELETE FROM inbox WHERE to_hash = ?1').bind(emailHash),
    env.DB.prepare('DELETE FROM sessions WHERE sub = ?1').bind(sub),
    env.DB.prepare('DELETE FROM inbox WHERE from_sub = ?1').bind(sub),
    env.DB.prepare('DELETE FROM links WHERE from_sub = ?1').bind(sub),
    env.DB.prepare('DELETE FROM blocks WHERE owner_sub = ?1 OR blocked_sub = ?1').bind(sub),
    env.DB.prepare('DELETE FROM usage WHERE sub = ?1').bind(sub),
    env.DB.prepare('DELETE FROM users WHERE sub = ?1').bind(sub),
  ]);
}
