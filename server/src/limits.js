// Daily per-user limits. They protect the free quotas and stop abuse of sending.
import { HttpError, today } from './http.js';

export const LIMITS = {
  token: 300,     // new 1-hour access tokens per day (one an hour is normal)
  send: 20,       // shows sent to people per day
  link: 20,       // download links created per day
  download: 100,  // inbox downloads per day (as recipient)
};

/** Counts one use of `kind`; throws 429 when over the day's limit. One D1 write. */
export async function useLimit(env, sub, kind) {
  const row = await env.DB.prepare(
    `INSERT INTO usage (sub, day, kind, count) VALUES (?1, ?2, ?3, 1)
     ON CONFLICT (sub, day, kind) DO UPDATE SET count = count + 1
     RETURNING count`
  ).bind(sub, today(), kind).first();
  if (row.count > LIMITS[kind]) throw new HttpError(429, 'limit_' + kind);
}
