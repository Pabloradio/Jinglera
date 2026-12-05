// A simulated Google (OAuth + Drive) for the tests. Accounts and files live in memory.
import { env } from 'cloudflare:test';

const b64 = (o) => {
  let bin = '';
  for (const b of new TextEncoder().encode(JSON.stringify(o))) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
export const SCOPES = 'https://www.googleapis.com/auth/drive.file openid https://www.googleapis.com/auth/userinfo.email';

export function makeGoogle() {
  const g = {
    accounts: {},      // code -> {sub, email, name, noRefresh?, scope?}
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
        const id = { iss: 'https://accounts.google.com', aud: env.GOOGLE_CLIENT_ID, sub: a.sub, email: a.email,
          email_verified: a.unverified ? false : true, name: a.name, exp: Math.floor(Date.now() / 1000) + 3600 };
        return Response.json({ access_token: 'at-' + a.sub, expires_in: 3599, refresh_token: rt,
          scope: a.scope ?? SCOPES, id_token: 'x.' + b64(id) + '.sig' });
      }
      if (p.get('grant_type') === 'refresh_token') {
        const sub = g.refresh[p.get('refresh_token')];
        if (!sub || g.revoked.has(p.get('refresh_token'))) return Response.json({ error: 'invalid_grant' }, { status: 400 });
        return Response.json({ access_token: 'at-' + sub, expires_in: 3599, scope: SCOPES });
      }
    }
    if (url.href === 'https://oauth2.googleapis.com/revoke') {
      g.revoked.add(new URLSearchParams(await req.text()).get('token'));
      return new Response('{}');
    }
    const m = url.pathname.match(/^\/drive\/v3\/files\/([^/]+)$/);
    if (url.hostname === 'www.googleapis.com' && m) {
      const sub = (req.headers.get('Authorization') || '').replace('Bearer at-', '');
      const f = g.files[decodeURIComponent(m[1])];
      if (!f || f.owner !== sub) return Response.json({ error: { code: 404 } }, { status: 404 });
      if (url.searchParams.get('alt') === 'media') return new Response(f.body, { headers: { 'Content-Length': String(f.body.length) } });
      return Response.json({ id: m[1], name: f.name, mimeType: f.mimeType, size: String(f.size ?? f.body.length), trashed: !!f.trashed });
    }
    throw new Error('unexpected fetch ' + url.href);
  };
  return g;
}
