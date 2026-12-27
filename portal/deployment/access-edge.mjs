/** Portable authenticated edge. Trust, identities and origin custody are installation
 * inputs, never source defaults. This file does not enroll or deploy anything. */
const actorToken = value => typeof value === 'string' && /^[A-Za-z0-9@._+-]{1,120}$/.test(value);
const closed = (status, text) => new Response(text, {status, headers: {'Cache-Control': 'private, no-store'}});
const decode = value => Uint8Array.from(atob(value.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const object = value => JSON.parse(new TextDecoder().decode(decode(value)));
const jsonArray = (value, label, max) => {
  const rows = JSON.parse(value);
  if (!Array.isArray(rows) || rows.length > max) throw Error('Invalid ' + label);
  return rows;
};

/** One immutable trust configuration and a bounded public-signing-key cache.
 * No token, request, authenticated identity or response is cached. */
export class AccessIdentityVerifier {
  #config; #fetch; #now; #keys = null; #until = 0; #inflight = null;
  constructor({issuer, audience, principals, fetchImpl = fetch, now = Date.now} = {}) {
    const url = new URL(issuer);
    if (url.origin !== issuer || url.protocol !== 'https:' || !url.hostname.endsWith('.cloudflareaccess.com') ||
        typeof audience !== 'string' || !/^[A-Za-z0-9_-]{1,200}$/.test(audience) ||
        !Array.isArray(principals) || !principals.length || principals.length > 100 ||
        principals.some(p => !p || Object.keys(p).some(k => !['kind','subject','actor','technical','team'].includes(k)) ||
          !['email','service'].includes(p.kind) || typeof p.subject !== 'string' || !p.subject || p.subject.length > 254 ||
          !actorToken(p.actor) || typeof p.technical !== 'boolean' || typeof p.team !== 'boolean') ||
        new Set(principals.map(p => p.kind + ':' + p.subject.toLowerCase())).size !== principals.length ||
        typeof fetchImpl !== 'function' || typeof now !== 'function') throw Error('Explicit Access trust and principal bindings required');
    this.#config = {issuer, audience, principals: structuredClone(principals)};
    this.#fetch = fetchImpl; this.#now = now;
  }
  async #keySet() {
    if (this.#keys && this.#now() < this.#until) return this.#keys;
    if (!this.#inflight) this.#inflight = (async () => {
      const response = await this.#fetch(this.#config.issuer + '/cdn-cgi/access/certs', {redirect:'error', signal:AbortSignal.timeout(5000)});
      if (!response.ok || !response.body) throw Error('Signing keys unavailable');
      const reader = response.body.getReader(), chunks = []; let size = 0;
      try {
        for (;;) {
          const {done, value} = await reader.read(); if (done) break;
          size += value.byteLength; if (size > 131072) throw Error('Signing keys exceed bound'); chunks.push(value);
        }
      } finally { await reader.cancel().catch(() => {}); }
      const bytes = new Uint8Array(size); let offset = 0;
      for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
      const data = JSON.parse(new TextDecoder().decode(bytes));
      if (!Array.isArray(data.keys) || !data.keys.length || data.keys.length > 20) throw Error('Invalid signing keys');
      this.#keys = data.keys; this.#until = this.#now() + 300000; return this.#keys;
    })().finally(() => { this.#inflight = null; });
    return this.#inflight;
  }
  async verify(request) {
    try {
      const token = request.headers.get('cf-access-jwt-assertion');
      if (!token || token.length > 16384) return null;
      const parts = token.split('.'); if (parts.length !== 3) return null;
      const header = object(parts[0]), claims = object(parts[1]), now = this.#now() / 1000, c = this.#config;
      if (header.alg !== 'RS256' || typeof header.kid !== 'string' || header.kid.length > 128 ||
          claims.iss !== c.issuer || claims.type !== 'app' ||
          !(typeof claims.aud === 'string' ? claims.aud === c.audience : Array.isArray(claims.aud) && claims.aud.includes(c.audience)) ||
          !Number.isFinite(claims.exp) || claims.exp <= now ||
          claims.nbf !== undefined && (!Number.isFinite(claims.nbf) || claims.nbf > now) ||
          claims.iat !== undefined && (!Number.isFinite(claims.iat) || claims.iat > now + 60)) return null;
      const jwk = (await this.#keySet()).find(k => k.kid === header.kid && k.kty === 'RSA' && (!k.alg || k.alg === 'RS256'));
      if (!jwk) return null;
      const key = await crypto.subtle.importKey('jwk', jwk, {name:'RSASSA-PKCS1-v1_5', hash:'SHA-256'}, false, ['verify']);
      if (!await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, decode(parts[2]), new TextEncoder().encode(parts[0] + '.' + parts[1]))) return null;
      // Service credentials never inherit a human's technical role through an email claim.
      const service = typeof claims.common_name === 'string' && claims.common_name.length > 0;
      const principal = c.principals.find(p => service ? p.kind === 'service' && p.subject === claims.common_name :
        p.kind === 'email' && typeof claims.sub === 'string' && !!claims.sub &&
        typeof claims.email === 'string' && p.subject.toLowerCase() === claims.email.trim().toLowerCase());
      return principal ? {actor:principal.actor, technical:principal.technical, team:principal.team} : null;
    } catch { return null; }
  }
}

const writePaths = new Set(['/api/chat/workforce','/api/chat/predictions','/api/chat/widget-board','/api/chat/portal-settings',
  '/api/chat/actions','/api/chat/office/operations','/api/chat/calendar/settings','/api/chat/calendar/share','/api/chat/notifications']);
const writes = path => writePaths.has(path) || /^\/api\/chat\/team\/sessions\/[a-f0-9-]{36}\/messages$/.test(path) ||
  /^\/api\/chat\/conversations(?:\/[a-f0-9-]{36}\/messages)?$/.test(path);

export class PortalEdgeProxy {
  #origin; #public; #prefix; #secret; #restricted; #verify; #fetch;
  constructor({publicOrigin, origin, originPrefix, originSecret, technicalAssetPaths, verifier, fetchImpl = fetch} = {}) {
    const upstream = new URL(origin), client = new URL(publicOrigin);
    if (upstream.origin !== origin || client.origin !== publicOrigin || upstream.protocol !== 'https:' || client.protocol !== 'https:' ||
        typeof originPrefix !== 'string' || originPrefix && !/^\/[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*$/.test(originPrefix) ||
        typeof originSecret !== 'string' || originSecret.length < 32 || originSecret.length > 4096 || /[\r\n]/.test(originSecret) ||
        !Array.isArray(technicalAssetPaths) || technicalAssetPaths.length > 2000 ||
        technicalAssetPaths.some(p => typeof p !== 'string' || p.length > 500 || !p.startsWith('/') || /[%\\?#\x00-\x20]/.test(p) || p.includes('//') || p.split('/').includes('..')) ||
        !verifier || typeof verifier.verify !== 'function' || typeof fetchImpl !== 'function') throw Error('Explicit protected portal routing required');
    this.#origin = origin; this.#public = publicOrigin; this.#prefix = originPrefix; this.#secret = originSecret;
    this.#restricted = new Set(technicalAssetPaths); this.#verify = verifier; this.#fetch = fetchImpl;
  }
  async fetch(request) {
    const incoming = new URL(request.url), path = incoming.pathname;
    if (incoming.origin !== this.#public || /[%\\\x00-\x20]/.test(path) || path.includes('//')) return closed(404, 'Not found');
    const write = request.method === 'POST' && writes(path);
    if (!['GET','HEAD'].includes(request.method) && !write) return closed(405, 'Not enabled');
    const identity = await this.#verify.verify(request);
    if (!identity || !actorToken(identity.actor)) return closed(403, 'Forbidden');
    const team = path === '/api/chat/team' || path.startsWith('/api/chat/team/');
    const technical = path === '/team' || path === '/team.html' || path.startsWith('/team/') ||
      path.startsWith('/api/chat/technical/') || path === '/api/chat/technical';
    if ((technical || this.#restricted.has(path)) && identity.technical !== true || team && identity.team !== true) return closed(404, 'Not found');
    if (write && request.headers.get('origin') !== this.#public) return closed(403, 'Open the assigned office before making changes');
    const upstream = new URL(this.#origin);
    upstream.pathname = this.#prefix + (path === '/manifest.webmanifest' ? '/api/chat/portal-manifest' : path);
    upstream.search = incoming.search;
    // Deliberately rebuild headers. Never forward caller-supplied actors, secrets,
    // Authorization/cookies, Access tokens or a browser-selected technical surface.
    const headers = new Headers({'x-portal-origin-auth':this.#secret, 'x-portal-actor':identity.actor,
      'x-portal-surface':technical || team ? 'technical' : 'office'});
    for (const name of ['accept','content-type','origin','last-event-id','x-portal-expected-actor-scope']) {
      const value = request.headers.get(name); if (value) headers.set(name, value);
    }
    try {
      const response = await this.#fetch(upstream, {method:request.method, headers, body:write ? request.body : undefined,
        redirect:'manual', cf:{cacheTtl:0, cacheEverything:false}});
      const result = new Response(response.body, response);
      if (path === '/manifest.webmanifest' && response.ok) result.headers.set('Content-Type', 'application/manifest+json; charset=utf-8');
      result.headers.set('Cache-Control', response.headers.get('Content-Type')?.includes('text/event-stream') ? 'private, no-store, no-transform' : 'private, no-store');
      result.headers.set('Cloudflare-CDN-Cache-Control','no-store'); result.headers.set('X-Robots-Tag','noindex, nofollow, noarchive');
      result.headers.set('Referrer-Policy','no-referrer'); return result;
    } catch { return closed(502,'Portal origin temporarily unavailable'); }
  }
}

// Trusted environment identity -> configuration/key cache only; no request data.
const installations = new WeakMap();
export default {
  async fetch(request, env) {
    try {
      let proxy = installations.get(env);
      if (!proxy) {
        proxy = new PortalEdgeProxy({publicOrigin:env.PUBLIC_ORIGIN, origin:env.ORIGIN, originPrefix:env.ORIGIN_PREFIX,
          originSecret:env.ORIGIN_AUTH_SECRET, technicalAssetPaths:jsonArray(env.TECHNICAL_ASSET_PATHS,'technical assets',2000),
          verifier:new AccessIdentityVerifier({issuer:env.ACCESS_ISSUER, audience:env.ACCESS_AUDIENCE,
            principals:jsonArray(env.PRINCIPAL_BINDINGS,'principal bindings',100)})});
        installations.set(env,proxy);
      }
      return await proxy.fetch(request);
    } catch { return closed(503,'Portal routing is not configured'); }
  }
};
