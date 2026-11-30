import { chromium, expect } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { spawn } from 'node:child_process';

if (existsSync('.env.local')) process.loadEnvFile('.env.local');
const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3104';
const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL;
if (!supabase) throw new Error('Supabase public environment and a production build are required.');
const config = JSON.parse(await readFile('src/data/site-config.json', 'utf8'));
const out = 'test-results/initial-loading';
await mkdir(out, { recursive: true });
let server, browser;
const results = [], errors = [], consoleErrors = [];
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const expectedIds = c => [c.pages.work.grid.featured, ...c.pages.work.grid.small].filter(id => id !== null && c.videos[id]?.visible);
const headers = { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'GET,OPTIONS' };
const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><rect width="640" height="360" fill="#40536a"/></svg>';
try {
  if (!process.env.TEST_BASE_URL) {
    server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '--hostname', '127.0.0.1', '--port', '3104'], { stdio: 'ignore', windowsHide: true });
    let ready = false;
    for (let i = 0; i < 100; i++) { try { if ((await fetch(base)).ok) { ready = true; break; } } catch {} await pause(200); }
    if (!ready) throw new Error('Production server did not start.');
  }
  browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge', headless: true });
  async function setup({ width = 1440, legacy = false, authSlow = false, delay = 2000, failFirst = false, override = null, imagesSlow = false } = {}) {
    const context = await browser.newContext({ viewport: { width, height: 1000 } });
    const state = { requests: 0, writes: 0, imageRequests: [], releaseImages: null, releaseAuth: null };
    let imageReady, authReady;
    const imageWait = new Promise(resolve => { imageReady = resolve; }); state.releaseImages = imageReady;
    const authWait = new Promise(resolve => { authReady = resolve; }); state.releaseAuth = authReady;
    const chosen = override || config;
    const adminId = '11111111-1111-4111-8111-111111111111';
    const fakeUser = { id: adminId, aud: 'authenticated', role: 'authenticated', email: 'mock@example.test', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' };
    await context.route(`${supabase}/**`, async route => {
      const request = route.request(), url = new URL(request.url());
      if (!['GET', 'OPTIONS'].includes(request.method())) { state.writes++; return route.abort(); }
      if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers, body: '' });
      if (url.pathname === '/auth/v1/user') { if (authSlow) await authWait; return route.fulfill({ headers, body: JSON.stringify(fakeUser) }); }
      if (url.pathname === '/rest/v1/jdfilm_site_settings') {
        const index = ++state.requests; await pause(delay);
        return route.fulfill(failFirst && index === 1 ? { status: 503, headers, body: JSON.stringify({ code: 'UNAVAILABLE', message: 'Simulated failure' }) } : { headers, body: JSON.stringify([{ id: 'main', config: chosen, revision: 67, updated_at: '2026-11-30T00:00:00Z', admin_user_id: adminId }]) });
      }
      return route.fulfill({ status: 404, headers, body: '{}' });
    });
    await context.route('https://i.ytimg.com/**', async route => { state.imageRequests.push(route.request().url()); if (imagesSlow) await imageWait; return route.fulfill({ status: route.request().url().includes('/2nP5PNX8Adg/') ? 404 : 200, contentType: 'image/svg+xml', body: svg }); });
    await context.addInitScript(({ legacy, authSlow, projectHost, fakeUser }) => {
      if (legacy) { localStorage.setItem('jdfilm.site-config.v1', JSON.stringify({ site: { brand: 'FRAME' }, pages: { work: { title: 'FRAME BY FRAME' } } })); sessionStorage.setItem('jdfilm.admin-session', 'active'); }
      if (authSlow) {
        const enc = v => btoa(JSON.stringify(v)).replaceAll('=', '').replaceAll('+', '-').replaceAll('/', '_');
        const access = `${enc({ alg: 'HS256' })}.${enc({ sub: fakeUser.id, exp: Math.floor(Date.now() / 1000) + 3600, aud: 'authenticated' })}.mock-signature`;
        localStorage.setItem(`sb-${projectHost.split('.')[0]}-auth-token`, JSON.stringify({ access_token: access, refresh_token: 'mock-only', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: fakeUser }));
      }
      window.__frameLog = []; window.__shellMounts = 0; window.__stopTrace = false; let last = '', hadShell = false;
      const sample = () => {
        const shell = document.querySelector('.site-shell'), boot = document.querySelector('.config-boot');
        if (shell && !hadShell) window.__shellMounts++; hadShell = !!shell;
        if (shell || boot) {
          const row = { phase: shell ? 'portfolio' : document.querySelector('[data-testid="config-error"]') ? 'error' : 'loading', brand: document.querySelector('.brand')?.textContent ?? null, title: document.querySelector('#intro-title')?.textContent ?? null, films: document.querySelectorAll('.film').length, htmlBackground: getComputedStyle(document.documentElement).backgroundColor, bodyBackground: getComputedStyle(document.body).backgroundColor, background: getComputedStyle(shell || boot).backgroundColor };
          const signature = JSON.stringify(row); if (signature !== last) { window.__frameLog.push({ time: performance.now(), ...row }); last = signature; }
        }
        if (!window.__stopTrace) requestAnimationFrame(sample);
      }; requestAnimationFrame(sample);
    }, { legacy, authSlow, projectHost: new URL(supabase).hostname, fakeUser });
    const page = await context.newPage(); page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error' && /hydration|Minified React error|did not match/.test(m.text())) consoleErrors.push(m.text()); });
    return { context, page, state, chosen };
  }
  async function assertResolved(page, chosen = config) {
    await expect(page.locator('.site-shell')).toBeVisible({ timeout: 10000 }); await expect(page.locator('.brand')).toHaveText(chosen.site.brand); await expect(page.locator('#intro-title')).toHaveText(chosen.pages.work.title);
    assert.deepEqual(await page.locator('.hero-card').evaluateAll(nodes => nodes.map(n => n.dataset.videoId)), expectedIds(chosen));
    for (const s of chosen.sections.filter(s => s.visible)) assert.deepEqual(await page.locator(`[data-section-id="${s.id}"] .film`).evaluateAll(nodes => nodes.map(n => n.dataset.videoId)), s.videoIds.filter(id => chosen.videos[id]?.visible));
  }
  async function saveTrace(page, name, chosen = config) {
    await page.evaluate(() => { window.__stopTrace = true; }); const frames = await page.evaluate(() => window.__frameLog);
    assert.ok(frames.some(f => f.phase === 'loading'), 'Loading phase must be observed, not inferred from a final screenshot.');
    const readyFrames = frames.filter(f => f.phase === 'portfolio'); assert.ok(readyFrames.length); assert.equal(readyFrames[0].brand, chosen.site.brand); assert.equal(readyFrames[0].title, chosen.pages.work.title);
    assert.equal(frames.some(f => f.brand === 'FRAME' || f.title === 'FRAME BY FRAME'), false);
    for (const f of frames.filter(f => f.phase !== 'portfolio')) { assert.equal(f.brand, null); assert.equal(f.title, null); assert.equal(f.films, 0); assert.equal(f.background, 'rgb(3, 18, 48)'); }
    assert.equal(frames.some(f => f.background === 'rgb(8, 4, 201)' || f.bodyBackground === 'rgb(8, 4, 201)' || f.htmlBackground === 'rgb(8, 4, 201)'), false);
    await writeFile(`${out}/${name}-frames.json`, JSON.stringify(frames, null, 2));
    results.push(name); console.log('PASS ' + name);
  }
  // SSR really contains a neutral loading shell. No portfolio DOM is concealed behind an overlay.
  const noJSContext = await browser.newContext({ javaScriptEnabled: false }); const noJS = await noJSContext.newPage(); await noJS.goto(base);
  await expect(noJS.getByTestId('config-loading')).toBeVisible(); await expect(noJS.locator('.brand,.film,#intro-title')).toHaveCount(0); await expect(noJS.locator('body')).toHaveCSS('background-color', 'rgb(3, 18, 48)'); await noJS.screenshot({ path: `${out}/00-server-render.png` }); await noJSContext.close(); results.push('SSR-loading-only');

  const first = await setup({ imagesSlow: true }); await first.page.goto(base, { waitUntil: 'domcontentloaded' }); await expect(first.page.getByTestId('config-loading')).toBeVisible(); await expect(first.page.locator('.brand,.film,#intro-title')).toHaveCount(0); await first.page.screenshot({ path: `${out}/01-loading.png` }); await pause(600); await first.page.screenshot({ path: `${out}/02-delayed-query.png` }); await assertResolved(first.page); await expect(first.page.locator('.image-loading').first()).toBeHidden(); assert.equal(await first.page.locator('iframe,video').count(), 0); const sizeBefore = await first.page.locator('.hero-grid').boundingBox(); await first.page.screenshot({ path: `${out}/03-content-before-thumbnails.png` }); first.state.releaseImages(); await expect(first.page.locator('.featured img')).toHaveClass(/image-ready/); const sizeAfter = await first.page.locator('.hero-grid').boundingBox(); assert.equal(sizeBefore.height, sizeAfter.height); await first.page.screenshot({ path: `${out}/04-content-with-thumbnails.png` }); await saveTrace(first.page, 'first-visit-slow-query-and-images'); assert.equal(first.state.writes, 0); await first.context.close();

  const reload = await setup(); await reload.page.goto(base, { waitUntil: 'domcontentloaded' }); await assertResolved(reload.page); await reload.page.reload({ waitUntil: 'domcontentloaded' }); await expect(reload.page.getByTestId('config-loading')).toBeVisible(); await assertResolved(reload.page); await saveTrace(reload.page, 'normal-reload'); const cdp = await reload.context.newCDPSession(reload.page); await cdp.send('Network.setCacheDisabled', { cacheDisabled: true }); await Promise.all([reload.page.waitForEvent('domcontentloaded'), cdp.send('Page.reload', { ignoreCache: true })]); await expect(reload.page.getByTestId('config-loading')).toBeVisible(); await assertResolved(reload.page); await saveTrace(reload.page, 'hard-reload-cache-disabled'); await reload.context.close();

  const old = await setup({ legacy: true }); await old.page.goto(base, { waitUntil: 'domcontentloaded' }); await assertResolved(old.page); await expect(old.page.locator('.admin-toolbar')).toHaveCount(0); await saveTrace(old.page, 'old-local-storage-ignored'); await old.context.close();

  const retry = await setup({ failFirst: true, delay: 1100 }); await retry.page.goto(base, { waitUntil: 'domcontentloaded' }); await expect(retry.page.getByTestId('config-error')).toBeVisible(); await expect(retry.page.locator('.brand,.film,#intro-title')).toHaveCount(0); await retry.page.screenshot({ path: `${out}/05-query-error.png` }); await retry.page.getByRole('button', { name: 'DB 설정 다시 조회', exact: true }).click(); await assertResolved(retry.page); await saveTrace(retry.page, 'query-failure-and-retry'); assert.equal(retry.state.requests, 2); assert.equal(retry.state.writes, 0); await retry.context.close();

  const mobile = await setup({ width: 390 }); await mobile.page.goto(base, { waitUntil: 'domcontentloaded' }); await mobile.page.screenshot({ path: `${out}/06-mobile-loading.png` }); await assertResolved(mobile.page); await mobile.page.waitForFunction(() => document.documentElement.scrollWidth <= innerWidth); await mobile.page.screenshot({ path: `${out}/07-mobile-resolved.png`, fullPage: true }); await saveTrace(mobile.page, 'mobile-first-visit'); await mobile.context.close();

  const slowAuth = await setup({ authSlow: true, delay: 1000 }); await slowAuth.page.goto(base, { waitUntil: 'domcontentloaded' }); await assertResolved(slowAuth.page); await expect(slowAuth.page.locator('.admin-toolbar')).toHaveCount(0); await slowAuth.page.getByRole('link', { name: 'ABOUT', exact: true }).click(); await expect(slowAuth.page.locator('.about-intro-body')).toHaveText(config.pages.about.body); await expect(slowAuth.page.getByTestId('config-loading')).toHaveCount(0); slowAuth.state.releaseAuth(); await expect(slowAuth.page.locator('.admin-toolbar')).toBeVisible(); await slowAuth.page.getByRole('link', { name: 'WORK', exact: true }).click(); await slowAuth.page.getByRole('button', { name: '메인 제목 편집', exact: true }).click(); await slowAuth.page.getByRole('dialog').getByRole('button', { name: '취소', exact: true }).click(); assert.equal(slowAuth.state.requests, 1); assert.equal(await slowAuth.page.evaluate(() => window.__shellMounts), 1); await saveTrace(slowAuth.page, 'auth-delay-does-not-block-public-content-or-remount-tabs'); await slowAuth.context.close();

  const latest = structuredClone(config); latest.site.brand = '최신 DB 브랜드'; latest.pages.work.title = '최신 DB 제목'; latest.theme.background = '#193754'; latest.theme.navigation = '#193754'; latest.pages.work.introLeft = ''; latest.pages.work.grid.featured = null; latest.pages.work.grid.small[0] = null; latest.sections[1].visible = false;
  const fresh = await setup({ override: latest }); await fresh.page.goto(base, { waitUntil: 'domcontentloaded' }); await assertResolved(fresh.page, latest); await expect(fresh.page.locator('.site-shell')).toHaveCSS('background-color', 'rgb(25, 55, 84)'); await expect(fresh.page.locator('body')).toHaveCSS('background-color', 'rgb(25, 55, 84)'); await expect(fresh.page.locator('[data-section-id="section-commercial"]')).toHaveCount(0); await expect(fresh.page.locator('.intro-sub p').first()).toHaveText(''); await saveTrace(fresh.page, 'later-db-edits-still-win-including-empty-null-false', latest); await fresh.context.close();
  assert.deepEqual(errors, []); assert.deepEqual(consoleErrors, []);
  await writeFile(`${out}/report.json`, JSON.stringify({ passed: results.length, checks: results, frameSampling: 'requestAnimationFrame from document init, logged on each visible-state change', realDatabaseWrites: false, errors, hydrationErrors: consoleErrors }, null, 2)); console.log(`Loading checks passed: ${results.length}`);
} finally { if (browser) await browser.close(); if (server) server.kill(); }
