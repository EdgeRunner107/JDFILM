export async function runCardUpdates(h) {
  const { page, browser, context, mock, state, initial, origin, assert, expect, readFile, writeFile, pass, dialog, close, login, base, importPreview } = h;
  const family = '👨‍👩‍👧‍👦', fullTitle = family.repeat(21);
  const original = structuredClone(initial); original.schemaVersion = 2;
  original.typography = { defaultFont:'sans',styles:{ 'videos.last-swell.title':{font:'serif',desktop:45,mobile:32}, 'site.brand':{desktop:27,mobile:23} } };
  original.videos['last-swell'].title = fullTitle;
  original.sections[0].videoIds.push('last-swell');
  const ids = ['nova','echo-live','night-drive'];
  ['가'.repeat(19),'B'.repeat(20),'한'.repeat(21)].forEach((title,i)=>original.videos[ids[i]].title=title);
  state.config = structuredClone(original);
  const originalVideoIds = Object.keys(original.videos);
  await page.goto(base+'/#reel'); await expect(page).toHaveURL(/#work$/); await expect(page.locator('.brand')).toHaveText(original.site.brand);
  for (const width of [1440,390]) {
    await page.setViewportSize({width,height:1000}); await expect(page.locator('.site-nav a')).toHaveCount(3); await expect(page.locator('.site-nav [href="#reel"]')).toHaveCount(0); await expect(page.locator('.site-nav [href="#work"]')).toHaveAttribute('aria-current','page');
    for (const title of await page.locator('.card-title').all()) await expect(title).toHaveCSS('font-size','15px');
    const ratios = await page.locator('.film').evaluateAll(nodes=>nodes.map(n=>{const r=n.getBoundingClientRect();return r.width/r.height;})); assert.ok(ratios.every(r=>Math.abs(r-16/9)<.015));
  }
  assert.equal(state.writes.length,0); assert.deepEqual(state.config,original); await page.setViewportSize({width:1440,height:1000});
  await expect(page.locator('.featured .card-title')).toHaveText(family.repeat(20)+'...'); await expect(page.locator('.featured .film-open')).toHaveAttribute('title',fullTitle); await expect(page.locator('.featured .film-open')).toHaveAttribute('aria-label',fullTitle+' 영상 열기');
  await expect(page.locator('.hero-card[data-video-id="nova"] .card-title')).toHaveText('가'.repeat(19)); await expect(page.locator('.hero-card[data-video-id="echo-live"] .card-title')).toHaveText('B'.repeat(20)); await expect(page.locator('.hero-card[data-video-id="night-drive"] .card-title')).toHaveText('한'.repeat(20)+'...');
  await page.locator('.featured .film-open').click(); await expect(dialog().locator('.dialog-heading h2')).toHaveText(fullTitle); await page.keyboard.press('Escape');
  pass('visitor desktop/mobile: REEL removed, #reel redirects, all card sizes 15px, 16:9, grapheme lengths and full accessible/modal titles');

  await login(); await expect(dialog()).toHaveCount(0); await expect(page.locator('.site-nav a')).toHaveCount(3);
  await page.locator('.featured .edit-button').click(); await expect(dialog().getByLabel('영상 제목',{exact:true})).toHaveValue(fullTitle); await dialog().locator('details').first().locator('summary').click();
  await expect(dialog().getByLabel('영상 제목 PC 크기',{exact:true})).toHaveValue('15'); await expect(dialog().getByLabel('영상 제목 모바일 크기',{exact:true})).toHaveValue('15'); await expect(dialog().getByLabel('영상 제목 폰트',{exact:true})).toHaveValue('serif');
  await dialog().getByLabel('영상 제목 PC 크기',{exact:true}).fill('28'); await dialog().getByLabel('영상 제목 모바일 크기',{exact:true}).fill('18'); await dialog().getByRole('button',{name:'저장',exact:true}).click(); await expect(dialog()).toHaveCount(0);
  assert.equal(state.config.schemaVersion,5); assert.equal(state.config.videos['last-swell'].title,fullTitle); assert.equal(state.config.typography.styles['site.brand'].desktop,27); assert.deepEqual(Object.keys(state.config.videos),originalVideoIds);
  await page.reload(); await expect(page.locator('.featured .card-title')).toHaveCSS('font-size','28px'); await page.setViewportSize({width:390,height:844}); await expect(page.locator('.featured .card-title')).toHaveCSS('font-size','18px'); await page.reload(); await expect(page.locator('.featured .card-title')).toHaveCSS('font-size','18px'); await expect(page.locator('.site-nav [href="#reel"]')).toHaveCount(0);
  await page.locator('.featured .edit-button').click(); await dialog().locator('details').first().locator('summary').click(); await dialog().locator('details').first().getByRole('button',{name:'전체 기본값으로 되돌리기',exact:true}).click(); await expect(dialog().getByLabel('영상 제목 PC 크기',{exact:true})).toHaveValue('15'); await dialog().getByRole('button',{name:'저장',exact:true}).click(); await expect(dialog()).toHaveCount(0); await expect(page.locator('.featured .card-title')).toHaveCSS('font-size','15px'); await page.setViewportSize({width:1440,height:1000}); await expect(page.locator('.featured .card-title')).toHaveCSS('font-size','15px');
  pass('admin desktop/mobile: old title font preserved, editor baseline 15, later 28/18 survives saves/reloads, reset returns to 15');

  await page.locator('.collection').first().getByRole('button',{name:'목록 편집',exact:true}).click(); await expect(dialog().locator('.editing-film-list')).toContainText(fullTitle); await dialog().getByLabel('영상 제목',{exact:true}).fill('새 영상 제목 12345678901234567890'); await dialog().getByRole('button',{name:'목록에 추가',exact:true}).click(); await dialog().getByRole('button',{name:'목록 저장',exact:true}).click(); await expect(dialog()).toHaveCount(0);
  const added = Object.values(state.config.videos).find(v=>v.title==='새 영상 제목 12345678901234567890'); await expect(page.locator(`[data-video-id="${added.id}"] .card-title`)).toHaveCSS('font-size','15px');
  const event=page.waitForEvent('download'); await page.getByRole('button',{name:'JSON 내보내기',exact:true}).click(); const file=await event; const json=JSON.parse(await readFile(await file.path(),'utf8')); assert.equal(json.videos['last-swell'].title,fullTitle); assert.equal(json.videos[added.id].title,added.title);
  const oldImport=structuredClone(state.config); oldImport.schemaVersion=2; oldImport.navigation.push(original.navigation.find(n=>n.target==='reel')); oldImport.typography.styles['videos.last-swell.title']={font:'serif',desktop:99,mobile:44};
  await importPreview(oldImport); await expect(page.locator('.site-nav [href="#reel"]')).toHaveCount(0); await expect(page.locator('.featured .card-title')).toHaveCSS('font-size','15px'); await page.getByRole('button',{name:'DB에 적용',exact:true}).click(); await expect(page.getByRole('region',{name:'불러온 JSON 적용'})).toHaveCount(0); assert.equal(state.config.navigation.some(n=>n.target==='reel'),false); await page.goto(base+'/#reel'); await expect(page).toHaveURL(/#work$/); await expect(page.locator('.admin-toolbar')).toBeVisible();
  pass('new card baseline, untruncated management/JSON titles, old JSON import strips REEL and performs versioned size normalization');

  const sharp=(await import('sharp')).default;
  const png=await sharp({create:{width:64,height:64,channels:4,background:'#876543'}}).png().toBuffer();
  const uploaded=[],publicReads=[],removed=[];let privateImage=false;
  async function storage(ctx) { await ctx.route(`${origin}/storage/v1/**`,async route=>{
    const r=route.request(),path=new URL(r.url()).pathname,headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'*'};
    if(r.method()==='OPTIONS')return route.fulfill({status:204,headers});
    if(r.method()==='POST'){uploaded.push(path);assert.match(path,/jdfilm-assets\/11111111-1111-4111-8111-111111111111\/[0-9a-f-]+\.(?:png|webp)$/);return route.fulfill({headers,contentType:'application/json',body:JSON.stringify({Key:path.split('/object/')[1],Id:'mock-id'})});}
    if(r.method()==='DELETE'){removed.push(...r.postDataJSON().prefixes);return route.fulfill({headers,contentType:'application/json',body:'[]'});}
    publicReads.push({path,authorization:r.headers().authorization??null});return privateImage && path.endsWith(uploaded.at(-1).split('/').at(-1))?route.fulfill({status:403,headers,body:'Private bucket'}):route.fulfill({headers,contentType:'image/png',body:png});
  }); }
  await storage(context);const image={name:'public-photo.png',mimeType:'image/png',buffer:png};
  await page.getByRole('button',{name:'로고 편집',exact:true}).click(); await dialog().getByLabel('로고 이미지 업로드',{exact:true}).setInputFiles(image); await expect(dialog().getByLabel('로고 이미지 URL',{exact:true})).toHaveValue(/storage\/v1\/object\/public\/jdfilm-assets\//); await dialog().getByRole('button',{name:'저장',exact:true}).click(); await expect(dialog()).toHaveCount(0); const logo=state.config.logo.url;
  await page.getByRole('link',{name:'ABOUT',exact:true}).click(); await page.getByRole('button',{name:'콜라주 편집',exact:true}).click(); await dialog().getByRole('button',{name:'사진 추가',exact:true}).click(); const count=await dialog().locator('.about-image-editor').count(); await dialog().getByLabel(`ABOUT 이미지 ${count} 업로드`,{exact:true}).setInputFiles(image); await dialog().getByRole('button',{name:'적용',exact:true}).click(); await expect(dialog()).toHaveCount(1); await expect(dialog().getByLabel(`ABOUT 이미지 ${count} URL`,{exact:true})).toHaveValue(/storage/); await dialog().getByRole('button',{name:'저장',exact:true}).click(); await expect(dialog()).toHaveCount(0);
  await page.getByRole('link',{name:'WORK',exact:true}).click(); await page.locator('.featured .edit-button').click(); await dialog().getByLabel('영상 종류',{exact:true}).selectOption('direct'); await dialog().getByLabel('썸네일 업로드',{exact:true}).setInputFiles(image); await expect(dialog().getByLabel('썸네일 URL',{exact:true})).toHaveValue(/storage/); await dialog().getByRole('button',{name:'저장',exact:true}).click(); await expect(dialog()).toHaveCount(0);
  await page.reload(); await expect(page.locator('.brand-logo img')).toHaveAttribute('src',logo);
  privateImage=true; const logoBefore=state.config.logo.url; await page.getByRole('button',{name:'로고 편집',exact:true}).click(); await dialog().getByLabel('로고 이미지 업로드',{exact:true}).setInputFiles(image); await expect(dialog().getByRole('alert')).toContainText('공개 주소'); await expect(dialog().getByLabel('로고 이미지 URL',{exact:true})).toHaveValue(logoBefore); assert.equal(state.config.logo.url,logoBefore); await close();privateImage=false; assert.ok(removed.length); assert.ok(publicReads.every(r=>r.authorization===null));
  pass('mock uploads for logo/ABOUT/direct thumbnail verify unauthenticated public GET and save permanent URLs; private reads preserve config and clean new file');

  await page.getByRole('button',{name:'로그아웃',exact:true}).click(); await expect(page.locator('.admin-toolbar')).toHaveCount(0); await expect(page.locator('.brand-logo img')).toHaveAttribute('src',logo); await page.reload(); await expect(page.locator('.brand-logo img.image-ready')).toHaveAttribute('src',logo);
  const other=await browser.newContext({viewport:{width:390,height:844}});await mock(other);await storage(other);const visitor=await other.newPage();await visitor.goto(base);await expect(visitor.locator('.brand-logo img.image-ready')).toHaveAttribute('src',logo);await expect(visitor.locator('.featured img.image-ready')).toHaveAttribute('src',state.config.videos['last-swell'].thumbnail);await visitor.getByRole('link',{name:'ABOUT',exact:true}).click();const posted=visitor.locator('.about-collage img.image-ready').filter({visible:true});await expect.poll(()=>posted.evaluateAll((ns,url)=>ns.some(n=>n.getAttribute('src')===url),state.config.pages.about.images.at(-1).url)).toBe(true);await other.close();
  await page.screenshot({path:'test-results/card-update/visitor-desktop.png'});await page.setViewportSize({width:390,height:844});await page.screenshot({path:'test-results/card-update/visitor-mobile.png'});
  pass('mock saved Storage images remain after reload/logout and in a separate mobile browser context');
  await writeFile('test-results/card-update/storage-report.json',JSON.stringify({mode:'mock Auth/Data API/Storage; no actual writes',uploaded,publicReads,removed},null,2));
}
