import { env } from 'cloudflare:test';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import worker from '../src/index.js';
import { cleanUp } from '../src/cron.js';
import { encrypt, decrypt } from '../src/crypto.js';
import { makeGoogle } from './fake-google.js';

const APP = 'https://jinglera.com';
const API = 'https://api.jinglera.com';
let g;

async function call(path, { method = 'GET', body, cookie, origin = APP, appHeader = true } = {}) {
  const headers = {};
  if (origin) headers.Origin = origin;
  if (appHeader) headers['X-Jinglera'] = '1';
  if (cookie) headers.Cookie = cookie;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await worker.fetch(new Request(API + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), env);
  const type = res.headers.get('Content-Type') || '';
  const data = type.includes('json') ? await res.json() : null;
  return { res, status: res.status, data };
}

/** Signs in a Google account through the server and returns its session cookie. */
async function signIn(sub, email = sub + '@example.com', name = 'User ' + sub, extra = {}) {
  const code = 'code-' + sub + '-' + Math.random();
  g.addAccount(code, sub, email, name, extra);
  const r = await call('/auth/google', { method: 'POST', body: { code } });
  const set = r.res.headers.get('Set-Cookie') || '';
  return { ...r, cookie: set.split(';')[0], setCookie: set };
}

function addShow(owner, id = 'file' + owner + 'abcdef', extra = {}) {
  g.files[id] = { owner, name: 'Show.zip', mimeType: 'application/zip', body: 'PK-zip-bytes-of-' + id, ...extra };
  return id;
}

beforeEach(async () => {
  g = makeGoogle();
  vi.stubGlobal('fetch', g.fetch);
  for (const t of ['sessions', 'inbox', 'links', 'blocks', 'usage', 'users']) await env.DB.exec(`DELETE FROM ${t}`);
});

describe('basics', () => {
  it('health answers without a session', async () => {
    const r = await call('/health', { appHeader: false });
    expect(r.status).toBe(200);
    expect(r.data).toEqual({ ok: true });
  });

  it('CORS only for the app origin', async () => {
    const ok = await worker.fetch(new Request(API + '/auth/token', { method: 'OPTIONS', headers: { Origin: APP } }), env);
    expect(ok.status).toBe(204);
    expect(ok.headers.get('Access-Control-Allow-Origin')).toBe(APP);
    expect(ok.headers.get('Access-Control-Allow-Credentials')).toBe('true');
    const bad = await worker.fetch(new Request(API + '/auth/token', { method: 'OPTIONS', headers: { Origin: 'https://evil.example' } }), env);
    expect(bad.status).toBe(403);
    const r = await call('/health', { origin: 'https://evil.example', appHeader: false });
    expect(r.res.headers.get('Access-Control-Allow-Origin')).toBeNull();
  });

  it('unknown routes and methods', async () => {
    expect((await call('/nope')).status).toBe(404);
    expect((await call('/auth/token', { method: 'GET' })).status).toBe(405);
  });

  it('guarded routes need the app header and the app origin (CSRF)', async () => {
    const { cookie } = await signIn('u1');
    expect((await call('/auth/token', { method: 'POST', cookie, appHeader: false })).status).toBe(403);
    expect((await call('/auth/token', { method: 'POST', cookie, origin: 'https://evil.example' })).status).toBe(403);
    expect((await call('/auth/token', { method: 'POST', cookie })).status).toBe(200);
  });

  it('rejects non-JSON and oversized bodies', async () => {
    const res = await worker.fetch(new Request(API + '/auth/google', { method: 'POST', headers: { Origin: APP, 'X-Jinglera': '1', 'Content-Type': 'text/plain' }, body: 'x' }), env);
    expect(res.status).toBe(415);
    expect((await call('/auth/google', { method: 'POST', body: { code: 'x'.repeat(9000) } })).status).toBe(413);
  });
});

