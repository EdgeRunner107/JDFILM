import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { createConfigRepository } from '../lib/config-repository.mjs';
import { createApp } from '../server.mjs';
import { youtubeId, validateConfig } from '../public/config-schema.js';

const defaultsPath = resolve('config/default-site-config.json');
const initial = JSON.parse(await readFile(defaultsPath, 'utf8'));
const copy = () => structuredClone(initial);
const testPassword = 'test-only-password-for-isolated-tests';
const headers = { 'Content-Type': 'application/json', 'X-Frame-Request': '1' };

async function fixture(t) {
  const dir = await mkdtemp(resolve(tmpdir(), 'frame-config-'));
  const filePath = resolve(dir, 'persistent/site-config.json');
  const repository = createConfigRepository({ filePath, defaultsPath });
  const app = createApp({ repository, password: testPassword });
  await new Promise(r => app.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${app.address().port}`;
  t.after(async () => { await new Promise(r => app.close(r)); await rm(dir, { recursive: true, force: true }); });
  const req = (path, options) => fetch(base + path, options);
  const login = async () => { const r = await req('/api/login', { method: 'POST', headers, body: JSON.stringify({ password: testPassword }) }); assert.equal(r.status, 200); return r.headers.get('set-cookie').split(';')[0]; };
  return { dir, filePath, repository, app, base, req, login };
}

test('default config and shared video references are valid', () => {
  assert.deepEqual(validateConfig(initial), []);
  assert.equal(initial.sections.length, 3);
  assert.equal(initial.pages.work.grid.small.length, 4);
  assert.equal(initial.sections[1].videoIds[1], initial.pages.work.grid.small[0]);
});

test('YouTube formats extract the same ID, impostors are rejected', () => {
  const id = 'dQw4w9WgXcQ';
  for (const url of [`https://www.youtube.com/watch?v=${id}&t=2`, `https://youtu.be/${id}?si=share`, `https://youtube.com/shorts/${id}`, `https://www.youtube.com/embed/${id}`]) assert.equal(youtubeId(url), id);
  for (const url of [`https://youtube.com.evil.test/watch?v=${id}`, `https://evil.test/${id}`, `https://youtube.com@evil.test/watch?v=${id}`, `javascript:alert(1)`, `https://youtube.com/watch?v=bad`, `https://youtu.be/${id}/bad`]) assert.equal(youtubeId(url), null);
});

test('validation rejects invalid colors, protocols, metadata, hidden dangling references and secrets', () => {
  const changes = [c => { c.theme.text = 'red'; }, c => { c.videos.nova.thumbnail = 'javascript:alert(1)'; }, c => { c.videos.nova.url = 'blob:temp'; }, c => { c.videos.nova.type = 'youtube'; c.videos.nova.url = 'https://fake-youtube.com/watch?v=dQw4w9WgXcQ'; }, c => { delete c.videos.nova; }, c => { c.pages.reel.videoId = 'missing'; }, c => { c.adminPassword = 'secret'; }, c => { c.sections = null; }, c => { c.pages = []; }, c => { c.navigation[0].order = -1; }, c => { c.pages.contact.links = [{label:'x',url:'data:text/html,hi',newTab:false}]; }];
  for (const change of changes) { const c = copy(); change(c); assert.ok(validateConfig(c).length); }
  for (const v of [null, [], 'text', 2]) assert.ok(validateConfig(v).length);
});

test('protected admin, public config, unauthenticated writes and sensitive files', async t => {
  const f = await fixture(t);
  const config = await f.req('/api/site-config'); assert.equal(config.status, 200); assert.equal(config.headers.get('cache-control'), 'no-store');
  assert.equal((await f.req('/api/site-config', { method:'PUT',headers,body:JSON.stringify({ config: initial, expectedRevision:0 }) })).status, 401);
  const admin = await f.req('/admin', { redirect:'manual' }); assert.equal(admin.status, 302); assert.equal(admin.headers.get('location'), '/login');
  for (const path of ['/.env','/site-config.json','/config/default-site-config.json','/server.mjs','/source-assets/image-0.webp']) assert.equal((await f.req(path)).status, 404);
  const cookie = await f.login(); assert.equal((await f.req('/admin', {headers:{cookie}})).status,200);
  assert.equal((await f.req('/api/site-config', {method:'PUT',headers:{...headers,cookie,Origin:'https://evil.test'},body:JSON.stringify({config:initial,expectedRevision:0})})).status,403);
});

