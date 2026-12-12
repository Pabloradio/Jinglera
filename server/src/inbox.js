// Inbox: a show sent to a person appears in their Jinglera. The .zip stays in the sender's Drive and is
// streamed to the recipient on demand, never stored here.
import { DAY, HttpError, json, readJson, cleanText, shareDays } from './http.js';
import { randomId, emailHash } from './crypto.js';
import { requireSession, accessFor } from './auth.js';
import { fileMeta, fileStream } from './google.js';
import { useLimit } from './limits.js';

export const MAX_SHOW_BYTES = 2 * 1024 * 1024 * 1024; // 2 GB
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/;
const FILE_ID_RE = /^[A-Za-z0-9_-]{10,200}$/;

export function checkFileId(v) {
  const id = String(v ?? '');
  if (!FILE_ID_RE.test(id)) throw new HttpError(400, 'bad_file_id');
  return id;
}

/** Checks, with the sender's own permission, that the file exists in their Drive and looks like a show. */
export async function checkShowFile(env, s, fileId) {
  const a = await accessFor(env, s.sub, s.refreshEnc);
  const m = await fileMeta(a.accessToken, fileId);
  const isZip = m.mimeType === 'application/zip' || m.mimeType === 'application/x-zip-compressed' || /\.zip$/i.test(m.name || '');
  if (!isZip) throw new HttpError(400, 'not_a_show');
  if (Number(m.size) > MAX_SHOW_BYTES) throw new HttpError(413, 'show_too_large');
  return m;
}

// POST /inbox {to, fileId, show, message, days} — days: 7, 30 or 90 (default 30)
export async function send(req, env) {
  const s = await requireSession(req, env);
  const body = await readJson(req);
  const to = cleanText(body.to, 320).toLowerCase();
  if (!EMAIL_RE.test(to)) throw new HttpError(400, 'bad_email');
  const fileId = checkFileId(body.fileId);
  const show = cleanText(body.show, 120) || 'Show';
  const message = cleanText(body.message, 500);
  const expiresAt = Date.now() + shareDays(body.days) * DAY;
  await useLimit(env, s.sub, 'send');
  await checkShowFile(env, s, fileId);

  const toHash = await emailHash(to, env.EMAIL_PEPPER);
  // A blocked sender is told nothing different (no way to learn they were blocked); the item is just not stored.
  const recipient = await env.DB.prepare('SELECT sub FROM users WHERE email_hash = ?1').bind(toHash).first();
  if (recipient) {
    const blocked = await env.DB.prepare('SELECT 1 FROM blocks WHERE owner_sub = ?1 AND blocked_sub = ?2').bind(recipient.sub, s.sub).first();
    if (blocked) return json({ ok: true, id: randomId(16), expiresAt });
  }
  const id = randomId(16);
  const now = Date.now();
  await env.DB.prepare(
    `INSERT INTO inbox (id, to_hash, from_sub, from_name, file_id, show_name, message, created_at, expires_at)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)`
  ).bind(id, toHash, s.sub, s.name, fileId, show, message, now, expiresAt).run();
  return json({ ok: true, id, expiresAt });
}

// GET /inbox
export async function list(req, env) {
  const s = await requireSession(req, env);
  const { results } = await env.DB.prepare(
    `SELECT i.id, i.from_name, i.show_name, i.message, i.created_at, i.expires_at
     FROM inbox i WHERE i.to_hash = ?1 AND i.expires_at > ?2
       AND NOT EXISTS (SELECT 1 FROM blocks b WHERE b.owner_sub = ?3 AND b.blocked_sub = i.from_sub)
     ORDER BY i.created_at DESC LIMIT 50`
  ).bind(s.emailHash, Date.now(), s.sub).all();
  return json({
    items: results.map((r) => ({
      id: r.id, from: r.from_name, show: r.show_name, message: r.message, sentAt: r.created_at, expiresAt: r.expires_at,
    })),
  });
}

async function ownItem(env, s, id) {
  const item = await env.DB.prepare('SELECT * FROM inbox WHERE id = ?1 AND to_hash = ?2 AND expires_at > ?3')
    .bind(String(id).slice(0, 64), s.emailHash, Date.now()).first();
  if (!item) throw new HttpError(404, 'not_found');
  return item;
}

/** Streams a Drive file with the sender's permission. Shared by the inbox and download links. */
export async function streamShow(env, senderSub, fileId, showName) {
  const sender = await env.DB.prepare('SELECT refresh_enc FROM users WHERE sub = ?1').bind(senderSub).first();
  if (!sender || !sender.refresh_enc) throw new HttpError(410, 'sender_gone');
  let a;
  try { a = await accessFor(env, senderSub, sender.refresh_enc); }
  catch (e) { if (e.code === 'reauth') throw new HttpError(410, 'sender_gone'); throw e; }
  const res = await fileStream(a.accessToken, fileId);
  const name = (showName || 'show').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').slice(0, 100) + '.zip';
  const headers = {
    'Content-Type': 'application/zip',
    'Content-Disposition': `attachment; filename="show.zip"; filename*=UTF-8''${encodeURIComponent(name)}`,
    'Cache-Control': 'no-store',
  };
  const len = res.headers.get('Content-Length');
  if (len) headers['Content-Length'] = len;
  return new Response(res.body, { status: 200, headers });
}

// GET /inbox/:id/file
export async function download(req, env, id) {
  const s = await requireSession(req, env);
  const item = await ownItem(env, s, id);
  const blocked = await env.DB.prepare('SELECT 1 FROM blocks WHERE owner_sub = ?1 AND blocked_sub = ?2').bind(s.sub, item.from_sub).first();
  if (blocked) throw new HttpError(404, 'not_found');
  await useLimit(env, s.sub, 'download');
  return streamShow(env, item.from_sub, item.file_id, item.show_name);
}

// POST /inbox/:id/dismiss
export async function dismiss(req, env, id) {
  const s = await requireSession(req, env);
  const item = await ownItem(env, s, id);
  await env.DB.prepare('DELETE FROM inbox WHERE id = ?1').bind(item.id).run();
  return json({ ok: true });
}

// POST /blocks {inboxId} — block the sender of that item and remove everything they sent you.
export async function block(req, env) {
  const s = await requireSession(req, env);
  const body = await readJson(req);
  const item = await ownItem(env, s, body.inboxId);
  await env.DB.batch([
    env.DB.prepare('INSERT OR IGNORE INTO blocks (owner_sub, blocked_sub, created_at) VALUES (?1, ?2, ?3)').bind(s.sub, item.from_sub, Date.now()),
    env.DB.prepare('DELETE FROM inbox WHERE to_hash = ?1 AND from_sub = ?2').bind(s.emailHash, item.from_sub),
  ]);
  return json({ ok: true });
}
