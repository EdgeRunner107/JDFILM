import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_CONFIG, cloneConfig } from '../src/lib/default-config.ts';
import { youtubeId, validateConfig, videoUses, videoSchema } from '../src/lib/config-schema.ts';
import { CONFIG_STORAGE_KEY, ConfigError, loadConfig, saveConfig, exportConfig, importConfig, resetConfig, type StorageAdapter } from '../src/lib/config-storage.ts';

function memory(initial?: string): StorageAdapter & { data: Map<string, string> } {
  const data = new Map<string, string>(); if (initial !== undefined) data.set(CONFIG_STORAGE_KEY, initial);
  return { data, getItem: key => data.get(key) ?? null, setItem: (key, value) => { data.set(key, value); }, removeItem: key => { data.delete(key); } };
}
test('default schema, original grid and three sections', () => {
  assert.deepEqual(validateConfig(DEFAULT_CONFIG), []); assert.equal(DEFAULT_CONFIG.sections.length, 3); assert.equal(DEFAULT_CONFIG.pages.work.grid.small.length, 4);
  assert.equal(DEFAULT_CONFIG.videos.nova.id, DEFAULT_CONFIG.sections[1].videoIds[1]);
});
test('YouTube supports four formats and refuses spoofed domains, malformed IDs and unsafe protocols', () => {
  const id = 'dQw4w9WgXcQ';
  for (const url of [`https://www.youtube.com/watch?v=${id}`, `https://youtu.be/${id}?si=xyz`, `https://youtube.com/shorts/${id}`, `https://youtube.com/embed/${id}`]) assert.equal(youtubeId(url), id);
  for (const url of [`https://youtube.com.evil.test/watch?v=${id}`, `https://youtube.com@evil.test/watch?v=${id}`, `https://evil.test/${id}`, 'javascript:alert(1)', 'https://youtu.be/bad', `https://youtu.be/${id}/other`, `https://youtube.com:999/watch?v=${id}`]) assert.equal(youtubeId(url), null);
});
test('malformed settings produce field errors without throwing native exceptions', () => {
  for (const value of [null, [], {}, 42, 'json']) assert.ok(validateConfig(value).length);
  const c = cloneConfig(DEFAULT_CONFIG); c.videos.nova.url = 'bad'; assert.ok(validateConfig(c).some(i => i.path === 'videos.nova.url'));
  c.videos.nova.url = 'javascript:alert(1)'; assert.ok(validateConfig(c).length);
  c.videos.nova.url = ''; c.theme.background = 'red'; assert.ok(validateConfig(c).some(i => i.path === 'theme.background'));
});
test('dangling references, duplicate IDs and credentials in content JSON are rejected', () => {
  const c = cloneConfig(DEFAULT_CONFIG); delete c.videos.nova; assert.ok(validateConfig(c).some(i => i.path.includes('small')));
  assert.ok(validateConfig({ ...DEFAULT_CONFIG, password: '1234' }).length);
  const d = cloneConfig(DEFAULT_CONFIG); d.navigation[1].id = d.navigation[0].id; assert.ok(validateConfig(d).length);
  const e = cloneConfig(DEFAULT_CONFIG); e.sections[0].videoIds.push(e.sections[0].videoIds[0]); assert.ok(validateConfig(e).length);
});
test('video direct and YouTube types, image paths and script URLs are validated', () => {
  const v = { ...DEFAULT_CONFIG.videos.nova, url: 'https://youtu.be/dQw4w9WgXcQ' }; assert.equal(videoSchema.safeParse(v).success, false);
  assert.equal(videoSchema.safeParse({ ...v, type: 'youtube' }).success, true);
  assert.equal(videoSchema.safeParse({ ...v, type: 'youtube', thumbnail: 'javascript:alert(1)' }).success, false);
  assert.equal(videoSchema.safeParse({ ...v, type: 'youtube', thumbnail: '/assets/../secret' }).success, false);
});
test('initial load never writes defaults over browser storage', () => {
  const empty = memory(); assert.equal(loadConfig(empty).source, 'default'); assert.equal(empty.data.size, 0);
  const c = cloneConfig(DEFAULT_CONFIG); c.site.brand = 'Existing edit'; const store = memory(JSON.stringify(c));
  assert.equal(loadConfig(store).config.site.brand, 'Existing edit'); assert.equal(store.data.size, 1);
});
test('all edits serialize into exactly one content key and survive fresh storage reads', () => {
  const store = memory(), c = cloneConfig(DEFAULT_CONFIG); c.site.brand = 'EDITED'; c.pages.work.introLeft = 'Line one\nLine two'; c.theme.background = '#123456';
  const next = saveConfig(c, store); assert.equal(next.revision, 1); assert.equal(loadConfig(store).config.site.brand, 'EDITED'); assert.equal(loadConfig(store).config.pages.work.introLeft, c.pages.work.introLeft); assert.deepEqual([...store.data.keys()], [CONFIG_STORAGE_KEY]);
});
test('failed quota write preserves previous stored config and throws clear error', () => {
  const store = memory(exportConfig(DEFAULT_CONFIG)), before = store.getItem(CONFIG_STORAGE_KEY);
  const blocked = { ...store, setItem() { throw new Error('QuotaExceededError'); } };
  const changed = cloneConfig(DEFAULT_CONFIG); changed.site.brand = 'Must not save';
  assert.throws(() => saveConfig(changed, blocked), /기존 설정은 유지/); assert.equal(store.getItem(CONFIG_STORAGE_KEY), before); assert.equal(DEFAULT_CONFIG.site.brand, 'FRAME');
});
test('corrupt and unsupported-version data is preserved until an explicit recovery action', () => {
  for (const raw of ['{broken', JSON.stringify({ ...DEFAULT_CONFIG, schemaVersion: 99 })]) { const store = memory(raw); const loaded = loadConfig(store); assert.equal(loaded.source, 'corrupt'); assert.equal(loaded.raw, raw); assert.equal(store.getItem(CONFIG_STORAGE_KEY), raw); }
});
test('blocked storage read shows unavailable state and does not attempt to overwrite', () => {
  const store = { getItem() { throw new Error('SecurityError'); }, setItem() { throw new Error('must not write'); }, removeItem() {} };
  assert.equal(loadConfig(store).source, 'unavailable');
});
test('JSON import is validated and does not save by itself; export excludes session state', async () => {
  const c = cloneConfig(DEFAULT_CONFIG); c.site.brand = 'Imported'; const serialized = exportConfig(c); const store = memory();
  const incoming = await importConfig({ size: serialized.length, text: async () => serialized }); assert.equal(incoming.site.brand, 'Imported'); assert.equal(store.data.size, 0);
  saveConfig(incoming, store); assert.equal(loadConfig(store).config.site.brand, 'Imported'); assert.equal(Object.hasOwn(JSON.parse(serialized), 'password'), false); assert.equal(Object.hasOwn(JSON.parse(serialized), 'admin'), false);
  await assert.rejects(importConfig({ size: 4, text: async () => 'bad!' }), ConfigError);
  await assert.rejects(importConfig({ size: 2000000, text: async () => serialized }), /최대 1MB/);
});
test('reset is explicit, source reference tracking and independent draft cancellation', () => {
  const store = memory(); const c = cloneConfig(DEFAULT_CONFIG); c.site.brand = 'Changed'; saveConfig(c, store); assert.equal(resetConfig(store).site.brand, 'FRAME');
  assert.ok(videoUses(c, 'nova').includes('WORK 작은 영상 1')); assert.ok(videoUses(c, 'nova').some(x => x.includes('COMMERCIAL')));
  const draft = cloneConfig(c); draft.sections[0].videoIds.reverse(); draft.sections[0].videoIds.pop(); draft.videos.nova.title = 'Draft only'; assert.equal(c.videos.nova.title, 'NOVA'); assert.equal(c.sections[0].videoIds.length, 4);
});
