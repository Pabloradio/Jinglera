// Daily clean-up (Cron Trigger, free): deletes whatever has expired.
import { DAY } from './http.js';
import { deleteUser } from './auth.js';

export const USER_IDLE_DAYS = 180;

export async function cleanUp(env, now = Date.now()) {
  await env.DB.batch([
    env.DB.prepare('DELETE FROM sessions WHERE expires_at <= ?1').bind(now),
    env.DB.prepare('DELETE FROM inbox WHERE expires_at <= ?1').bind(now),
    env.DB.prepare('DELETE FROM links WHERE expires_at <= ?1').bind(now),
    env.DB.prepare('DELETE FROM usage WHERE day < ?1').bind(new Date(now - 2 * DAY).toISOString().slice(0, 10)),
  ]);
  const { results } = await env.DB.prepare('SELECT sub, email_hash FROM users WHERE last_seen < ?1 LIMIT 100')
    .bind(now - USER_IDLE_DAYS * DAY).all();
  for (const u of results) await deleteUser(env, u.sub, u.email_hash);
}
