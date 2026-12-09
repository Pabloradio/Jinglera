// A simulated Google (OAuth + Drive) for the tests. Accounts and files live in memory.
import { env } from 'cloudflare:test';

export const SCOPES = 'https://www.googleapis.com/auth/drive.file';
const token = (req) => (req.headers.get('Authorization') || '').replace('Bearer at-', '');

export function makeGoogle() {
  const g = {
    accounts: {},      // code -> {sub, email, name, noRefresh?, scope?, noEmail?}
    users: {},         // sub (Drive permissionId) -> Drive «about» user
    refresh: {},       // refresh token -> sub
    revoked: new Set(),
    files: {},         // fileId -> {owner, name, mimeType, size, body, trashed}
    calls: [],
    fail: false,
  };
  g.addAccount = (code, sub, email, name, extra = {}) => { g.accounts[code] = { sub, email, name, ...extra }; };
  g.fetch = async (input, init = {}) => {
    const req = new Request(input, init);
    const url = new URL(req.url);
    g.calls.push(url.origin + url.pathname);
    if (g.fail) return new Response('{"error":"backendError"}', { status: 500 });
    if (url.href === 'https://oauth2.googleapis.com/token') {
      const p = new URLSearchParams(await req.text());
      if (p.get('client_secret') !== env.GOOGLE_CLIENT_SECRET) return Response.json({ error: 'invalid_client' }, { status: 401 });
      if (p.get('grant_type') === 'authorization_code') {
        const a = g.accounts[p.get('code')];
        if (!a || p.get('redirect_uri') !== 'postmessage') return Response.json({ error: 'invalid_grant' }, { status: 400 });
        delete g.accounts[p.get('code')]; // codes are single-use
        const rt = a.noRefresh ? undefined : 'rt-' + a.sub + '-' + Math.random();
        if (rt) g.refresh[rt] = a.sub;
        g.users[a.sub] = { permissionId: a.sub, emailAddress: a.noEmail ? undefined : a.email, displayName: a.name };
        // Only drive.file is asked for: Google sends no id_token.
        return Response.json({ access_token: 'at-' + a.sub, expires_in: 3599, refresh_token: rt, scope: a.scope ?? SCOPES });
      }
      if (p.get('grant_type') === 'refresh_token') {
        const sub = g.refresh[p.get('refresh_token')];
        if (!sub || g.revoked.has(p.get('refresh_token'))) return Response.json({ error: 'invalid_grant' }, { status: 400 });
        return Response.json({ access_token: 'at-' + sub, expires_in: 3599, scope: SCOPES });
      }
    }
    if (url.href === 'https://oauth2.googleapis.com/revoke') {
      // Like Google: revoking any token of a grant (access or refresh) withdraws the whole grant.
      const t = new URLSearchParams(await req.text()).get('token');
      g.revoked.add(t);
      const sub = g.refresh[t] || (t && t.startsWith('at-') ? t.slice(3) : null);
      for (const [rt, s] of Object.entries(g.refresh)) if (s === sub) g.revoked.add(rt);
      return new Response('{}');
    }
    if (url.hostname === 'www.googleapis.com' && url.pathname === '/drive/v3/about') {
      const u = g.users[token(req)];
      if (!u) return Response.json({ error: { code: 401 } }, { status: 401 });
      return Response.json({ user: u });
    }
    const m = url.pathname.match(/^\/drive\/v3\/files\/([^/]+)$/);
    if (url.hostname === 'www.googleapis.com' && m) {
      const sub = token(req);
      const f = g.files[decodeURIComponent(m[1])];
      if (!f || f.owner !== sub) return Response.json({ error: { code: 404 } }, { status: 404 });
      if (url.searchParams.get('alt') === 'media') return new Response(f.body, { headers: { 'Content-Length': String(f.body.length) } });
      return Response.json({ id: m[1], name: f.name, mimeType: f.mimeType, size: String(f.size ?? f.body.length), trashed: !!f.trashed });
    }
    throw new Error('unexpected fetch ' + url.href);
  };
  return g;
}