describe('Google session', () => {
  it('signs in: HttpOnly cookie, token back, nothing readable stored', async () => {
    const r = await signIn('u1', 'Ana@Example.com', 'Ana');
    expect(r.status).toBe(200);
    expect(r.data).toMatchObject({ accessToken: 'at-u1', email: 'Ana@Example.com', name: 'Ana' });
    expect(r.setCookie).toMatch(/^__Host-jinglera_session=[A-Za-z0-9_-]{43};/);
    expect(r.setCookie).toContain('HttpOnly');
    expect(r.setCookie).toContain('Secure');
    expect(r.setCookie).toContain('SameSite=Lax');
    const u = await env.DB.prepare('SELECT * FROM users').first();
    expect(u.sub).toBe('u1');
    expect(g.calls).toContain('https://www.googleapis.com/drive/v3/about'); // identity from Drive, no id_token
    expect(u.refresh_enc).toMatch(/^v1\./);
    expect(JSON.stringify(u)).not.toContain('rt-');
    expect(JSON.stringify(u).toLowerCase()).not.toContain('ana@example.com');
    const s = await env.DB.prepare('SELECT * FROM sessions').first();
    expect(r.cookie).not.toContain(s.id_hash);
  });

  it('keeps accents and other non-ASCII letters in names', async () => {
    const r = await signIn('u1', 'p@x.com', 'Pablo Jiménez Ñandú');
    expect(r.data.name).toBe('Pablo Jiménez Ñandú');
    expect((await env.DB.prepare('SELECT name FROM users').first()).name).toBe('Pablo Jiménez Ñandú');
  });

  it('gives a new access token with the cookie, and 401 without it', async () => {
    const { cookie } = await signIn('u1');
    const r = await call('/auth/token', { method: 'POST', cookie });
    expect(r.status).toBe(200);
    expect(r.data.accessToken).toBe('at-u1');
    expect(r.res.headers.get('Set-Cookie')).toBe(cookie + '; Path=/; Max-Age=7776000; HttpOnly; Secure; SameSite=Lax'); // 90 days again
    expect((await call('/auth/token', { method: 'POST' })).data.error).toBe('no_session');
    expect((await call('/auth/token', { method: 'POST', cookie: '__Host-jinglera_session=forged' })).status).toBe(401);
  });

  it('asks to sign in again when the user revoked access in Google', async () => {
    const { cookie } = await signIn('u1');
    for (const rt of Object.keys(g.refresh)) g.revoked.add(rt);
    const r = await call('/auth/token', { method: 'POST', cookie });
    expect(r.status).toBe(401);
    expect(r.data.error).toBe('reauth');
    expect((await env.DB.prepare('SELECT refresh_enc FROM users').first()).refresh_enc).toBeNull();
  });

  it('refuses a sign-in without the Drive permission or without an email', async () => {
    expect((await signIn('u1', 'a@b.com', 'A', { scope: 'openid email' })).data.error).toBe('missing_drive_scope');
    expect((await signIn('u2', 'c@d.com', 'C', { noEmail: true })).data.error).toBe('no_email');
  });

  it('needs consent when Google sends no refresh token and none is stored; keeps the stored one later', async () => {
    const first = await signIn('u1', 'a@b.com', 'A', { noRefresh: true });
    expect(first.status).toBe(409);
    expect(first.data.error).toBe('consent_required');
    expect(g.revoked.has('at-u1')).toBe(true); // the grant is revoked so Google shows its consent screen next time
    await signIn('u1');
    const again = await signIn('u1', 'a@b.com', 'A', { noRefresh: true });
    expect(again.status).toBe(200);
    expect((await call('/auth/token', { method: 'POST', cookie: again.cookie })).status).toBe(200);
  });

  it('a used or wrong code is refused', async () => {
    expect((await call('/auth/google', { method: 'POST', body: { code: 'never-issued' } })).data.error).toBe('bad_code');
  });

  it('logout ends only this session', async () => {
    const a = await signIn('u1');
    const b = await signIn('u1');
    const r = await call('/auth/logout', { method: 'POST', cookie: a.cookie });
    expect(r.res.headers.get('Set-Cookie')).toContain('Max-Age=0');
    expect((await call('/auth/token', { method: 'POST', cookie: a.cookie })).status).toBe(401);
    expect((await call('/auth/token', { method: 'POST', cookie: b.cookie })).status).toBe(200);
  });

  it('logout-all ends every session and withdraws the Google permission', async () => {
    const a = await signIn('u1');
    const b = await signIn('u1');
    const other = await signIn('u2');
    const r = await call('/auth/logout-all', { method: 'POST', cookie: a.cookie });
    expect(r.status).toBe(200);
    expect(r.data).toEqual({ ok: true, revoked: true });
    expect(r.res.headers.get('Set-Cookie')).toContain('Max-Age=0');
    for (const c of [a.cookie, b.cookie]) expect((await call('/auth/token', { method: 'POST', cookie: c })).data.error).toBe('no_session');
    expect((await call('/auth/token', { method: 'POST', cookie: other.cookie })).status).toBe(200);
    // Allowing Jinglera again does not bring the old sessions back.
    const again = await signIn('u1');
    expect((await call('/auth/token', { method: 'POST', cookie: again.cookie })).status).toBe(200);
    expect((await call('/auth/token', { method: 'POST', cookie: b.cookie })).status).toBe(401);
    expect((await call('/auth/logout-all', { method: 'POST' })).status).toBe(401);
  });

  it('a permission withdrawn outside the server ends every session, also after allowing Jinglera again', async () => {
    const a = await signIn('u1');
    const b = await signIn('u1');
    for (const rt of Object.keys(g.refresh)) if (g.refresh[rt] === 'u1') g.revoked.add(rt); // e.g. revoked by the app with its token
    const again = await signIn('u1'); // new consent → new refresh token; the stored one no longer works
    expect((await call('/auth/token', { method: 'POST', cookie: again.cookie })).status).toBe(200);
    for (const c of [a.cookie, b.cookie]) expect((await call('/auth/token', { method: 'POST', cookie: c })).status).toBe(401);
  });

  it('a new refresh token while the stored one works keeps the other sessions', async () => {
    const a = await signIn('u1');
    await signIn('u1');
    expect((await call('/auth/token', { method: 'POST', cookie: a.cookie })).status).toBe(200);
  });

  it('DELETE /me revokes Google access and deletes everything about the user', async () => {
    const a = await signIn('u1', 'a@x.com');
    const b = await signIn('u2', 'b@x.com');
    await call('/inbox', { method: 'POST', cookie: a.cookie, body: { to: 'b@x.com', fileId: addShow('u1'), show: 'S' } });
    await call('/inbox', { method: 'POST', cookie: b.cookie, body: { to: 'a@x.com', fileId: addShow('u2'), show: 'T' } });
    const r = await call('/me', { method: 'DELETE', cookie: a.cookie });
    expect(r.status).toBe(200);
    expect(g.revoked.size).toBe(1);
    for (const [t, col] of [['users', 'sub'], ['sessions', 'sub'], ['usage', 'sub'], ['inbox', 'from_sub']]) {
      expect((await env.DB.prepare(`SELECT COUNT(*) AS n FROM ${t} WHERE ${col} = 'u1'`).first()).n).toBe(0);
    }
    expect((await env.DB.prepare('SELECT COUNT(*) AS n FROM inbox').first()).n).toBe(0); // also what was sent to u1
  });

  it('Google failing gives 502 and no crash', async () => {
    const { cookie } = await signIn('u1');
    g.fail = true;
    const r = await call('/auth/token', { method: 'POST', cookie });
    expect(r.status).toBe(502);
    expect(r.data.error).toBe('google_error');
  });

  it('a stolen ciphertext cannot be used for another user', async () => {
    const box = await encrypt('secret', env.TOKEN_KEY, 'u1');
    expect(await decrypt(box, env.TOKEN_KEY, 'u1')).toBe('secret');
    await expect(decrypt(box, env.TOKEN_KEY, 'u2')).rejects.toThrow();
  });
});

