import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';
import { DEFAULT_CONFIG, cloneConfig } from '../src/lib/default-config.ts';
import sampleConfig from './fixtures/sample-site-config.json';
import { youtubeId, validateConfig, videoUses, videoSchema } from '../src/lib/config-schema.ts';
import { ConfigError, createSettingsRepository, parseRevision, parseConfig, exportConfig, importConfig } from '../src/lib/config-storage.ts';
import type { Database } from '../src/lib/supabase-client.ts';
import { thumbnail } from '../src/lib/config-schema.ts';

test('project default preserves the supplied 48-film configuration and placement', () => {
  assert.deepEqual(validateConfig(DEFAULT_CONFIG), []);
  assert.equal(DEFAULT_CONFIG.site.brand, '재이디필름'); assert.equal(DEFAULT_CONFIG.pages.work.title, 'JD FILM');
  assert.equal(DEFAULT_CONFIG.site.title, 'FRAME — Film Portfolio'); assert.equal(DEFAULT_CONFIG.theme.background, '#031230');
  assert.equal(Object.keys(DEFAULT_CONFIG.videos).length, 48);
  assert.deepEqual(DEFAULT_CONFIG.sections.map(s => s.videoIds.length), [9, 23, 10]);
  assert.equal(DEFAULT_CONFIG.pages.work.grid.featured, 'last-swell');
  assert.deepEqual(DEFAULT_CONFIG.pages.work.grid.small, ['night-drive', 'blue-nights', 'video-4303c1ee-a775-4f13-89e8-7a73d25b8097', 'fisherman']);
  assert.equal(DEFAULT_CONFIG.pages.reel.videoId, null); assert.equal(DEFAULT_CONFIG.pages.contact.email, '');
  const youtube = Object.values(DEFAULT_CONFIG.videos).filter(v => v.type === 'youtube');
  assert.equal(youtube.length, 44); assert.equal(youtube.filter(v => v.thumbnail === '').length, 44);
  for (const video of youtube) { const id = youtubeId(video.url); assert.ok(id); assert.equal(thumbnail(video), `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`); }
});

