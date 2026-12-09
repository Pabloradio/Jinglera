// Jinglera API — api.jinglera.com. See server/README.md and docs/ARCHITECTURE.md.
import { HttpError, json, withCors, preflight, requireAppRequest } from './http.js';
import { GoogleError } from './google.js';
import * as auth from './auth.js';
import * as inbox from './inbox.js';
import * as links from './links.js';
import { cleanUp } from './cron.js';

/** [method, pattern, handler, needs the app's CSRF header] */
const ROUTES = [
  ['GET', /^\/health$/, () => json({ ok: true }), false],
  ['POST', /^\/auth\/google$/, auth.signIn, true],
  ['POST', /^\/auth\/token$/, auth.token, true],
  ['POST', /^\/auth\/logout$/, auth.logout, true],
  ['POST', /^\/auth\/logout-all$/, auth.logoutAll, true],
  ['DELETE', /^\/me$/, auth.deleteMe, true],
  ['POST', /^\/inbox$/, inbox.send, true],
  ['GET', /^\/inbox$/, inbox.list, true],
  ['GET', /^\/inbox\/([A-Za-z0-9_-]{1,64})\/file$/, inbox.download, true],
  ['POST', /^\/inbox\/([A-Za-z0-9_-]{1,64})\/dismiss$/, inbox.dismiss, true],
  ['POST', /^\/blocks$/, inbox.block, true],
  ['POST', /^\/links$/, links.create, true],
  ['GET', /^\/links\/([A-Za-z0-9_-]{1,64})$/, links.fetchLink, false],
];

async function route(req, env) {
  const url = new URL(req.url);
  if (req.method === 'OPTIONS') return preflight(req, env);
  let pathMatched = false;
  for (const [method, re, handler, guarded] of ROUTES) {
    const m = url.pathname.match(re);
    if (!m) continue;
    pathMatched = true;
    if (method !== req.method) continue;
    if (guarded) requireAppRequest(req, env);
    return handler(req, env, ...m.slice(1));
  }
  throw new HttpError(pathMatched ? 405 : 404, pathMatched ? 'method_not_allowed' : 'not_found');
}

export default {
  async fetch(req, env) {
    let res;
    try {
      res = await route(req, env);
    } catch (e) {
      if (e instanceof HttpError) res = json({ error: e.code }, e.status);
      else if (e instanceof GoogleError) res = json({ error: e.code }, e.status >= 400 && e.status < 500 ? e.status : 502);
      else {
        // Never log request bodies, cookies or tokens: only the path and the error's name.
        console.error('unhandled', new URL(req.url).pathname, e && e.name, e && e.message && e.message.slice(0, 80));
        res = json({ error: 'server_error' }, 500);
      }
    }
    return withCors(res, req, env);
  },
  async scheduled(controller, env, ctx) {
    ctx.waitUntil(cleanUp(env));
  },
};