describe('inbox', () => {
  it('send → recipient sees it → downloads from the sender Drive → dismisses', async () => {
    const a = await signIn('u1', 'ana@x.com', 'Ana');
    const fileId = addShow('u1');
    const s = await call('/inbox', { method: 'POST', cookie: a.cookie, body: { to: ' Bea@X.com ', fileId, show: 'La mañana', message: 'Para ti' } });
    expect(s.status).toBe(200);
    // The recipient signs in later (within 7 days) and finds it.
    const b = await signIn('u2', 'bea@x.com', 'Bea');
    const l = await call('/inbox', { cookie: b.cookie });
    expect(l.data.items).toHaveLength(1);
    expect(l.data.items[0]).toMatchObject({ from: 'Ana', show: 'La mañana', message: 'Para ti' });
    const id = l.data.items[0].id;
    const d = await call(`/inbox/${id}/file`, { cookie: b.cookie });
    expect(d.status).toBe(200);
    expect(d.res.headers.get('Content-Type')).toBe('application/zip');
    expect(d.res.headers.get('Content-Disposition')).toContain("filename*=UTF-8''La%20ma%C3%B1ana.zip");
    expect(d.res.headers.get('Access-Control-Allow-Origin')).toBe(APP);
    expect(await d.res.text()).toBe('PK-zip-bytes-of-' + fileId);
    expect((await call(`/inbox/${id}/dismiss`, { method: 'POST', cookie: b.cookie })).status).toBe(200);
    expect((await call('/inbox', { cookie: b.cookie })).data.items).toHaveLength(0);
  });

  it('only the recipient can see or download an item', async () => {
    const a = await signIn('u1', 'ana@x.com');
    await call('/inbox', { method: 'POST', cookie: a.cookie, body: { to: 'bea@x.com', fileId: addShow('u1'), show: 'S' } });
    const c = await signIn('u3', 'carl@x.com');
    expect((await call('/inbox', { cookie: c.cookie })).data.items).toHaveLength(0);
    const id = (await env.DB.prepare('SELECT id FROM inbox').first()).id;
    expect((await call(`/inbox/${id}/file`, { cookie: c.cookie })).status).toBe(404);
    expect((await call(`/inbox/${id}/file`, { cookie: a.cookie })).status).toBe(404);
  });

  it('refuses bad input: email, file id, files that are not the sender’s or not a .zip', async () => {
    const { cookie } = await signIn('u1');
    const send = (body) => call('/inbox', { method: 'POST', cookie, body });
    expect((await send({ to: 'not-an-email', fileId: addShow('u1') })).data.error).toBe('bad_email');
    expect((await send({ to: 'b@x.com', fileId: '../etc' })).data.error).toBe('bad_file_id');
    expect((await send({ to: 'b@x.com', fileId: addShow('someoneelse') })).data.error).toBe('file_not_found');
    expect((await send({ to: 'b@x.com', fileId: addShow('u1', 'imagefile123', { name: 'a.png', mimeType: 'image/png' }) })).data.error).toBe('not_a_show');
    expect((await send({ to: 'b@x.com', fileId: addShow('u1', 'hugefile1234', { size: 3 * 1024 ** 3 }) })).data.error).toBe('show_too_large');
  });

  it('stores names and messages cleaned and capped', async () => {
    const { cookie } = await signIn('u1');
    await call('/inbox', { method: 'POST', cookie, body: { to: 'b@x.com', fileId: addShow('u1'), show: 'A\u0000B'.padEnd(300, 'x'), message: 'm'.repeat(900) } });
    const row = await env.DB.prepare('SELECT show_name, message FROM inbox').first();
    expect(row.show_name).toMatch(/^A B/);
    expect(row.show_name.length).toBe(120);
    expect(row.message.length).toBe(500);
  });

  it('a blocked sender’s shows stop arriving (and they cannot tell)', async () => {
    const a = await signIn('u1', 'ana@x.com');
    const b = await signIn('u2', 'bea@x.com');
    await call('/inbox', { method: 'POST', cookie: a.cookie, body: { to: 'bea@x.com', fileId: addShow('u1'), show: 'S' } });
    const id = (await call('/inbox', { cookie: b.cookie })).data.items[0].id;
    expect((await call('/blocks', { method: 'POST', cookie: b.cookie, body: { inboxId: id } })).status).toBe(200);
    const again = await call('/inbox', { method: 'POST', cookie: a.cookie, body: { to: 'bea@x.com', fileId: addShow('u1'), show: 'S2' } });
    expect(again.status).toBe(200);
    expect((await call('/inbox', { cookie: b.cookie })).data.items).toHaveLength(0);
  });

  it('limits sends to 20 a day per user', async () => {
    const { cookie } = await signIn('u1');
    const fileId = addShow('u1');
    for (let i = 0; i < 20; i++) expect((await call('/inbox', { method: 'POST', cookie, body: { to: `p${i}@x.com`, fileId, show: 'S' } })).status).toBe(200);
    const r = await call('/inbox', { method: 'POST', cookie, body: { to: 'p99@x.com', fileId, show: 'S' } });
    expect(r.status).toBe(429);
    expect(r.data.error).toBe('limit_send');
  });

  it('the download fails cleanly if the sender withdrew access', async () => {
    const a = await signIn('u1', 'ana@x.com');
    await call('/inbox', { method: 'POST', cookie: a.cookie, body: { to: 'bea@x.com', fileId: addShow('u1'), show: 'S' } });
    const b = await signIn('u2', 'bea@x.com');
    for (const [rt, sub] of Object.entries(g.refresh)) if (sub === 'u1') g.revoked.add(rt);
    const id = (await call('/inbox', { cookie: b.cookie })).data.items[0].id;
    expect((await call(`/inbox/${id}/file`, { cookie: b.cookie })).status).toBe(410);
  });
});

