import { test } from 'node:test';
import assert from 'node:assert/strict';
import sample from './fixtures/sample-site-config.json';
import { parseConfig, exportConfig } from '../src/lib/config-storage.ts';
import { configSchema, thumbnailCandidates, youtubeId } from '../src/lib/config-schema.ts';
import { textKey } from '../src/lib/typography.ts';
import { validateImage } from '../src/lib/asset-storage.ts';

test('v1 migration preserves content, hidden/null/empty values, unused films and legacy image', () => {
  const base = structuredClone(sample); const old = { ...base, pages: { ...base.pages, work: { ...base.pages.work, grid: { ...base.pages.work.grid, featured: null as string | null } } } }; old.pages.about.image = 'https://example.com/photo.png'; old.pages.about.imageAlt = '기존 사진'; old.sections[0].visible = false; old.pages.work.introRight = ''; old.videos['last-swell'].type = 'youtube'; old.videos['last-swell'].url = 'https://youtu.be/dQw4w9WgXcQ';
  const before = structuredClone(old), c = parseConfig(old);
  assert.deepEqual(old, before); assert.equal(c.schemaVersion, 5); assert.equal(c.sections[0].visible, false); assert.equal(c.pages.work.grid.featured, null); assert.equal(c.pages.work.introRight, '');
  assert.deepEqual(c.sections, old.sections); assert.deepEqual(Object.keys(c.videos), Object.keys(old.videos));
  assert.deepEqual(c.pages.about.images, [{ id: 'legacy-about-image', url: old.pages.about.image, alt: old.pages.about.imageAlt, caption: '',original:null,display:null,crop:{x:0.5,y:0.5,zoom:1} }]);
  assert.equal(c.videos['last-swell'].thumbnailMode, 'auto'); assert.equal(c.videos['last-swell'].thumbnail, old.videos['last-swell'].thumbnail);
  assert.deepEqual(parseConfig(JSON.parse(exportConfig(c))), c);
});
test('missing fields are supplemented; explicit empty/false settings remain; malformed nested input reports validation', () => {
  const c = parseConfig(sample); c.logo.url = ''; c.logo.visible = false; c.pages.about.images = []; c.pages.about.featuredImageId = null;
  assert.deepEqual(parseConfig(c), c);
  for (const malformed of [{ ...sample, pages: false }, { ...sample, pages: { ...sample.pages, about: true } }, { ...sample, typography: null }, { ...sample, videos: { invalid: null } }]) assert.equal(configSchema.safeParse(malformed).success, false);
});
test('stable style IDs survive navigation/section/video/image reorder and arbitrary values are rejected', () => {
  const c = parseConfig(sample), key = textKey(c, ['sections', 0, 'title']); c.typography.styles[key] = { font: 'pretendard', desktop: 31, mobile: 21 };
  c.sections.reverse(); assert.equal(textKey(c, ['sections', c.sections.length - 1, 'title']), key); assert.equal(c.typography.styles[key].desktop, 31);
  for (const size of [-1, NaN, Infinity, 301]) { c.typography.styles[key].desktop = size; assert.equal(configSchema.safeParse(c).success, false); }
});
test('YouTube watch/share/shorts/embed/live normalize params and never use stored sample thumbnail in auto mode', () => {
  const c = parseConfig(sample), v = c.videos['last-swell'], id = 'dQw4w9WgXcQ'; v.type = 'youtube'; v.thumbnailMode = 'auto';
  for (const url of [`https://youtube.com/watch?v=${id}&t=99&list=abc`, `https://youtu.be/${id}?si=x&t=20`, `https://m.youtube.com/shorts/${id}?feature=share`, `https://www.youtube.com/embed/${id}?start=4`, `https://youtube.com/live/${id}?si=y`]) { assert.equal(youtubeId(url), id); v.url = url; assert.equal(thumbnailCandidates(v)[0], `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`); assert.equal(thumbnailCandidates(v).length, 4); }
  for (const url of [`https://youtube.com.evil.test/watch?v=${id}`, `https://youtube.com@evil.test/watch?v=${id}`, `https://youtube.com:9000/watch?v=${id}`, `https://youtu.be/${id}/x`]) assert.equal(youtubeId(url), null);
  v.url = 'https://youtube.com/watch?v=invalid'; assert.deepEqual(thumbnailCandidates(v), []); v.type = 'direct'; v.thumbnail = ''; assert.deepEqual(thumbnailCandidates(v), []);
});
test('image uploads validate MIME, file signature and 5MB limit before network requests', async () => {
  const png = new File([new Uint8Array([137,80,78,71,13,10,26,10])], 'logo.png', { type: 'image/png' }); assert.equal(await validateImage(png), 'png');
  await assert.rejects(validateImage(new File(['not png'], 'fake.png', { type: 'image/png' })));
  await assert.rejects(validateImage(new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'big.png', { type: 'image/png' })));
  await assert.rejects(validateImage(new File(['<svg/>'], 'a.svg', { type: 'image/svg+xml' })));
});
