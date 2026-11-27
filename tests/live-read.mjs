// Public read-only verification. No administrator credentials and no real DB writes.
import { createClient } from '@supabase/supabase-js';
import { chromium, expect } from '@playwright/test';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { createSettingsRepository } from '../src/lib/config-storage.ts';

if (existsSync('.env.local')) process.loadEnvFile('.env.local');
const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (!url || !key) throw new Error('Supabase public environment variables are required.');
const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: (input, init) => {
  if ((init?.method || 'GET') !== 'GET') throw new Error('Live verification allows only GET.');
  return fetch(input, { ...init, signal: AbortSignal.timeout(15000) });
} } });
const snapshot = await createSettingsRepository(client).loadConfig();
if (!snapshot.config) throw new Error(`Live config is not ready: ${snapshot.kind}`);
const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3102';
let server, browser;
try {
  if (!process.env.TEST_BASE_URL) {
    server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '--hostname', '127.0.0.1', '--port', '3102'], { stdio: 'ignore', windowsHide: true });
    let ready = false;
    for (let i = 0; i < 100; i++) { try { if ((await fetch(base)).ok) { ready = true; break; } } catch {} await new Promise(r => setTimeout(r, 200)); }
    if (!ready) throw new Error('Production server did not start. Run npm run build first.');
  }
  browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge', headless: true });
  const errors = [], requests = [];
  for (let i = 0; i < 2; i++) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    await context.route(`${url}/**`, route => { const method = route.request().method(); requests.push(method); return ['GET', 'HEAD', 'OPTIONS'].includes(method) ? route.continue() : route.abort(); });
    if (i === 0) await context.addInitScript(() => { sessionStorage.setItem('jdfilm.admin-session', 'active'); localStorage.setItem('jdfilm.site-config.v1', '{stale-and-broken'); });
    const page = await context.newPage(); page.on('pageerror', e => errors.push(e.message)); await page.goto(base);
    await expect(page.locator('.db-loading')).toHaveCount(0, { timeout: 20000 }); await expect(page.locator('.recovery-banner')).toHaveCount(0); await expect(page.locator('.brand')).toHaveText(snapshot.config.site.brand); await expect(page.locator('.admin-toolbar')).toHaveCount(0); await expect(page.locator('.edit-button')).toHaveCount(0);
    if (i === 0) { await mkdir('test-results/supabase', { recursive: true }); await page.screenshot({ path: 'test-results/supabase/live-public.png', fullPage: true }); }
    await context.close();
  }
  if (errors.length) throw new Error(errors.join('\n'));
  const result = { livePublicRead: true, schemaValid: true, revision: snapshot.revision, updatedAt: snapshot.updatedAt, independentBrowserContexts: 2, legacyStorageIgnored: true, authenticatedLoginTested: false, realWritesPerformed: false, requests, errors };
  await writeFile('test-results/supabase/live-read-report.json', JSON.stringify(result, null, 2)); console.log(JSON.stringify(result));
} finally { if (browser) await browser.close(); if (server) server.kill(); }