describe('download links', () => {
  it('creates a link anyone can use until it expires', async () => {
    const { cookie } = await signIn('u1');
    const fileId = addShow('u1');
    const r = await call('/links', { method: 'POST', cookie, body: { fileId, show: 'Mi show' } });
    expect(r.status).toBe(200);
    expect(r.data.url).toBe('https://jinglera.com/#link=' + r.data.token);
    const d = await call('/links/' + r.data.token, { origin: null, appHeader: false });
    expect(d.status).toBe(200);
    expect(await d.res.text()).toBe('PK-zip-bytes-of-' + fileId);
    expect((await call('/links/' + 'A'.repeat(43), { appHeader: false })).status).toBe(404);
    await env.DB.prepare('UPDATE links SET expires_at = 1').run();
    expect((await call('/links/' + r.data.token, { appHeader: false })).status).toBe(404);
  });

  it('stops after 100 downloads', async () => {
    const { cookie } = await signIn('u1');
    const r = await call('/links', { method: 'POST', cookie, body: { fileId: addShow('u1'), show: 'S' } });
    await env.DB.prepare('UPDATE links SET downloads = 100').run();
    expect((await call('/links/' + r.data.token, { appHeader: false })).status).toBe(404);
  });

  it('stores only the hash of the link token', async () => {
    const { cookie } = await signIn('u1');
    const r = await call('/links', { method: 'POST', cookie, body: { fileId: addShow('u1'), show: 'S' } });
    const row = await env.DB.prepare('SELECT token_hash FROM links').first();
    expect(row.token_hash).not.toBe(r.data.token);
  });
});

