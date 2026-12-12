// Download links for people without a Google account. The link carries a random token; only its hash is stored.
import { DAY, HttpError, json, readJson, cleanText, shareDays } from './http.js';
import { randomId, sha256 } from './crypto.js';
import { requireSession } from './auth.js';
import { checkFileId, checkShowFile, streamShow } from './inbox.js';
import { useLimit } from './limits.js';

export const LINK_MAX_DOWNLOADS = 100;

// POST /links {fileId, show, days} — days: 7, 30 or 90 (default 30)
export async function create(req, env) {
  const s = await requireSession(req, env);
  const body = await readJson(req);
  const fileId = checkFileId(body.fileId);
  const show = cleanText(body.show, 120) || 'Show';
  await useLimit(env, s.sub, 'link');
  await checkShowFile(env, s, fileId);
  const token = randomId(32);
  const now = Date.now();
  const expiresAt = now + shareDays(body.days) * DAY;
  await env.DB.prepare(
    `INSERT INTO links (token_hash, from_sub, file_id, show_name, created_at, expires_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)`
  ).bind(await sha256(token), s.sub, fileId, show, now, expiresAt).run();
  const base = String(env.APP_URL || 'https://jinglera.com').replace(/\/$/, '');
  return json({ ok: true, token, url: `${base}/#link=${token}`, expiresAt: expiresAt });
}

// GET /links/:token — public: whoever has the link can download the show until it expires.
export async function fetchLink(req, env, token) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) throw new HttpError(404, 'not_found');
  const row = await env.DB.prepare(
    `UPDATE links SET downloads = downloads + 1 WHERE token_hash = ?1 AND expires_at > ?2 AND downloads < ?3
     RETURNING from_sub, file_id, show_name`
  ).bind(await sha256(token), Date.now(), LINK_MAX_DOWNLOADS).first();
  if (!row) throw new HttpError(404, 'not_found');
  return streamShow(env, row.from_sub, row.file_id, row.show_name);
}
