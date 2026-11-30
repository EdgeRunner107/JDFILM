export async function runAboutHints(h){
  const {page,browser,mock,state,initial,expect,assert,readFile,writeFile,pass,login,dialog,base,importPreview}=h;
  const project=JSON.parse(await readFile('src/data/site-config.json','utf8'));
  state.config=structuredClone(initial);state.config.schemaVersion=5;state.config.pages.about.images=project.pages.about.images;state.config.pages.about.featuredImageId=project.pages.about.featuredImageId;state.revision++;
  Object.assign(state.config.pages.about,{dragLabel:'드래그 ↔\n원래 PC 문구',swipeLabel:'스와이프 →\n원래 모바일 문구'});
  const before=structuredClone(state.config),initialWrites=state.writes.length;
  const hint=key=>page.locator(`[data-text="pages.about.${key}"]`);
  await page.goto(base+'/#about');await expect(page.locator('#about-title')).toHaveText('ABOUT');await expect(page.locator('.recovery-banner')).toHaveCount(0);await expect(hint('dragLabel')).toBeVisible();assert.equal(await hint('dragLabel').textContent(),before.pages.about.dragLabel);
  await page.setViewportSize({width:390,height:900});await expect(hint('swipeLabel')).toBeVisible();await expect(hint('dragLabel')).toBeHidden();assert.equal(await hint('swipeLabel').textContent(),before.pages.about.swipeLabel);assert.equal(state.writes.length,initialWrites);
  pass('current JSON with both ABOUT hints loads without schema error and renders saved PC/mobile text with no read-time writes');
  await login();await expect(dialog()).toHaveCount(0);
  async function edit(label,value){await page.getByRole('button',{name:`${label} 편집`,exact:true}).click();await expect(dialog().getByLabel(label,{exact:true})).toHaveJSProperty('tagName','TEXTAREA');await dialog().getByLabel(label,{exact:true}).fill(value);await dialog().getByRole('button',{name:'저장',exact:true}).click();await expect(dialog()).toHaveCount(0);}
  const mobile='  모바일 사용자 문구 ↔\n줄바꿈 유지 🎬  ',desktop='  PC 사용자 문구 ↔\n두 번째 줄  ';
  await edit('ABOUT 스와이프 안내',mobile);await page.setViewportSize({width:1440,height:1000});await edit('ABOUT 드래그 안내',desktop);const saved=structuredClone(state.config);
  await page.reload();await expect(hint('dragLabel')).toBeVisible();assert.equal(await hint('dragLabel').textContent(),desktop);assert.equal(state.config.pages.about.swipeLabel,mobile);
  pass('mock admin edits both hints through multiline text editor, config save response and reload preserve exact text');
  const downloadPromise=page.waitForEvent('download');await page.getByRole('button',{name:'JSON 내보내기',exact:true}).click();const download=await downloadPromise,exported=JSON.parse(await readFile(await download.path(),'utf8'));assert.equal(exported.pages.about.dragLabel,desktop);assert.equal(exported.pages.about.swipeLabel,mobile);
  await importPreview(exported);await expect(page.getByRole('region',{name:'불러온 JSON 적용'})).toBeVisible();await page.getByRole('button',{name:'DB에 적용',exact:true}).click();await expect(page.getByRole('region',{name:'불러온 JSON 적용'})).toHaveCount(0);assert.deepEqual(state.config.pages.about,saved.pages.about);
  pass('browser JSON download and re-import use the same schema and preserve both saved hint fields');
  await edit('ABOUT 드래그 안내','');await page.reload();await expect(page.locator('#about-title')).toBeVisible();assert.equal(await hint('dragLabel').textContent(),'');assert.equal(state.config.pages.about.dragLabel,'');
  await page.setViewportSize({width:390,height:900});await page.getByRole('button',{name:'ABOUT 스와이프 안내 편집',exact:true}).click();const failed='저장 실패 후 유지할 문구\n복구 초안';await dialog().getByLabel('ABOUT 스와이프 안내',{exact:true}).fill(failed);state.writeMode='deny';await dialog().getByRole('button',{name:'저장',exact:true}).click();await expect(dialog().getByRole('alert')).toContainText('RLS');await expect(dialog().getByLabel('ABOUT 스와이프 안내',{exact:true})).toHaveValue(failed);assert.equal(state.config.pages.about.swipeLabel,mobile);state.writeMode='ok';page.once('dialog',d=>d.accept());await dialog().getByRole('button',{name:'취소',exact:true}).click();await expect(dialog()).toHaveCount(0);
  pass('intentional blank persists and denied save keeps the edit draft and previously published hint');
  await page.getByRole('button',{name:'로그아웃',exact:true}).click();const other=await browser.newContext({viewport:{width:320,height:900}});await mock(other);const visitor=await other.newPage();await visitor.goto(base+'/#about');await expect(visitor.locator('[data-text="pages.about.swipeLabel"]')).toBeVisible();assert.equal(await visitor.locator('[data-text="pages.about.swipeLabel"]').textContent(),mobile);await expect(visitor.locator('.edit-button')).toHaveCount(0);await other.close();
  pass('logout and independent mobile visitor read the same saved hint with no admin session');
  delete state.config.pages.about.dragLabel;delete state.config.pages.about.swipeLabel;state.revision++;const writes=state.writes.length;await page.reload();await expect(hint('swipeLabel')).toHaveText('SWIPE TO EXPLORE ↔');await page.setViewportSize({width:1440,height:1000});await expect(hint('dragLabel')).toHaveText('DRAG TO EXPLORE ↔');assert.equal(state.writes.length,writes);assert.equal(Object.hasOwn(state.config.pages.about,'dragLabel'),false);
  pass('legacy JSON missing both fields shows memory-only defaults without persisting a migration');
  await writeFile('test-results/about-schema/hints-mock-state.json',JSON.stringify({mode:'mock Auth/Data API only; no production writes',savedHints:{dragLabel:exported.pages.about.dragLabel,swipeLabel:exported.pages.about.swipeLabel},readDefaultsDidNotWrite:true},null,2));
}
