import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cardTitle, CARD_TITLE_SIZE } from '../src/lib/card-title.ts';
import { parseConfig, exportConfig } from '../src/lib/config-storage.ts';
import { typographyCss } from '../src/lib/typography.ts';
import sample from './fixtures/sample-site-config.json';

test('19/20/21 visible characters use the exact three-dot rule without changing spaces or punctuation', () => {
  for (const char of ['가', 'A']) {
    assert.equal(cardTitle(char.repeat(19)), char.repeat(19));
    assert.equal(cardTitle(char.repeat(20)), char.repeat(20));
    assert.equal(cardTitle(char.repeat(21)), char.repeat(20) + '...');
  }
  assert.equal(cardTitle('a '.repeat(10)), 'a '.repeat(10));
  assert.equal(cardTitle('a '.repeat(10) + '!'), 'a '.repeat(10) + '...');
  assert.equal(cardTitle(''), '');
});
test('grapheme truncation keeps emoji sequences, flags, skin tones and combining marks intact', () => {
  for (const char of ['👨‍👩‍👧‍👦', '👍🏽', '🇰🇷', 'e\u0301', '한']) {
    assert.equal(cardTitle(char.repeat(20)), char.repeat(20));
    assert.equal(cardTitle(char.repeat(21)), char.repeat(20) + '...');
  }
});
test('v1/v2 remove REEL navigation only and normalize old card sizes once while preserving fonts/content', () => {
  const old = { ...structuredClone(sample), schemaVersion: 2, typography: { defaultFont: 'sans', styles: {
    'videos.last-swell.title': { font: 'nanum-gothic', desktop: 39, mobile: 24 },
    'videos.last-swell.description': { desktop: 22 },
    'pages.work.title': { font: 'serif', desktop: 150 },
    'site.brand': { desktop: 30 },
  } } };
  const before = structuredClone(old), next = parseConfig(old);
  assert.deepEqual(old, before); assert.equal(next.schemaVersion, 4);
  assert.deepEqual(next.videos['last-swell'].title, old.videos['last-swell'].title);
  assert.deepEqual(next.sections, old.sections); assert.deepEqual(next.pages.reel, old.pages.reel);
  assert.deepEqual(next.navigation, old.navigation.filter(n => n.target !== 'reel'));
  assert.deepEqual(next.typography.styles['videos.last-swell.title'], { font: 'nanum-gothic', desktop: 15, mobile: 15 });
  for (const key of ['site.brand', 'pages.work.title', 'videos.last-swell.description']) assert.deepEqual(next.typography.styles[key], old.typography.styles[key as keyof typeof old.typography.styles]);
  next.typography.styles['videos.last-swell.title'].desktop = 28; next.typography.styles['videos.last-swell.title'].mobile = 18;
  const after = parseConfig(JSON.parse(exportConfig(next))); assert.equal(after.typography.styles['videos.last-swell.title'].desktop, 28); assert.equal(after.typography.styles['videos.last-swell.title'].mobile, 18);
  after.navigation.push(old.navigation.find(n => n.target === 'reel')! as typeof after.navigation[number]);
  assert.equal(parseConfig(after).navigation.some(n => n.type === 'internal' && n.target === 'reel'), false);
});
test('saved video sizes use normal cascade overrides; no !important title size lock', () => {
  const c = parseConfig(sample); c.typography.styles['videos.last-swell.title'] = { desktop: 29, mobile: 18 };
  const css = typographyCss(c); assert.equal(CARD_TITLE_SIZE, 15); assert.ok(css.includes('--card-title-default:15px')); assert.ok(css.includes('.film .card-title[data-text="videos.last-swell.title"]')); assert.ok(css.includes('font-size:29px}')); assert.ok(!css.includes('font-size:29px!important'));
});
