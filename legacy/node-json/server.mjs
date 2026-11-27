import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve, extname } from 'node:path';
import { randomBytes, timingSafeEqual, createHash } from 'node:crypto';
import { createConfigRepository, ConfigError } from './lib/config-repository.mjs';

const root = fileURLToPath(new URL('.', import.meta.url));
export function createApp(options = {}) {
  const repository = options.repository || createConfigRepository({ filePath: resolve(root, process.env.SITE_CONFIG_PATH || 'site-config.json'), defaultsPath: resolve(root, 'config/default-site-config.json') });
  const password = options.password ?? process.env.ADMIN_PASSWORD;
  const secure = options.secure ?? process.env.COOKIE_SECURE === 'true';
  const sessions = new Map(), attempts = new Map();
  const ttl = 8 * 60 * 60 * 1000;
  const json = (res, status, body, headers = {}) => { res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', ...headers }); res.end(JSON.stringify(body)); };
  const cookie = (value, age) => `frame_session=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${secure ? '; Secure' : ''}`;
  const hash = v => createHash('sha256').update(v).digest();
  function authenticated(req) {
    const token = /(?:^|;\s*)frame_session=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie || '')?.[1];
    if (!token) return false;
    const expiry = sessions.get(token);
    if (!expiry || expiry <= Date.now()) { sessions.delete(token); return false; }
    return token;
  }
  async function body(req) {
    let size = 0, chunks = [];
    for await (const chunk of req) { size += chunk.length; if (size > 1024 * 1024) throw new ConfigError('요청은 최대 1MB입니다.', 413); chunks.push(chunk); }
    try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { throw new ConfigError('올바른 JSON이 필요합니다.', 400); }
  }
  const app = http.createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' https: http:; media-src https: http:; frame-src 'self' https://www.youtube-nocookie.com; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'");
    try {
      const path = new URL(req.url, 'http://localhost').pathname;
      if (['POST', 'PUT', 'DELETE'].includes(req.method)) {
        if (req.headers['x-frame-request'] !== '1' || !req.headers['content-type']?.startsWith('application/json')) throw new ConfigError('허용되지 않은 요청입니다.', 403);
        if (req.headers.origin) {
          let origin; try { origin = new URL(req.headers.origin).host; } catch { throw new ConfigError('허용되지 않은 출처입니다.', 403); }
          if (origin !== req.headers.host) throw new ConfigError('허용되지 않은 출처입니다.', 403);
        }
        if (req.headers['sec-fetch-site'] === 'cross-site') throw new ConfigError('허용되지 않은 출처입니다.', 403);
      }
      if (path === '/api/auth' && req.method === 'GET') return json(res, 200, { authenticated: !!authenticated(req), configured: !!password && password.length >= 12 });
      if (path === '/api/login' && req.method === 'POST') {
        if (!password || password.length < 12) throw new ConfigError('서버의 ADMIN_PASSWORD를 12자 이상으로 설정한 후 재시작하세요.', 503);
        const key = req.socket.remoteAddress, now = Date.now();
        // Opportunistic cleanup keeps auth state bounded during a long-running process.
        for (const [k, v] of attempts) if (now - v.since > 600000) attempts.delete(k);
        for (const [k, expires] of sessions) if (expires <= now) sessions.delete(k);
        const rate = attempts.get(key) || { count: 0, since: now };
        if (rate.count >= 10) throw new ConfigError('로그인 시도가 많습니다. 10분 뒤 다시 시도하세요.', 429);
        const data = await body(req);
        if (typeof data.password !== 'string' || !timingSafeEqual(hash(data.password), hash(password))) { rate.count++; attempts.set(key, rate); throw new ConfigError('비밀번호를 확인하세요.', 401); }
        attempts.delete(key);
        const old = authenticated(req); if (old) sessions.delete(old);
        const token = randomBytes(32).toString('hex'); sessions.set(token, now + ttl);
        return json(res, 200, { ok: true }, { 'Set-Cookie': cookie(token, ttl / 1000) });
      }
      if (path === '/api/logout' && req.method === 'POST') { const token = authenticated(req); if (token) sessions.delete(token); return json(res, 200, { ok: true }, { 'Set-Cookie': cookie('', 0) }); }
      if (path === '/api/site-config' && req.method === 'GET') return json(res, 200, await repository.loadConfig());
      if (path === '/api/site-config' && req.method === 'PUT') {
        if (!authenticated(req)) throw new ConfigError('관리자 로그인이 필요합니다.', 401);
        const data = await body(req);
        return json(res, 200, await repository.saveConfig(data.config, data.expectedRevision));
      }
      if (!['GET', 'HEAD'].includes(req.method)) throw new ConfigError('허용되지 않은 요청 방식입니다.', 405);
      let asset;
      if (['/', '/index.html', '/FRAME-portfolio.html'].includes(path)) asset = 'index.html';
      else if (['/admin', '/admin.html'].includes(path)) {
        if (!authenticated(req)) { res.writeHead(302, { Location: '/login' }); return res.end(); }
        asset = 'admin.html';
      } else if (path === '/login') asset = 'login.html';
      else if (/^\/[a-z-]+\.(?:js|css)$/.test(path)) asset = path.slice(1);
      else if (/^\/assets\/[a-zA-Z0-9_-]+\.(?:webp|png|jpg|svg)$/.test(path)) asset = path.slice(1);
      else throw new ConfigError('페이지를 찾을 수 없습니다.', 404);
      const data = await readFile(resolve(root, 'public', asset)).catch(() => { throw new ConfigError('파일을 찾을 수 없습니다.', 404); });
      const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
      res.writeHead(200, { 'Content-Type': types[extname(asset)] }); res.end(req.method === 'HEAD' ? undefined : data);
    } catch (err) { json(res, err.status || 500, { message: err.status ? err.message : '서버 오류가 발생했습니다. 저장 경로와 파일 상태를 확인하세요.', errors: err.errors || [] }); }
  });
  return app;
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const host = process.env.HOST || '127.0.0.1', port = Number(process.env.PORT || 3000);
  const app = createApp();
  app.listen(port, host, () => {
    console.log(`FRAME: http://${host}:${port}\n관리자: http://${host}:${port}/admin`);
    if (!process.env.ADMIN_PASSWORD || process.env.ADMIN_PASSWORD.length < 12) console.log('관리자 로그인은 .env에 12자 이상의 ADMIN_PASSWORD를 설정하면 활성화됩니다.');
  });
}