describe('how long a send lasts', () => {
  const DAY = 86400000;
  const daysOf = (r) => Math.round((r.data.expiresAt - Date.now()) / DAY);
  it('links and inbox items last 7, 30 or 90 days as the sender picks; 30 by default or for any other value', async () => {
    const { cookie } = await signIn('u1');
    for (const [days, want] of [[7, 7], [30, 30], [90, 90], [undefined, 30], [365, 30], ['x', 30]]) {
      const l = await call('/links', { method: 'POST', cookie, body: { fileId: addShow('u1'), show: 'S', days } });
      expect(daysOf(l)).toBe(want);
      const i = await call('/inbox', { method: 'POST', cookie, body: { to: 'b@x.com', fileId: addShow('u1'), show: 'S', days } });
      expect(daysOf(i)).toBe(want);
    }
    const row = await env.DB.prepare('SELECT MAX(expires_at) AS e FROM inbox').first();
    expect(Math.round((row.e - Date.now()) / DAY)).toBe(90);
  });
});

describe('daily clean-up', () => {
  it('deletes expired rows and idle users', async () => {
    const a = await signIn('u1', 'ana@x.com');
    await signIn('u2', 'bea@x.com');
    await call('/inbox', { method: 'POST', cookie: a.cookie, body: { to: 'bea@x.com', fileId: addShow('u1'), show: 'S' } });
    await env.DB.prepare('UPDATE inbox SET expires_at = 1').run();
    await env.DB.prepare("UPDATE users SET last_seen = 1 WHERE sub = 'u2'").run();
    await cleanUp(env);
    expect((await env.DB.prepare('SELECT COUNT(*) AS n FROM inbox').first()).n).toBe(0);
    expect((await env.DB.prepare('SELECT sub FROM users').all()).results.map((u) => u.sub)).toEqual(['u1']);
  });
});
