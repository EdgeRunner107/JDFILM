import { chromium, expect } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { runExtensions } from './extension-scenarios.mjs';
import { runCardUpdates } from './card-update-scenarios.mjs';
import { runAbout } from './about-scenarios.mjs';
import { runAboutHints } from './about-hints-scenarios.mjs';

if (existsSync('.env.local')) process.loadEnvFile('.env.local');
const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3100';
const origin = process.env.NEXT_PUBLIC_SUPABASE_URL;
if (!origin) throw new Error('Set Supabase public environment variables and build the project first.');
let ownedServer;
if (!process.env.TEST_BASE_URL) {
  ownedServer = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '--hostname', '127.0.0.1', '--port', '3100'], { stdio: 'pipe', windowsHide: true });
  let log = ''; ownedServer.stdout.on('data', c => { log += c; }); ownedServer.stderr.on('data', c => { log += c; });
  let ready = false;
  for (let i = 0; i < 100; i++) { try { if ((await fetch(base)).ok) { ready = true; break; } } catch {} await new Promise(r => setTimeout(r, 200)); }
  if (!ready) { ownedServer.kill(); throw new Error('Build and start failed:\n' + log); }
}
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge', headless: true, ...(process.env.BROWSER_SUITE === 'about' ? {ignoreDefaultArgs:['--hide-scrollbars']} : {}) });
const initial = JSON.parse(await readFile('tests/fixtures/sample-site-config.json', 'utf8'));
const projectDefault = JSON.parse(await readFile('src/data/site-config.json', 'utf8'));
const adminId = '11111111-1111-4111-8111-111111111111', viewerId = '22222222-2222-4222-8222-222222222222';
const legacyKey = 'jdfilm.site-config.v1';
const state = { config: structuredClone(initial), revision: 4, updated_at: '2026-11-28T01:00:00Z', missing: false, readError: false, writeMode: 'ok', delay: 0, reads: 0, writes: [], denied: 0 };
state.config.site.brand = 'DB FRAME';
const checks = [], errors = [], hydration = [];
const headers = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'GET,POST,PATCH,OPTIONS', 'Content-Type': 'application/json' };
function user(id) { return { id, aud: 'authenticated', role: 'authenticated', email: id === adminId ? 'admin@example.test' : 'viewer@example.test', app_metadata: { provider: 'email', providers: ['email'] }, user_metadata: {}, identities: [], created_at: '2026-01-01T00:00:00Z' }; }
function token(id) { const encode = v => Buffer.from(JSON.stringify(v)).toString('base64url'); return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: id, aud: 'authenticated', role: 'authenticated', exp: Math.floor(Date.now() / 1000) + 3600 })}.mock-signature-only`; }
// Tokens are fixed per run to avoid second-boundary variation in mock identity checks.
const adminToken = token(adminId), viewerToken = token(viewerId);
const identity = request => request.headers().authorization === `Bearer ${adminToken}` ? adminId : request.headers().authorization === `Bearer ${viewerToken}` ? viewerId : null;
async function mock(context) {
  await context.route(`${origin}/**`, async route => {
    const request = route.request(), url = new URL(request.url()), method = request.method();
    const respond = (body, status = 200) => route.fulfill({ status, headers, body: status === 204 ? '' : JSON.stringify(body) });
    if (method === 'OPTIONS') return respond(null, 204);
    if (url.pathname === '/auth/v1/token') {
      const body = request.postDataJSON();
      if (!['admin@example.test', 'viewer@example.test'].includes(body.email) || body.password !== 'mock-password') return respond({ code: 'invalid_credentials', msg: 'Invalid login credentials', error: 'invalid_grant', error_description: 'Invalid login credentials' }, 400);
      const id = body.email === 'admin@example.test' ? adminId : viewerId;
      return respond({ access_token: id === adminId ? adminToken : viewerToken, token_type: 'bearer', expires_in: 3600, refresh_token: 'mock-refresh-token-only', user: user(id) });
    }
    if (url.pathname === '/auth/v1/user') { const id = identity(request); return id ? respond(user(id)) : respond({ code: 'bad_jwt', message: 'JWT invalid' }, 401); }
    if (url.pathname === '/auth/v1/logout') return respond(null, 204);
    if (url.pathname === '/rest/v1/jdfilm_site_settings') {
      if (method === 'GET') { state.reads++; if (state.readError) return respond({ code: '42501', message: 'Read denied' }, 403); return respond(state.missing ? [] : [{ id: 'main', config: state.config, admin_user_id: adminId, revision: state.revision, updated_at: state.updated_at }]); }
      if (method === 'PATCH') {
        const payload = request.postDataJSON(); state.writes.push({ payload, revision: url.searchParams.get('revision'), id: url.searchParams.get('id'), user: identity(request) });
        assert.deepEqual(Object.keys(payload), ['config']); assert.equal(typeof payload.config, 'object'); assert.equal(url.searchParams.get('id'), 'eq.main');
        if (identity(request) !== adminId || state.writeMode === 'deny') { state.denied++; return respond({ code: '42501', message: 'Permission denied' }, 403); }
        if (state.delay) await new Promise(r => setTimeout(r, state.delay));
        if (state.writeMode === 'conflict') { state.config.site.brand = 'OTHER EDITOR'; state.revision++; state.writeMode = 'ok'; }
        if (url.searchParams.get('revision') !== `eq.${state.revision}`) return respond(null);
        state.config = structuredClone(payload.config); state.revision++; state.updated_at = new Date().toISOString();
        if (state.writeMode === 'ambiguous') { state.writeMode = 'ok'; return route.abort('failed'); }
        return respond({ config: state.config, revision: state.revision, updated_at: state.updated_at });
      }
      throw new Error(`Unexpected DB mutation: ${method}`);
    }
    return respond({ message: 'Unexpected mock endpoint' }, 404);
  });
}
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
await mock(context);
await context.addInitScript(({ key, config }) => { localStorage.setItem(key, JSON.stringify(config)); sessionStorage.setItem('jdfilm.admin-session', 'active'); }, { key: legacyKey, config: { ...initial, site: { ...initial.site, brand: 'OLD LOCAL FRAME' } } });
const page = await context.newPage(); page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error' && /hydration|Minified React error|did not match/.test(m.text())) hydration.push(m.text()); });
const dialog = () => page.getByRole('dialog');
const pass = message => { checks.push(message); console.log('PASS ' + message); };
async function close() { await dialog().getByRole('button', { name: '취소', exact: true }).click(); await expect(dialog()).toHaveCount(0); }
async function login(email = 'admin@example.test') { await page.getByRole('button', { name: '관리자 로그인', exact: true }).click(); await dialog().getByLabel('관리자 이메일', { exact: true }).fill(email); await dialog().getByLabel('관리자 비밀번호', { exact: true }).fill('mock-password'); await dialog().getByRole('button', { name: '로그인', exact: true }).click(); }
async function edit(button, label, value) { await page.getByRole('button', { name: button, exact: true }).click(); await dialog().getByLabel(label, { exact: true }).fill(value); await dialog().getByRole('button', { name: '저장', exact: true }).click(); await expect(dialog()).toHaveCount(0); }
async function importPreview(config) { await page.getByRole('button', { name: 'JSON 불러오기', exact: true }).click(); await dialog().getByLabel('설정 JSON 파일', { exact: true }).setInputFiles({ name: 'site-config.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(config)) }); await dialog().getByRole('button', { name: '페이지에서 미리보기', exact: true }).click(); }
await mkdir('test-results/supabase', { recursive: true });
try {
  if (process.env.BROWSER_SUITE === 'about-hints') {
    await mkdir('test-results/about-schema',{recursive:true});
    await runAboutHints({page,browser,context,mock,state,initial,origin,adminId,assert,expect,readFile,writeFile,pass,dialog,close,login,base,importPreview});
    assert.deepEqual(errors,[]);assert.deepEqual(hydration,[]);
    await writeFile('test-results/about-schema/browser-report.json',JSON.stringify({mode:'mock Auth/Data API only; no live writes',passed:checks.length,checks,errors,hydration},null,2));
  } else if (process.env.BROWSER_SUITE === 'about') {
    await mkdir('test-results/about', {recursive:true});
    await runAbout({page,browser,context,mock,state,initial,origin,adminId,assert,expect,readFile,writeFile,pass,dialog,close,login,base,importPreview});
    assert.deepEqual(errors,[]);assert.deepEqual(hydration,[]);
    await writeFile('test-results/about/browser-report.json',JSON.stringify({mode:'mock Auth/Data API/Storage; no live writes',passed:checks.length,checks,errors,hydration},null,2));
  } else if (process.env.BROWSER_SUITE === 'card-update') {
    await mkdir('test-results/card-update', { recursive: true });
    await runCardUpdates({ page, browser, context, mock, state, initial, origin, adminId, assert, expect, readFile, writeFile, pass, dialog, close, login, base, importPreview });
    assert.deepEqual(errors, []); assert.deepEqual(hydration, []);
    await writeFile('test-results/card-update/browser-report.json', JSON.stringify({ mode:'mock Auth/Data API/Storage; no actual writes',passed:checks.length,checks,errors,hydration },null,2));
  } else if (process.env.BROWSER_SUITE === 'extensions') {
    await mkdir('test-results/extension', { recursive: true });
    await runExtensions({ page, browser, context, mock, state, initial, origin, adminId, assert, expect, readFile, writeFile, pass, dialog, close, login, base });
    assert.deepEqual(errors, []); assert.deepEqual(hydration, []);
    await writeFile('test-results/extension/browser-report.json', JSON.stringify({ mode: 'mock Auth/Data API/Storage; no live writes', passed: checks.length, checks, errors, hydration }, null, 2));
  } else {
  await page.goto(base); await expect(page.locator('.db-loading')).toHaveCount(0); await expect(page.locator('.brand')).toHaveText('DB FRAME'); await expect(page.locator('.film')).toHaveCount(17); await expect(page.locator('.hero-card')).toHaveCount(5); await expect(page.locator('.collection')).toHaveCount(3); await expect(page.locator('.edit-button')).toHaveCount(0); assert.equal(state.writes.length, 0);
  for (const width of [390, 768, 1440]) { await page.setViewportSize({ width, height: 1000 }); await page.waitForFunction(() => document.documentElement.scrollWidth <= innerWidth); await page.screenshot({ path: `test-results/supabase/visitor-${width}.png`, fullPage: true }); }
  pass('DB startup wins over old localStorage and forged demo flag; original design at 390/768/1440');

  await login('viewer@example.test'); await expect(dialog().getByRole('alert')).toContainText('지정된 관리자'); await expect(page.locator('.edit-button')).toHaveCount(0); await close(); await page.locator('.site-footer').getByRole('button', { name: '로그아웃', exact: true }).click();
  await page.getByRole('button', { name: '관리자 로그인', exact: true }).click(); await dialog().getByLabel('관리자 이메일', { exact: true }).fill('admin@example.test'); await dialog().getByLabel('관리자 비밀번호', { exact: true }).fill('wrong'); await dialog().getByRole('button', { name: '로그인', exact: true }).click(); await expect(dialog().getByRole('alert')).toContainText('로그인하지 못했습니다'); await dialog().getByLabel('관리자 비밀번호', { exact: true }).fill('mock-password'); await dialog().getByRole('button', { name: '로그인', exact: true }).click(); await expect(dialog()).toHaveCount(0); await expect(page.getByRole('region', { name: '관리자 도구', exact: true })).toBeVisible(); await page.reload(); await expect(page.getByRole('region', { name: '관리자 도구', exact: true })).toBeVisible();
  pass('mock Auth: invalid password, non-admin disabled, assigned admin enabled and session restored');

  const originalInternalRevision = state.config.revision, priorVersion = state.revision, priorDate = state.updated_at;
  await edit('브랜드 편집', '브랜드', 'DB EDITED'); assert.equal(state.config.site.brand, 'DB EDITED'); assert.equal(state.config.revision, originalInternalRevision); assert.equal(state.revision, priorVersion + 1); assert.notEqual(state.updated_at, priorDate); await expect(page.locator('.toolbar-status')).toContainText('DB에 저장됨');
  await page.getByRole('button', { name: '브랜드 편집', exact: true }).click(); await dialog().getByLabel('브랜드', { exact: true }).fill('CANCEL'); await close(); assert.equal(state.config.site.brand, 'DB EDITED');
  await edit('work 메뉴 이름 편집', 'work 메뉴 이름', 'PORTFOLIO'); await expect(page.getByRole('link', { name: 'PORTFOLIO', exact: true })).toHaveAttribute('href', '#work'); await edit('왼쪽 소개 문구 편집', '왼쪽 소개 문구', '한글 소개\n두 번째 줄');
  pass('async config-only save, trigger metadata separate from JSON, text/menu/multiline and cancel');

  await page.getByRole('button', { name: '배경색', exact: true }).click(); await dialog().getByLabel('HEX 색상', { exact: true }).fill('#123456'); await expect(page.locator('.site-shell')).toHaveCSS('background-color', 'rgb(18, 52, 86)'); await close(); assert.equal(state.config.theme.background, '#0804c9'); await page.getByRole('button', { name: '배경색', exact: true }).click(); await dialog().getByLabel('HEX 색상', { exact: true }).fill('wrong'); await dialog().getByRole('button', { name: '저장', exact: true }).click(); await expect(dialog().getByRole('alert')).toContainText('HEX'); await dialog().getByLabel('HEX 색상', { exact: true }).fill('#123456'); await dialog().getByRole('button', { name: '저장', exact: true }).click(); await expect(dialog()).toHaveCount(0); await page.reload(); await expect(page.locator('.site-shell')).toHaveCSS('background-color', 'rgb(18, 52, 86)');
  pass('color preview/cancel/validation and committed DB color after refresh');

  const before = structuredClone(state.config); await page.locator('.collection').first().getByRole('button', { name: '목록 편집', exact: true }).click(); await dialog().getByLabel('영상 제목', { exact: true }).fill('DRAFT FILM'); await dialog().getByRole('button', { name: '목록에 추가', exact: true }).click(); await dialog().getByRole('button', { name: 'DRAFT FILM 위로', exact: true }).click(); await dialog().getByRole('button', { name: 'BURNING SKY 목록에서 삭제', exact: true }).click(); assert.deepEqual(state.config, before); await close(); assert.deepEqual(state.config, before);
  await page.locator('.collection').first().getByRole('button', { name: '목록 편집', exact: true }).click(); await dialog().getByLabel('영상 제목', { exact: true }).fill('NEW DB FILM'); await dialog().getByLabel('영상 종류', { exact: true }).selectOption('youtube'); await dialog().getByLabel('영상 주소', { exact: true }).fill('https://youtu.be/dQw4w9WgXcQ'); await expect(dialog().getByLabel('썸네일 URL', { exact: true })).toHaveCount(0); await dialog().getByRole('button', { name: '목록에 추가', exact: true }).click(); await dialog().getByRole('button', { name: 'NEW DB FILM 위로', exact: true }).click(); await dialog().getByRole('button', { name: '목록 저장', exact: true }).click(); await expect(dialog()).toHaveCount(0); const newId = Object.values(state.config.videos).find(v => v.title === 'NEW DB FILM').id; assert.equal(state.config.sections[0].videoIds[3], newId);
  await page.getByRole('button', { name: '대표 영상 편집', exact: true }).click(); await dialog().getByLabel('왼쪽 큰 대표 영상', { exact: true }).selectOption(newId); await dialog().getByRole('button', { name: '대표 영상 저장', exact: true }).click(); await expect(dialog()).toHaveCount(0);
  await page.locator('.hero-card[data-video-id="nova"]').getByRole('button', { name: 'NOVA 영상 편집', exact: true }).click(); await expect(page.getByTestId('player')).toHaveCount(0); await dialog().getByLabel('영상 제목', { exact: true }).fill('NOVA DB'); await dialog().getByRole('button', { name: '저장', exact: true }).click(); await expect(page.locator('[data-video-id="nova"] .card-title')).toHaveText(['NOVA DB', 'NOVA DB']);
  pass('whole-list draft cancel, add/reorder DB commit, hero placement and shared video metadata');

  state.delay = 700; const writesBefore = state.writes.length; await page.getByRole('button', { name: '브랜드 편집', exact: true }).click(); await dialog().getByLabel('브랜드', { exact: true }).fill('ONE REQUEST'); await dialog().getByRole('button', { name: '저장', exact: true }).click(); await expect(dialog().getByRole('button', { name: 'DB에 저장 중…', exact: true })).toBeDisabled(); await expect(dialog().getByLabel('브랜드', { exact: true })).toBeDisabled(); await expect(dialog()).toHaveCount(0); assert.equal(state.writes.length, writesBefore + 1); state.delay = 0;
  pass('pending save freezes editor and prevents duplicate UPDATE');

  const event = page.waitForEvent('download'); await page.getByRole('button', { name: 'JSON 내보내기', exact: true }).click(); const download = await event; const exported = JSON.parse(await readFile(await download.path(), 'utf8')); assert.equal(exported.site.brand, 'ONE REQUEST'); assert.equal(Object.hasOwn(exported, 'access_token'), false);
  const imported = structuredClone(state.config); imported.site.brand = 'JSON DB'; await importPreview(imported); await expect(page.locator('.brand')).toHaveText('JSON DB'); assert.equal(state.config.site.brand, 'ONE REQUEST'); await page.getByRole('button', { name: '미리보기 취소', exact: true }).click(); await expect(page.locator('.brand')).toHaveText('ONE REQUEST'); await importPreview(imported); await page.getByRole('button', { name: 'DB에 적용', exact: true }).click(); await expect(page.getByRole('region', { name: '불러온 JSON 적용' })).toHaveCount(0); assert.equal(state.config.site.brand, 'JSON DB');
  await page.getByRole('button', { name: 'JSON 불러오기', exact: true }).click(); await dialog().getByLabel('설정 JSON 파일', { exact: true }).setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{bad') }); await expect(dialog().getByRole('alert')).toContainText('올바른 JSON'); await close();
  await page.getByRole('button', { name: '기존 브라우저 설정 가져오기', exact: true }).click(); await expect(page.locator('.brand')).toHaveText('OLD LOCAL FRAME'); assert.equal(state.config.site.brand, 'JSON DB'); await page.getByRole('button', { name: '미리보기 취소', exact: true }).click();
  pass('safe JSON export/import preview and explicit old-browser migration without automatic writes');

  state.writeMode = 'conflict'; const conflictWrites = state.writes.length; await page.getByRole('button', { name: '브랜드 편집', exact: true }).click(); await dialog().getByLabel('브랜드', { exact: true }).fill('MY CONFLICTING DRAFT'); await dialog().getByRole('button', { name: '저장', exact: true }).click(); await expect(dialog().getByRole('alert')).toContainText('DB 버전이 변경'); await expect(dialog().getByLabel('브랜드', { exact: true })).toHaveValue('MY CONFLICTING DRAFT'); assert.equal(state.writes.length, conflictWrites + 1); assert.equal(state.config.site.brand, 'OTHER EDITOR'); await expect(page.locator('.brand')).toHaveText('JSON DB');
  const backupEvent = page.waitForEvent('download'); await dialog().getByRole('button', { name: '초안 다운로드', exact: true }).click(); const backup = await backupEvent; assert.equal(JSON.parse(await readFile(await backup.path(), 'utf8')).site.brand, 'MY CONFLICTING DRAFT'); await dialog().getByRole('button', { name: 'DB 상태 다시 확인', exact: true }).click(); await expect(dialog().getByRole('button', { name: '최신 DB 설정 불러오기', exact: true })).toBeEnabled(); page.once('dialog', d => d.accept()); await dialog().getByRole('button', { name: '최신 DB 설정 불러오기', exact: true }).click(); await expect(dialog()).toHaveCount(0); await expect(page.locator('.brand')).toHaveText('OTHER EDITOR'); await expect(page.getByRole('button', { name: '보관한 초안 다운로드', exact: true })).toBeVisible();
  pass('revision conflict reads latest without overwrite/retry, preserves editor and downloadable draft');

  state.writeMode = 'ambiguous'; const uncertainWrites = state.writes.length; await page.getByRole('button', { name: '브랜드 편집', exact: true }).click(); await dialog().getByLabel('브랜드', { exact: true }).fill('UNCERTAIN RESULT'); await dialog().getByRole('button', { name: '저장', exact: true }).click(); await expect(dialog().getByRole('alert')).toContainText('불확실'); assert.equal(state.config.site.brand, 'UNCERTAIN RESULT'); assert.equal(state.writes.length, uncertainWrites + 1); await expect(page.locator('.brand')).toHaveText('OTHER EDITOR'); await expect(dialog().getByRole('button', { name: '최신 DB 설정 불러오기', exact: true })).toBeEnabled(); page.once('dialog', d => d.accept()); await dialog().getByRole('button', { name: '최신 DB 설정 불러오기', exact: true }).click(); await expect(dialog()).toHaveCount(0); await expect(page.locator('.brand')).toHaveText('UNCERTAIN RESULT');
  pass('ambiguous write checked by GET, no false saved status or automatic retry');

  state.writeMode = 'deny'; const deniedBefore = structuredClone(state.config); await page.getByRole('button', { name: '브랜드 편집', exact: true }).click(); await dialog().getByLabel('브랜드', { exact: true }).fill('DENIED'); await dialog().getByRole('button', { name: '저장', exact: true }).click(); await expect(dialog().getByRole('alert')).toContainText('RLS'); assert.deepEqual(state.config, deniedBefore); state.writeMode = 'ok'; await expect(dialog().getByRole('button', { name: '최신 DB 설정 불러오기', exact: true })).toBeEnabled(); page.once('dialog', d => d.accept()); await dialog().getByRole('button', { name: '최신 DB 설정 불러오기', exact: true }).click(); await expect(dialog()).toHaveCount(0);
  pass('RLS-style UPDATE denial preserves config and keeps recovery controls');

  await page.getByRole('button', { name: '브랜드 편집', exact: true }).click(); await dialog().getByLabel('브랜드', { exact: true }).fill('DRAFT BEFORE SESSION LOSS');
  const secondTab = await context.newPage(); await secondTab.goto(base); await expect(secondTab.locator('.admin-toolbar')).toBeVisible(); await secondTab.getByRole('button', { name: '로그아웃', exact: true }).click(); await expect(page.locator('.admin-toolbar')).toHaveCount(0); await expect(dialog()).toHaveCount(0); assert.notEqual(state.config.site.brand, 'DRAFT BEFORE SESSION LOSS'); await secondTab.close();
  await login(); await expect(dialog()).toHaveCount(0); await expect(page.getByRole('button', { name: '보관한 초안 다운로드', exact: true })).toBeVisible(); const recoveredEvent = page.waitForEvent('download'); await page.getByRole('button', { name: '보관한 초안 다운로드', exact: true }).click(); const recovered = await recoveredEvent; assert.equal(JSON.parse(await readFile(await recovered.path(), 'utf8')).site.brand, 'DRAFT BEFORE SESSION LOSS');
  pass('SDK sign-out event closes editor in another tab and preserves unsaved draft for next login');

  await page.locator('.collection').first().getByRole('button', { name: '목록 편집', exact: true }).click(); await page.screenshot({ path: 'test-results/supabase/list-desktop.png', fullPage: true }); await page.setViewportSize({ width: 390, height: 844 }); await page.waitForFunction(() => { const d = document.querySelector('dialog'); return d.scrollWidth <= d.clientWidth; }); await page.screenshot({ path: 'test-results/supabase/list-mobile.png', fullPage: true }); await close(); await page.setViewportSize({ width: 1440, height: 1000 });
  if (await page.getByRole('button', { name: '보관한 초안 다운로드', exact: true }).count()) page.once('dialog', d => d.accept()); await page.getByRole('button', { name: '로그아웃', exact: true }).first().click(); await expect(page.locator('.admin-toolbar')).toHaveCount(0); await expect(page.locator('.edit-button')).toHaveCount(0); await expect(page.locator('.brand')).toHaveText('UNCERTAIN RESULT');
  const freshContext = await browser.newContext(); await mock(freshContext); const fresh = await freshContext.newPage(); await fresh.goto(base); await expect(fresh.locator('.brand')).toHaveText('UNCERTAIN RESULT'); await freshContext.close();
  pass('responsive editors, logout cleans tools and a fresh browser reads the same DB setting');

  const track = page.locator('.track').first(); await page.locator('.next').first().click(); await expect.poll(() => track.evaluate(n => n.scrollLeft)).toBeGreaterThan(0); assert.equal(await page.locator('.track').nth(1).evaluate(n => n.scrollLeft), 0); await track.evaluate(n => n.scrollLeft = 0); const r = await track.boundingBox(); await page.mouse.move(r.x + 300, r.y + 60); await page.mouse.down(); await page.mouse.move(r.x + 60, r.y + 60, { steps: 8 }); await page.mouse.up(); await expect(dialog()).toHaveCount(0); await page.locator('.featured .film-open').click(); await expect(page.getByTestId('player').locator('iframe')).toHaveAttribute('src', /youtube-nocookie.com\/embed\/dQw4w9WgXcQ/); await page.keyboard.press('Escape'); await expect(dialog()).toHaveCount(0); assert.equal(await page.locator('.featured .film-open').evaluate(n => n === document.activeElement), true);
  state.config.videos[newId].type = 'direct'; state.config.videos[newId].url = 'https://media.example.test/movie.mp4'; await page.route('https://media.example.test/**', route => route.fulfill({ status: 404, body: '' })); await page.reload(); await expect(page.locator('.db-loading')).toHaveCount(0); await page.locator('.featured .film-open').click(); const video = await page.getByTestId('player').locator('video').elementHandle(); await expect(page.getByTestId('player').locator('video')).toBeVisible(); await page.getByRole('button', { name: '닫기', exact: true }).click(); await expect(dialog()).toHaveCount(0); assert.equal(await video.evaluate(v => v.paused && !v.hasAttribute('src')), true);
  pass('independent arrows/drag, YouTube/video separation, close stops media and restores focus');

  const touchContext = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); await mock(touchContext); const touch = await touchContext.newPage(); await touch.goto(base); await expect(touch.locator('.db-loading')).toHaveCount(0); await touch.locator('.track').first().scrollIntoViewIfNeeded(); const rect = await touch.locator('.track').first().boundingBox(), cdp = await touchContext.newCDPSession(touch), x = rect.x + 300, y = rect.y + 60; await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); for (let i = 1; i <= 6; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x - i * 35, y }] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await expect.poll(() => touch.locator('.track').first().evaluate(n => n.scrollLeft)).toBeGreaterThan(0); await expect(touch.getByRole('dialog')).toHaveCount(0); await touchContext.close();
  pass('mobile native touch swipe does not trigger playback');

  const writesAtFallback = state.writes.length; const savedConfig = state.config; state.config = null; await page.reload(); await expect(page.locator('.recovery-banner')).toContainText('NULL'); await expect(page.locator('.brand')).toHaveCount(0); state.missing = true; await page.reload(); await expect(page.locator('.recovery-banner')).toContainText('main 행이 없습니다'); state.missing = false; state.readError = true; await page.reload(); await expect(page.locator('.recovery-banner')).toContainText('조회에 실패'); state.readError = false; state.config = { ...initial, schemaVersion: 99 }; await page.reload(); await expect(page.locator('.recovery-banner')).toContainText('스키마'); state.config = savedConfig; assert.equal(state.writes.length, writesAtFallback);
  pass('NULL config, missing row, network/permission read error and invalid JSON are distinct; no seeding');

  state.config = null; await page.reload(); await expect(page.locator('.recovery-banner')).toContainText('NULL'); await login(); await expect(dialog()).toHaveCount(0); await expect(page.getByRole('button', { name: '기본 설정 DB 등록', exact: true })).toBeVisible(); const beforeInit = state.writes.length; page.once('dialog', d => d.dismiss()); await page.getByRole('button', { name: '기본 설정 DB 등록', exact: true }).click(); assert.equal(state.writes.length, beforeInit); assert.equal(state.config, null); page.once('dialog', d => d.accept()); await page.getByRole('button', { name: '기본 설정 DB 등록', exact: true }).click(); await expect(page.locator('.recovery-banner')).toHaveCount(0); assert.equal(state.writes.length, beforeInit + 1); assert.equal(state.config.site.brand, projectDefault.site.brand); assert.equal(state.writes.at(-1).id, 'eq.main');
  pass('NULL config initialization requires assigned admin and explicit confirmation; UPDATE only');

  assert.deepEqual(errors, []); assert.deepEqual(hydration, []); pass('no uncaught browser or hydration errors');
  await writeFile('test-results/supabase/browser-report.json', JSON.stringify({ mode: 'mock Auth/Data API; no real credentials or database writes', passed: checks.length, checks, updateRequests: state.writes.length, errors, hydration }, null, 2)); console.log(`Browser scenarios passed: ${checks.length}`);
  }
} catch (e) { await page.screenshot({ path: 'test-results/supabase/failure.png', fullPage: true }).catch(() => {}); throw e; }
finally { await browser.close(); if (ownedServer) ownedServer.kill(); }
