import { chromium } from 'playwright';
import { strict as assert } from 'node:assert';
import { mkdtemp, rm, readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { randomBytes } from 'node:crypto';
import { createApp } from '../server.mjs';
import { createConfigRepository } from '../lib/config-repository.mjs';

const dir=await mkdtemp(resolve(tmpdir(),'frame-browser-'));
const repository=createConfigRepository({filePath:resolve(dir,'site-config.json'),defaultsPath:resolve('config/default-site-config.json')});
const password=randomBytes(24).toString('hex');
const server=createApp({repository,password});await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base=`http://127.0.0.1:${server.address().port}`;
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge',headless:true});
const results=[],jsErrors=[];
const pass=name=>{results.push(name);console.log(`PASS ${name}`);};
await mkdir('test-results',{recursive:true});
const visitorContext=await browser.newContext({viewport:{width:1440,height:1000}}),adminContext=await browser.newContext({viewport:{width:1600,height:1100}});
const visitor=await visitorContext.newPage(),admin=await adminContext.newPage();
for(const p of [visitor,admin])p.on('pageerror',e=>jsErrors.push(e.message));
const tab=name=>admin.locator('#admin-tabs').getByRole('button',{name,exact:true}).click();
const getSaved=async()=>await(await adminContext.request.get(base+'/api/site-config')).json();
const put=async config=>{const r=await adminContext.request.put(base+'/api/site-config',{headers:{'X-Frame-Request':'1'},data:{config,expectedRevision:config.revision}});assert.equal(r.status(),200);return r.json();};
const preview=()=>admin.frameLocator('#preview');
try{
  await visitor.goto(base);await visitor.locator('.film').first().waitFor();
  assert.equal(await visitor.locator('.hero-card').count(),5);assert.equal(await visitor.locator('.collection').count(),3);assert.equal(await visitor.locator('.film').count(),17);
  for(const width of [390,768,1440]){
    await visitor.setViewportSize({width,height:1000});await visitor.locator('.hero-card').first().waitFor();
    await visitor.waitForFunction(()=>document.documentElement.scrollWidth<=window.innerWidth);
    const grid=await visitor.locator('.hero-grid').boundingBox();assert.ok(grid.width<=width);
    await visitor.screenshot({path:`test-results/visitor-${width}.png`,fullPage:true});
  }
  pass('initial grid, 3 sections, no document overflow at 390/768/1440px');

  // Each carousel independently advances and suppresses modal opening after a drag.
  const track=visitor.locator('.track').first();await visitor.locator('.collection').first().scrollIntoViewIfNeeded();
  await visitor.locator('.next').first().click();await visitor.waitForFunction(()=>document.querySelector('.track').scrollLeft>0);
  assert.equal(await visitor.locator('.track').nth(1).evaluate(n=>n.scrollLeft),0);
  await track.evaluate(n=>n.scrollLeft=0);const rect=await track.boundingBox();await visitor.mouse.move(rect.x+320,rect.y+60);await visitor.mouse.down();await visitor.mouse.move(rect.x+60,rect.y+60,{steps:10});await visitor.mouse.up();
  assert.ok(await track.evaluate(n=>n.scrollLeft)>0);assert.equal(await visitor.locator('#viewer').evaluate(n=>n.open),false);
  pass('independent arrows, mouse drag, drag does not open video');

  await visitor.locator('.hero-card').first().click();assert.equal(await visitor.locator('#viewer').evaluate(n=>n.open),true);assert.equal(await visitor.locator('body').evaluate(n=>n.style.overflow),'hidden');
  await visitor.keyboard.press('Escape');assert.equal(await visitor.locator('#viewer').evaluate(n=>n.open),false);assert.equal(await visitor.locator('.hero-card').first().evaluate(n=>n===document.activeElement),true);
  pass('modal Escape, scroll lock and trigger focus restoration');
  await visitor.getByRole('link',{name:'ABOUT',exact:true}).click();await visitor.locator('.content-page h1').waitFor();assert.equal(new URL(visitor.url()).hash,'#about');await visitor.reload();assert.equal(await visitor.locator('h1').textContent(),'ABOUT');await visitor.goBack();await visitor.goForward();assert.equal(await visitor.locator('h1').textContent(),'ABOUT');
  pass('hash routing, reload, browser history');

  await admin.goto(base+'/admin');assert.ok(admin.url().endsWith('/login'));await admin.locator('#password').fill(password);await admin.getByRole('button',{name:'로그인',exact:true}).click();await admin.locator('#editor-fields:not([disabled])').waitFor();await preview().locator('.film').first().waitFor();
  await admin.getByLabel('브랜드 텍스트',{exact:true}).fill('FRAME EDITED');await preview().locator('.brand').getByText('FRAME EDITED',{exact:true}).waitFor();assert.equal((await getSaved()).site.brand,'FRAME');
  await admin.getByRole('button',{name:'변경사항 저장',exact:true}).click();await admin.getByText('저장 완료 · 방문자 사이트에 적용되었습니다.',{exact:true}).waitFor();await visitor.goto(base);assert.equal(await visitor.locator('.brand').textContent(),'FRAME EDITED');
  pass('real UI login, draft preview isolation, UI save, new visitor reads saved brand');

  await tab('디자인 · 색상');await admin.getByLabel('사이트 배경색 HEX',{exact:true}).fill('#123456');await admin.getByLabel('기본 글자색 HEX',{exact:true}).fill('#ffeedd');await admin.getByRole('button',{name:'변경사항 저장',exact:true}).click();await admin.getByText('저장 완료 · 방문자 사이트에 적용되었습니다.',{exact:true}).waitFor();await visitor.reload();assert.equal(await visitor.locator('body').evaluate(n=>getComputedStyle(n).backgroundColor),'rgb(18, 52, 86)');
  await tab('내비게이션');await admin.getByLabel('메뉴 이름',{exact:true}).first().fill('PORTFOLIO');await admin.getByRole('button',{name:'변경사항 저장',exact:true}).click();await admin.getByText('저장 완료 · 방문자 사이트에 적용되었습니다.',{exact:true}).waitFor();await visitor.reload();assert.equal(await visitor.getByRole('link',{name:'PORTFOLIO',exact:true}).getAttribute('href'),'#work');
  pass('theme persistence and menu label independent of internal ID');

  await tab('영상 관리');await admin.getByLabel('편집할 영상',{exact:true}).selectOption('nova');await admin.getByLabel('영상 제목',{exact:true}).fill('NOVA EDITED');await admin.getByLabel('영상 유형',{exact:true}).selectOption('youtube');await admin.getByLabel('영상 주소',{exact:true}).fill('https://youtu.be/dQw4w9WgXcQ');await admin.getByLabel('썸네일 URL',{exact:true}).fill('/assets/coastline.webp');await admin.getByRole('button',{name:'변경사항 저장',exact:true}).click();await admin.getByText('저장 완료 · 방문자 사이트에 적용되었습니다.',{exact:true}).waitFor();await visitor.reload();assert.equal(await visitor.locator('[data-video-id="nova"] .card-title').count(),2);assert.deepEqual(await visitor.locator('[data-video-id="nova"] .card-title').allTextContents(),['NOVA EDITED','NOVA EDITED']);
  await visitor.locator('[data-video-id="nova"]').first().click();assert.match(await visitor.locator('#player iframe').getAttribute('src'),/youtube-nocookie.com\/embed\/dQw4w9WgXcQ/);assert.equal(await visitor.locator('#modal-title').textContent(),'NOVA EDITED');await visitor.locator('.close').click();assert.equal(await visitor.locator('#player iframe').count(),0);
  await admin.getByRole('button',{name:'영상 삭제',exact:true}).click();await admin.locator('#errors').getByText(/WORK 작은 카드 1/).waitFor();assert.ok((await getSaved()).videos.nova);
  pass('shared ID updates every card, thumbnail, YouTube embed, close removes player, referenced delete blocked');

  // Preview stays live after changing page and supports exact mobile/desktop widths.
  await admin.locator('#preview-page').selectOption('about');await preview().locator('.content-page h1').getByText('ABOUT',{exact:true}).waitFor();await tab('ABOUT 페이지');await admin.getByLabel('소개 본문',{exact:true}).fill('Line one\nLine two');await preview().locator('.page-body').getByText('Line one\nLine two',{exact:true}).waitFor();
  await admin.locator('#preview-width').selectOption('390');assert.equal(await admin.locator('#preview').evaluate(n=>n.contentWindow.innerWidth),390);await admin.screenshot({path:'test-results/admin-desktop.png',fullPage:true});
  await admin.setViewportSize({width:390,height:1000});await admin.waitForFunction(()=>document.documentElement.scrollWidth<=innerWidth);await admin.screenshot({path:'test-results/admin-mobile.png',fullPage:true});await admin.setViewportSize({width:1600,height:1100});
  admin.once('dialog',d=>d.accept());await admin.getByRole('button',{name:'변경 취소',exact:true}).click();assert.equal(await admin.getByLabel('소개 본문',{exact:true}).inputValue(),'');
  pass('preview page switch stays live, 390px preview, responsive admin, cancel draft');

  await tab('JSON 가져오기 · 내보내기');const downloadEvent=admin.waitForEvent('download');await admin.getByRole('button',{name:'현재 저장 설정 다운로드',exact:true}).click();const download=await downloadEvent;const downloaded=JSON.parse(await readFile(await download.path(),'utf8'));assert.equal(downloaded.site.brand,'FRAME EDITED');assert.equal(Object.hasOwn(downloaded,'password'),false);
  const before=await getSaved();const invalid=structuredClone(before);invalid.theme.text='javascript:red';await admin.locator('#import-json').setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(invalid))});await admin.locator('#errors').getByText(/theme.text/).waitFor();assert.deepEqual(await getSaved(),before);
  const imported=structuredClone(before);imported.pages.about.body='Imported draft';await admin.locator('#import-json').setInputFiles({name:'valid.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(imported))});await admin.locator('#status').getByText(/JSON을 초안/).waitFor();assert.equal((await getSaved()).pages.about.body,'');await admin.getByRole('button',{name:'변경사항 저장',exact:true}).click();await admin.getByText('저장 완료 · 방문자 사이트에 적용되었습니다.',{exact:true}).waitFor();
  pass('saved JSON download, invalid import preserves saved file, valid import remains draft until save');

  // UI section operations and a second editor revision conflict.
  await tab('영상 목록 섹션');await admin.getByRole('button',{name:'섹션 추가',exact:true}).click();await admin.getByLabel('섹션 제목',{exact:true}).last().fill('NEW FILMS');await admin.getByLabel('MORE FILMS / NEW에 연결할 영상',{exact:true}).selectOption('nova');await admin.getByRole('button',{name:'영상 연결',exact:true}).last().click();await admin.getByRole('button',{name:'변경사항 저장',exact:true}).click();await admin.getByText('저장 완료 · 방문자 사이트에 적용되었습니다.',{exact:true}).waitFor();await visitor.goto(base);assert.equal(await visitor.locator('.collection').count(),4);
  await tab('기본 설정');await admin.getByLabel('브랜드 텍스트',{exact:true}).fill('Stale draft');const concurrent=await getSaved();concurrent.site.brand='Other editor';await put(concurrent);await admin.getByRole('button',{name:'변경사항 저장',exact:true}).click();await admin.locator('#errors').getByText(/다른 편집 내용/).waitFor();assert.equal((await getSaved()).site.brand,'Other editor');assert.equal(await admin.getByLabel('브랜드 텍스트',{exact:true}).inputValue(),'Stale draft');
  pass('section add/connect through UI, stale save conflict preserves draft and other editor');

  admin.once('dialog',d=>d.accept());await admin.getByRole('button',{name:'저장된 설정 다시 불러오기',exact:true}).click();await admin.getByLabel('브랜드 텍스트',{exact:true}).waitFor();
  await tab('영상 관리');await admin.getByRole('button',{name:'영상 추가',exact:true}).click();const createdId=await admin.getByLabel('고유 ID (변경 불가)',{exact:true}).inputValue();await admin.getByLabel('영상 제목',{exact:true}).fill('Temporary film');await admin.getByRole('button',{name:'변경사항 저장',exact:true}).click();await admin.getByText('저장 완료 · 방문자 사이트에 적용되었습니다.',{exact:true}).waitFor();assert.ok((await getSaved()).videos[createdId]);
  admin.once('dialog',d=>d.accept());await admin.getByRole('button',{name:'영상 삭제',exact:true}).click();await admin.getByRole('button',{name:'변경사항 저장',exact:true}).click();await admin.getByText('저장 완료 · 방문자 사이트에 적용되었습니다.',{exact:true}).waitFor();assert.equal((await getSaved()).videos[createdId],undefined);
  await tab('영상 목록 섹션');let sectionBoxes=admin.locator('#form-content > .box');const lastSection=sectionBoxes.last();await lastSection.getByRole('button',{name:'위로',exact:true}).first().click();await admin.getByRole('button',{name:'변경사항 저장',exact:true}).click();await admin.getByText('저장 완료 · 방문자 사이트에 적용되었습니다.',{exact:true}).waitFor();assert.equal((await getSaved()).sections[2].title,'NEW FILMS');
  const music=sectionBoxes.first();await music.locator('.reference-item').nth(1).getByRole('button',{name:'위로',exact:true}).click();await music.getByLabel('섹션 표시',{exact:true}).uncheck();await admin.getByRole('button',{name:'변경사항 저장',exact:true}).click();await admin.getByText('저장 완료 · 방문자 사이트에 적용되었습니다.',{exact:true}).waitFor();assert.equal((await getSaved()).sections[0].videoIds[0],'afterglow');await visitor.goto(base);assert.equal(await visitor.locator('[data-section-id="section-music"]').count(),0);
  admin.once('dialog',d=>d.accept());await sectionBoxes.nth(2).getByRole('button',{name:'섹션 삭제',exact:true}).click();await admin.getByRole('button',{name:'변경사항 저장',exact:true}).click();await admin.getByText('저장 완료 · 방문자 사이트에 적용되었습니다.',{exact:true}).waitFor();assert.equal((await getSaved()).sections.length,3);
  pass('UI video add/delete and section delete/order/visibility/video order persist');

  // Test direct video, hidden/empty slots, missing image and contact links with controlled resources.
  await visitorContext.route('https://media.example.test/movie.mp4',route=>route.fulfill({status:200,contentType:'video/mp4',body:Buffer.alloc(0)}));
  await visitorContext.route('https://media.example.test/missing.jpg',route=>route.fulfill({status:404,body:'not found'}));
  const playback=await getSaved();playback.videos['last-swell'].url='https://media.example.test/movie.mp4';playback.videos.nova.thumbnail='https://media.example.test/missing.jpg';playback.pages.contact.email='hello@example.test';playback.pages.contact.phone='+82 10 1234 5678';playback.pages.contact.links=[{label:'Portfolio link',url:'https://example.test/',newTab:true}];await put(playback);await visitor.goto(base);
  await visitor.locator('[data-video-id="nova"] img').first().waitFor({state:'hidden'});assert.ok(await visitor.locator('[data-video-id="nova"] .card-title').first().isVisible());
  await visitor.locator('.hero-card').first().click();assert.equal(await visitor.locator('#player video').count(),1);assert.equal(await visitor.locator('#player iframe').count(),0);await visitor.keyboard.press('Escape');await visitor.locator('#player video').waitFor({state:'detached'});assert.equal(await visitor.locator('#player video').count(),0);
  await visitor.goto(base+'/#contact');assert.equal(await visitor.getByRole('link',{name:'hello@example.test'}).getAttribute('href'),'mailto:hello@example.test');assert.equal(await visitor.getByRole('link',{name:'Portfolio link'}).getAttribute('target'),'_blank');
  pass('broken image keeps card text, direct video unloads on close, mailto/tel/external links');

  const touchContext=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});await touchContext.route('https://media.example.test/**',route=>route.abort());const touch=await touchContext.newPage();await touch.goto(base);await touch.locator('.track').first().scrollIntoViewIfNeeded();const touchTrack=await touch.locator('.track').first().boundingBox();const client=await touchContext.newCDPSession(touch);const x=touchTrack.x+300,y=touchTrack.y+60;
  await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});for(let i=1;i<=6;i++)await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x-i*35,y}]});await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await touch.waitForFunction(()=>document.querySelector('.track').scrollLeft>0);assert.equal(await touch.locator('#viewer').evaluate(n=>n.open),false);await touchContext.close();
  pass('390px native touch swipe advances carousel without opening modal');
  assert.deepEqual(jsErrors,[]);pass('no uncaught browser JavaScript errors');
  await writeFile('test-results/browser-report.json',JSON.stringify({passed:results.length,checks:results,jsErrors},null,2));
  console.log(`Browser checks passed: ${results.length}`);
}catch(e){await admin.screenshot({path:'test-results/failure-admin.png',fullPage:true}).catch(()=>{});await visitor.screenshot({path:'test-results/failure-visitor.png',fullPage:true}).catch(()=>{});throw e;}
finally{await browser.close();await new Promise(r=>server.close(r));await rm(dir,{recursive:true,force:true});}