const TEST_CONFIG = parseConfig(sampleConfig);
const row = (config: unknown = TEST_CONFIG, revision: string | number = 1) => ({ id: 'main', config, admin_user_id: '11111111-1111-4111-8111-111111111111', revision, updated_at: '2026-11-28T00:00:00Z' });
function fixture(respond: (url: URL, init: RequestInit) => Response | Promise<Response>) {
  const calls: { url: URL; init: RequestInit }[] = [];
  const client = createClient<Database>('https://unit-test.supabase.co', 'public-test-key', { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }, global: { fetch: async (input, init) => { const url = new URL(String(input)); calls.push({ url, init: init || {} }); return respond(url, init || {}); } } });
  return { calls, repository: createSettingsRepository(client) };
}
const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json' } });
test('default schema, original grid, shared references and three sections', () => {
  assert.deepEqual(validateConfig(TEST_CONFIG), []); assert.equal(TEST_CONFIG.sections.length, 3); assert.equal(TEST_CONFIG.pages.work.grid.small.length, 4);
  assert.equal(TEST_CONFIG.videos.nova.id, TEST_CONFIG.sections[1].videoIds[1]);
});
test('YouTube four formats and spoofed domains/protocol rejection', () => {
  const id = 'dQw4w9WgXcQ';
  for (const url of [`https://www.youtube.com/watch?v=${id}`, `https://youtu.be/${id}?si=xyz`, `https://youtube.com/shorts/${id}`, `https://youtube.com/embed/${id}`]) assert.equal(youtubeId(url), id);
  for (const url of [`https://youtube.com.evil.test/watch?v=${id}`, `https://youtube.com@evil.test/watch?v=${id}`, 'javascript:alert(1)', 'https://youtu.be/bad', `https://youtu.be/${id}/other`]) assert.equal(youtubeId(url), null);
});
test('malformed settings produce field errors', () => {
  for (const v of [null, [], {}, 42, 'json']) assert.ok(validateConfig(v).length);
  const c = cloneConfig(TEST_CONFIG); c.videos.nova.url = 'bad'; assert.ok(validateConfig(c).some(i => i.path === 'videos.nova.url'));
  c.videos.nova.url = ''; c.theme.background = 'red'; assert.ok(validateConfig(c).some(i => i.path === 'theme.background'));
});
test('dangling references, duplicate IDs and auth fields in JSON are rejected', () => {
  const c = cloneConfig(TEST_CONFIG); delete c.videos.nova; assert.ok(validateConfig(c).length);
  for (const extra of [{ password: 'test' }, { access_token: 'token' }, { admin: true }]) assert.ok(validateConfig({ ...TEST_CONFIG, ...extra }).length);
  const d = cloneConfig(TEST_CONFIG); d.navigation[1].id = d.navigation[0].id; assert.ok(validateConfig(d).length);
});
test('video type and image URL validation', () => {
  const v = { ...TEST_CONFIG.videos.nova, url: 'https://youtu.be/dQw4w9WgXcQ' }; assert.equal(videoSchema.safeParse(v).success, false);
  assert.equal(videoSchema.safeParse({ ...v, type: 'youtube' }).success, true);
  assert.equal(videoSchema.safeParse({ ...v, type: 'youtube', thumbnail: 'javascript:alert(1)' }).success, false);
});
test('SDK loads exact main row; startup never writes or upserts', async () => {
  const f = fixture(() => json([row()])), loaded = await f.repository.loadConfig();
  assert.equal(loaded.kind, 'ready'); assert.equal(loaded.revision, '1'); assert.deepEqual(loaded.config, TEST_CONFIG);
  assert.equal(f.calls.length, 1); assert.equal(f.calls[0].init.method, 'GET'); assert.equal(f.calls[0].url.pathname, '/rest/v1/jdfilm_site_settings'); assert.equal(f.calls[0].url.searchParams.get('id'), 'eq.main');
});
test('NULL config differs from missing row without seeding data', async () => {
  const empty = fixture(() => json([row(null)])); assert.equal((await empty.repository.loadConfig()).kind, 'empty'); assert.equal(empty.calls.length, 1);
  const missing = fixture(() => json([])); await assert.rejects(missing.repository.loadConfig(), (e: unknown) => e instanceof ConfigError && e.code === 'missing-row'); assert.equal(missing.calls.length, 1);
});
test('read errors and unavailable network never mean an unregistered config', async () => {
  const http = fixture(() => json({ code: '42501', message: 'denied' }, 403)); await assert.rejects(http.repository.loadConfig(), (e: unknown) => e instanceof ConfigError && e.code === 'read');
  const network = fixture(() => { throw new TypeError('Failed to fetch'); }); await assert.rejects(network.repository.loadConfig(), (e: unknown) => e instanceof ConfigError && e.code === 'read'); assert.equal(network.calls.length, 1);
});
test('invalid stored JSON is reported and never applied or overwritten', async () => {
  const f = fixture(() => json([row({ ...TEST_CONFIG, schemaVersion: 99 })])); const loaded = await f.repository.loadConfig();
  assert.equal(loaded.kind, 'invalid'); assert.equal(loaded.config, null); assert.ok(loaded.issues.length); assert.equal(f.calls.length, 1);
});
test('UPDATE sends only a config object and filters by independently loaded DB revision', async () => {
  const draft = cloneConfig(TEST_CONFIG); draft.site.brand = 'DB EDIT';
  const f = fixture(() => json({ config: draft, revision: 8, updated_at: '2026-11-28T01:00:00Z' }));
  const saved = await f.repository.saveConfig(draft, '7'), call = f.calls[0], body = JSON.parse(String(call.init.body));
  assert.equal(call.init.method, 'PATCH'); assert.deepEqual(Object.keys(body), ['config']); assert.equal(typeof body.config, 'object'); assert.equal(call.url.searchParams.get('id'), 'eq.main'); assert.equal(call.url.searchParams.get('revision'), 'eq.7');
  assert.equal(saved.revision, '8'); assert.equal(saved.config.revision, TEST_CONFIG.revision); assert.equal(saved.config.updatedAt, TEST_CONFIG.updatedAt); assert.equal(saved.updatedAt, '2026-11-28T01:00:00Z'); assert.equal(f.calls.length, 1);
});
test('no returned UPDATE row is never reported as saved', async () => {
  const f = fixture(() => json(null)); await assert.rejects(f.repository.saveConfig(TEST_CONFIG, '1'), (e: unknown) => e instanceof ConfigError && e.code === 'not-updated'); assert.equal(f.calls.length, 1);
});
test('RLS/permission denial preserves failure and never falls back to browser saving', async () => {
  const f = fixture(() => json({ code: '42501', message: 'permission denied' }, 403)); await assert.rejects(f.repository.saveConfig(TEST_CONFIG, '1'), (e: unknown) => e instanceof ConfigError && e.code === 'write'); assert.equal(f.calls.length, 1);
});
test('ambiguous network write is not retried and requests explicit result checking', async () => {
  const f = fixture(() => { throw new TypeError('Failed to fetch'); }); await assert.rejects(f.repository.saveConfig(TEST_CONFIG, '1'), (e: unknown) => e instanceof ConfigError && e.code === 'uncertain'); assert.equal(f.calls.length, 1);
});
test('missing trigger increment or invalid returned config requires result checking', async () => {
  for (const returned of [{ config: TEST_CONFIG, revision: 1, updated_at: '2026-11-28T01:00:00Z' }, { config: {}, revision: 2, updated_at: '2026-11-28T01:00:00Z' }]) {
    const f = fixture(() => json(returned)); await assert.rejects(f.repository.saveConfig(TEST_CONFIG, '1'), (e: unknown) => e instanceof ConfigError && e.code === 'uncertain');
  }
});
test('invalid draft is rejected before any network write', async () => {
  const c = cloneConfig(TEST_CONFIG); c.theme.background = 'wrong'; const f = fixture(() => json({})); await assert.rejects(f.repository.saveConfig(c, '1'), ConfigError); assert.equal(f.calls.length, 0);
});
test('bigint revision precision is preserved or explicitly rejected', () => {
  assert.equal(parseRevision('9007199254740993'), '9007199254740993'); assert.equal(parseRevision(1), '1'); assert.throws(() => parseRevision(9007199254740992), ConfigError); assert.throws(() => parseRevision(-1), ConfigError);
});
test('JSON import/export keeps content only and does not perform writes', async () => {
  const c = cloneConfig(TEST_CONFIG); c.site.brand = 'Imported'; const raw = exportConfig(c); const incoming = await importConfig({ size: raw.length, text: async () => raw }); assert.equal(incoming.site.brand, 'Imported'); assert.deepEqual(incoming, c);
  assert.equal(Object.hasOwn(JSON.parse(raw), 'access_token'), false); await assert.rejects(importConfig({ size: 4, text: async () => 'bad!' }), ConfigError); await assert.rejects(importConfig({ size: 2000000, text: async () => raw }), /최대 1MB/);
});
test('shared usage references and draft cancellation remain independent', () => {
  const c = cloneConfig(TEST_CONFIG), draft = cloneConfig(c); draft.sections[0].videoIds.reverse(); draft.videos.nova.title = 'Draft'; assert.equal(c.videos.nova.title, 'NOVA'); assert.ok(videoUses(c, 'nova').includes('WORK 작은 영상 1'));
});