test('real API save persists all editable content across new repository and server', async t => {
  const f=await fixture(t),cookie=await f.login(),c=await(await f.req('/api/site-config')).json();
  c.site.brand='UPDATED FRAME';c.navigation[0].label='PORTFOLIO';c.theme.background='#123456';c.theme.text='#ffeedd';c.pages.about.body='First line\nSecond line';
  c.videos.nova.title='UPDATED NOVA';c.videos.nova.type='youtube';c.videos.nova.url='https://youtu.be/dQw4w9WgXcQ';c.videos.nova.thumbnail='';
  c.videos.added={...c.videos.nova,id:'added',title:'Added film'};c.sections.push({id:'new-section',title:'New films',visible:true,order:0,videoIds:['added','nova']});
  c.sections[0].videoIds.reverse();c.sections[1].visible=false;
  const r=await f.req('/api/site-config',{method:'PUT',headers:{...headers,cookie},body:JSON.stringify({config:c,expectedRevision:0})});assert.equal(r.status,200);const saved=await r.json();assert.equal(saved.revision,1);
  assert.deepEqual(JSON.parse(await readFile(f.filePath,'utf8')),saved);
  assert.deepEqual(await createConfigRepository({filePath:f.filePath,defaultsPath}).loadConfig(),saved);
  const second=createApp({repository:createConfigRepository({filePath:f.filePath,defaultsPath}),password:testPassword});await new Promise(r=>second.listen(0,'127.0.0.1',r));
  try{const fresh=await(await fetch(`http://127.0.0.1:${second.address().port}/api/site-config`)).json();assert.deepEqual(fresh,saved);}finally{await new Promise(r=>second.close(r));}
  assert.equal(JSON.parse(await readFile(`${f.filePath}.bak`,'utf8')).revision,0);
});

test('invalid import/save and concurrent revision conflict never overwrite saved file', async t => {
  const f=await fixture(t),cookie=await f.login(),c=await f.repository.loadConfig();const put=config=>f.req('/api/site-config',{method:'PUT',headers:{...headers,cookie},body:JSON.stringify({config,expectedRevision:0})});
  const bad=structuredClone(c);bad.theme.background='not-a-color';assert.equal((await put(bad)).status,422);assert.deepEqual(await f.repository.loadConfig(),c);
  const a=structuredClone(c),b=structuredClone(c);a.site.brand='First';b.site.brand='Second';
  const responses=await Promise.all([put(a),put(b)]);assert.deepEqual(responses.map(r=>r.status).sort(),[200,409]);assert.equal((await f.repository.loadConfig()).revision,1);
  const disk=await readFile(f.filePath,'utf8');assert.equal((await put(c)).status,409);assert.equal(await readFile(f.filePath,'utf8'),disk);
});

test('corrupt existing JSON is preserved and produces a recoverable error', async t => {
  const f=await fixture(t);await mkdir(resolve(f.dir,'persistent'),{recursive:true});await writeFile(f.filePath,'{broken-json');
  const r=await f.req('/api/site-config');assert.equal(r.status,500);assert.match((await r.json()).message,/복구/);assert.equal(await readFile(f.filePath,'utf8'),'{broken-json');
});

test('failed replacement reports failure and leaves the original config intact', async t => {
  const f=await fixture(t),before=await f.repository.loadConfig();
  // A directory at the backup destination deterministically simulates a write failure on Windows and POSIX.
  await mkdir(`${f.filePath}.bak`);const edited=structuredClone(before);edited.site.brand='Must not persist';
  await assert.rejects(f.repository.saveConfig(edited,0),/저장에 실패/);assert.deepEqual(await f.repository.loadConfig(),before);
});

test('login rate limit, logout revocation and missing password behavior', async t => {
  const f=await fixture(t),cookie=await f.login();
  await f.req('/api/logout',{method:'POST',headers:{...headers,cookie},body:'{}'});assert.equal((await f.req('/api/auth',{headers:{cookie}})).status,200);assert.equal((await(await f.req('/api/auth',{headers:{cookie}})).json()).authenticated,false);
  for(let i=0;i<10;i++)assert.equal((await f.req('/api/login',{method:'POST',headers,body:'{"password":"wrong"}'})).status,401);
  assert.equal((await f.req('/api/login',{method:'POST',headers,body:JSON.stringify({password:testPassword})})).status,429);
  const unconfigured=createApp({password:''});await new Promise(r=>unconfigured.listen(0,'127.0.0.1',r));try{assert.equal((await fetch(`http://127.0.0.1:${unconfigured.address().port}/api/login`,{method:'POST',headers,body:'{}'})).status,503);}finally{await new Promise(r=>unconfigured.close(r));}
});
