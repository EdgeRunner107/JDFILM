// This file is loaded by the shared Auth/Data API browser harness below.
export async function runExtensions(h) {
  const { page, browser, context, mock, state, initial, origin, adminId, assert, expect, readFile, writeFile, pass, dialog, close, login } = h;
  const sharp = (await import('sharp')).default;
  const png = await sharp({ create: { width: 1280, height: 720, channels: 4, background: '#53678a' } }).png().toBuffer();
  const small = await sharp({ create: { width: 120, height: 90, channels: 3, background: '#555555' } }).png().toBuffer();
  const uploads = [], deleted = [], requests = []; let uploadFailure = false, thumbnailFailure = false;
  await context.route(`${origin}/storage/v1/**`, async route => {
    const r = route.request(), path = new URL(r.url()).pathname;
    if (r.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' } });
    const headers = { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json' };
    if (r.method() === 'POST') { if (uploadFailure) return route.fulfill({ status: 403, headers, body: JSON.stringify({ statusCode: '403', error: 'Unauthorized', message: 'Storage policy denied' }) }); uploads.push(path); return route.fulfill({ headers, body: JSON.stringify({ Key: path.split('/object/')[1], Id: 'mock-file-id' }) }); }
    if (r.method() === 'DELETE') { deleted.push(...r.postDataJSON().prefixes); return route.fulfill({ headers, body: '[]' }); }
    return route.fulfill({ headers: { 'Access-Control-Allow-Origin': '*' }, contentType: 'image/png', body: png });
  });
  await context.route('https://i.ytimg.com/**', async route => {
    const url = route.request().url(); requests.push(url);
    if (thumbnailFailure) return route.fulfill({ status: 404, body: '' });
    if (url.includes('/dQw4w9WgXcQ/maxres')) { await new Promise(r => setTimeout(r, 350)); return route.fulfill({ contentType: 'image/png', body: png }).catch(() => {}); }
    return route.fulfill({ contentType: 'image/png', body: url.includes('/maxres') ? small : png });
  });
  await page.goto(h.base); await expect(page.locator('.brand')).toHaveText('DB FRAME');
  const ratio = async locator => { const rects = await locator.evaluateAll(nodes => nodes.map(n => ({ w: n.getBoundingClientRect().width, h: n.getBoundingClientRect().height }))); assert.ok(rects.length); for (const r of rects) assert.ok(Math.abs(r.w / r.h - 16 / 9) < 0.015, JSON.stringify(r)); };
  await ratio(page.locator('.hero-card')); assert.equal(await page.locator('.hero-card').count(), 5);
  await ratio(page.locator('.track .film')); await page.setViewportSize({ width: 390, height: 844 }); await ratio(page.locator('.hero-card')); await ratio(page.locator('.track .film'));
  await expect(page.locator('.brand-logo')).toHaveCSS('height', '30px'); await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true); await page.setViewportSize({ width: 1440, height: 1000 }); await expect(page.locator('.brand-logo')).toHaveCSS('height', '40px');
  pass('16:9 desktop/mobile hero five, carousel cards; logo heights and no horizontal page overflow');
  await login(); await expect(dialog()).toHaveCount(0);

  async function styled(button, label, font, pc, mobile) {
    await page.getByRole('button', { name: button, exact: true }).click();
    await dialog().getByLabel(`${label} 폰트`, { exact: true }).selectOption(font);
    await dialog().getByLabel(`${label} PC 크기`, { exact: true }).fill(String(pc));
    await dialog().getByLabel(`${label} 모바일 크기`, { exact: true }).fill(String(mobile));
    await dialog().getByRole('button', { name: '저장', exact: true }).click(); await expect(dialog()).toHaveCount(0);
  }
  const before = structuredClone(state.config);
  await page.getByRole('button', { name: '브랜드 편집', exact: true }).click(); await dialog().getByLabel('브랜드', { exact: true }).fill('PREVIEW'); await dialog().getByLabel('브랜드 PC 크기', { exact: true }).fill('39'); await dialog().getByRole('button', { name: '페이지에서 미리보기', exact: true }).click(); await expect(page.locator('.brand')).toHaveText('PREVIEW'); await expect(page.locator('.brand')).toHaveCSS('font-size', '39px'); assert.deepEqual(state.config, before); await close(); await expect(page.locator('.brand')).toHaveText('DB FRAME');
  await styled('브랜드 편집', '브랜드', 'pretendard', 32, 22); await expect(page.locator('.brand')).toHaveCSS('font-family', /JD Pretendard/); await expect(page.locator('.brand')).toHaveCSS('font-size', '32px');
  await page.evaluate(() => document.fonts.load('32px "JD Pretendard"', '재이디필름')); assert.ok(await page.evaluate(() => document.fonts.check('32px "JD Pretendard"')));
  await styled('메인 제목 편집', '메인 제목', 'noto-sans-kr', 160, 52); await expect(page.locator('#intro-title')).toHaveCSS('font-size', '160px');
  await styled('왼쪽 소개 문구 편집', '왼쪽 소개 문구', 'nanum-gothic', 25, 15);
  await styled('work 메뉴 이름 편집', 'work 메뉴 이름', 'serif', 20, 13);
  await page.locator('.collection').first().getByRole('button', { name: '영상 목록 섹션 제목 편집', exact: true }).click(); await dialog().getByLabel('영상 목록 섹션 제목 PC 크기', { exact: true }).fill('34'); await dialog().getByRole('button', { name: '저장', exact: true }).click(); await expect(dialog()).toHaveCount(0);
  const sectionId = state.config.sections[0].id; assert.equal(state.config.typography.styles[`sections.${sectionId}.title`].desktop, 34);
  await page.setViewportSize({ width: 390, height: 844 }); await expect(page.locator('.brand')).toHaveCSS('font-size', '22px'); await expect(page.locator('#intro-title')).toHaveCSS('font-size', '52px'); await page.reload(); await expect(page.locator('#intro-title')).toHaveCSS('font-size', '52px'); await page.setViewportSize({ width: 1440, height: 1000 });
  await page.getByRole('button', { name: '기본 폰트', exact: true }).click(); await dialog().getByLabel('전체 기본 폰트', { exact: true }).selectOption('noto-sans-kr'); await dialog().getByRole('button', { name: '저장', exact: true }).click(); await expect(dialog()).toHaveCount(0);
  await page.evaluate(() => document.fonts.load('24px "JD Noto Sans KR"', '한글')); await page.evaluate(() => document.fonts.load('24px "JD Nanum Gothic"', '한글')); assert.ok(await page.evaluate(() => document.fonts.check('24px "JD Noto Sans KR"') && document.fonts.check('24px "JD Nanum Gothic"')));
  pass('real local font files; content/style preview cancellation, global inheritance, per-item PC/mobile sizing and refresh');

  const originalVideos = structuredClone(state.config.videos);
  for (const name of ['FOURTH', 'FIFTH']) { await page.getByRole('button', { name: '+ 영상 섹션 추가', exact: true }).click(); await dialog().getByLabel('새 섹션 이름', { exact: true }).fill(name); await dialog().getByRole('button', { name: '섹션 생성', exact: true }).click(); await expect(dialog()).toHaveCount(0); }
  assert.equal(state.config.sections.length, 5); const fourth = state.config.sections.find(s => s.title === 'FOURTH'), fifth = state.config.sections.find(s => s.title === 'FIFTH'); assert.notEqual(fourth.id, fifth.id);
  await page.locator(`[data-section-id="${fourth.id}"]`).getByRole('button', { name: '목록 편집', exact: true }).click(); await dialog().getByLabel('등록된 영상', { exact: true }).selectOption(Object.keys(originalVideos)[0]); await dialog().getByRole('button', { name: '기존 영상 연결', exact: true }).click(); await dialog().getByRole('button', { name: '섹션 위로', exact: true }).click(); await dialog().getByRole('button', { name: '목록 저장', exact: true }).click(); await expect(dialog()).toHaveCount(0);
  assert.equal([...state.config.sections].sort((a,b) => a.order-b.order)[2].id, fourth.id); assert.equal(state.config.typography.styles[`sections.${sectionId}.title`].desktop, 34);
  await page.locator(`[data-section-id="${fourth.id}"]`).getByRole('button', { name: '목록 편집', exact: true }).click(); await dialog().getByLabel('섹션 표시', { exact: true }).uncheck(); await dialog().getByRole('button', { name: '목록 저장', exact: true }).click(); await expect(dialog()).toHaveCount(0);
  await page.locator(`[data-section-id="${fifth.id}"]`).getByRole('button', { name: '목록 편집', exact: true }).click(); page.once('dialog', d => d.accept()); await dialog().getByRole('button', { name: '섹션 삭제', exact: true }).click(); await expect(dialog()).toHaveCount(0); assert.equal(state.config.sections.length, 4); assert.deepEqual(state.config.videos, originalVideos);
  pass('fourth/fifth sections, stable unique IDs, video linking, section reorder/hide/delete preserve catalog and text styles');

  await page.locator('.hero-card').first().locator('.edit-button').click();
  await dialog().getByLabel('영상 종류', { exact: true }).selectOption('youtube');
  for (const url of ['https://youtu.be/dQw4w9WgXcQ?si=rapid', 'https://youtube.com/live/2nP5PNX8Adg?t=10']) await dialog().getByLabel('영상 주소', { exact: true }).fill(url);
  await expect(dialog().locator('.thumbnail-preview img')).toHaveAttribute('src', /2nP5PNX8Adg\/sddefault/); await page.waitForTimeout(500); await expect(dialog().locator('.thumbnail-preview img')).toHaveAttribute('src', /2nP5PNX8Adg\/sddefault/);
  assert.equal(state.config.videos['last-swell'].url, before.videos['last-swell'].url);
  await dialog().locator('details').first().locator('summary').click(); await dialog().getByLabel('영상 제목 PC 크기', { exact: true }).fill('29'); await dialog().getByLabel('영상 제목 모바일 크기', { exact: true }).fill('18');
  await dialog().getByRole('button', { name: '저장', exact: true }).click(); await expect(dialog()).toHaveCount(0); await expect(page.locator('.featured .card-title')).toHaveCSS('font-size', '29px');
  thumbnailFailure = true; await page.locator('.hero-card').first().locator('.edit-button').click(); await dialog().getByLabel('영상 주소', { exact: true }).fill('https://youtube.com/watch?v=abcdefghijk'); await expect(dialog().locator('.thumbnail-preview img')).toHaveCount(0); assert.ok(requests.filter(x => x.includes('abcdefghijk')).length <= 4); await dialog().getByLabel('영상 주소', { exact: true }).fill('https://youtube.com.evil.test/watch?v=abcdefghijk'); await expect(dialog().locator('.thumbnail-preview img')).toHaveCount(0); await dialog().getByRole('button', { name: '저장', exact: true }).click(); await expect(dialog().getByRole('alert')).toBeVisible(); await close(); thumbnailFailure = false;
  pass('live URL preview, HTTP-200 low-resolution fallback, stale URL isolation, bounded failures, spoof rejection and video styles');

  const file = { name: 'photo.png', mimeType: 'image/png', buffer: png };
  await page.getByRole('button', { name: '로고 편집', exact: true }).click(); await dialog().getByLabel('로고 이미지 업로드', { exact: true }).setInputFiles(file); await expect(dialog().getByLabel('로고 이미지 URL', { exact: true })).toHaveValue(/storage\/v1\/object\/public\/jdfilm-assets/); assert.ok(uploads.length); await close(); await expect.poll(() => deleted.length).toBe(1);
  await page.getByRole('button', { name: '로고 편집', exact: true }).click(); await dialog().getByLabel('로고 이미지 업로드', { exact: true }).setInputFiles(file); await expect(dialog().getByLabel('로고 이미지 URL', { exact: true })).toHaveValue(/storage/); await dialog().getByRole('button', { name: '저장', exact: true }).click(); await expect(dialog()).toHaveCount(0); assert.match(state.config.logo.url, /storage/); await page.reload(); await expect(page.locator('.brand-logo img')).toHaveAttribute('src', state.config.logo.url);
  const savedLogo = state.config.logo.url; uploadFailure = true; await page.getByRole('button', { name: '로고 편집', exact: true }).click(); await dialog().getByLabel('로고 이미지 업로드', { exact: true }).setInputFiles(file); await expect(dialog().getByRole('alert')).toContainText('업로드 실패'); await expect(dialog().getByLabel('로고 이미지 URL', { exact: true })).toHaveValue(savedLogo); await close(); uploadFailure = false;
  await page.getByRole('button', { name: '로고 편집', exact: true }).click(); await dialog().getByLabel('로고 표시', { exact: true }).uncheck(); await dialog().getByRole('button', { name: '저장', exact: true }).click(); await expect(page.locator('.brand-logo')).toHaveCount(0); await page.getByRole('button', { name: '로고 편집', exact: true }).click(); await dialog().getByRole('button', { name: '첨부 로고로 복원', exact: true }).click(); await dialog().getByRole('button', { name: '저장', exact: true }).click(); await expect(dialog()).toHaveCount(0); await expect(page.locator('.brand-logo')).toBeVisible();
  pass('mock Storage upload/cancel cleanup, confirmed config save, refresh, upload failure retains previous logo, hide/restore');

  const logoBeforeFailure = structuredClone(state.config.logo), deletedBeforeFailure = deleted.length;
  await page.getByRole('button', { name: '로고 편집', exact: true }).click(); await dialog().getByLabel('로고 이미지 업로드', { exact: true }).setInputFiles(file); await expect(dialog().getByLabel('로고 이미지 URL', { exact: true })).toHaveValue(/storage/);
  state.writeMode = 'deny'; await dialog().getByRole('button', { name: '저장', exact: true }).click(); await expect(dialog().getByRole('alert')).toContainText('RLS'); assert.deepEqual(state.config.logo, logoBeforeFailure); await expect(page.locator('.brand-logo img')).toHaveAttribute('src', logoBeforeFailure.url); state.writeMode = 'ok'; await expect(dialog().getByRole('button', { name:'최신 DB 설정 불러오기', exact:true })).toBeEnabled(); page.once('dialog',d=>d.accept()); await dialog().getByRole('button',{name:'최신 DB 설정 불러오기',exact:true}).click(); await expect(dialog()).toHaveCount(0); assert.equal(deleted.length,deletedBeforeFailure);
  pass('uploaded image with denied config save preserves previous public logo, recovery draft and uncertain files');

  await page.getByRole('link', { name: 'ABOUT', exact: true }).click(); await styled('ABOUT 소개 본문 편집', 'ABOUT 소개 본문', 'serif', 28, 19); await expect(page.locator('.about-intro-body')).toHaveCSS('font-size', '28px');
  await page.getByRole('button', { name: '콜라주 편집', exact: true }).click();
  // Establish the original upload scenario after explicitly removing the new stock samples.
  for(let i=state.config.pages.about.images.length-1;i>=0;i--)if(state.config.pages.about.images[i].url.startsWith('/assets/about-samples/'))await dialog().locator('.about-image-editor').nth(i).getByRole('button',{name:'이미지 삭제',exact:true}).click();
  const existing = await dialog().locator('.about-image-editor').count();
  for (let i = existing; i < 3; i++) { await dialog().getByRole('button', { name: '사진 추가', exact: true }).click(); await dialog().getByLabel(`ABOUT 이미지 ${i+1} 업로드`, { exact: true }).setInputFiles(file); await dialog().getByRole('button', { name:'적용',exact:true }).click(); await expect(dialog()).toHaveCount(1); await expect(dialog().getByLabel(`ABOUT 이미지 ${i+1} URL`, { exact: true })).toHaveValue(/storage/); await dialog().getByLabel(`이미지 ${i+1} 설명`, { exact: true }).fill(`CAPTION ${i+1}`); }
  await dialog().getByLabel('이미지 2 설명 PC 크기', { exact: true }).fill('26'); await dialog().locator('.about-image-editor').nth(1).getByRole('button', { name: '대표 사진 지정', exact: true }).click(); await dialog().locator('.about-image-editor').nth(1).getByRole('button', { name: '위로', exact: true }).click();
  await dialog().getByRole('button', { name: '저장', exact: true }).click(); await expect(dialog()).toHaveCount(0); await expect(page.locator('.collage-featured figcaption')).toHaveText('CAPTION 2'); await expect(page.locator('.collage-featured figcaption')).toHaveCSS('font-size', '26px'); assert.equal(state.config.pages.about.images.length, 3);
  await page.reload(); await expect(page.locator('.collage-featured img')).toHaveAttribute('src', state.config.pages.about.images[0].url); await page.setViewportSize({ width:390,height:844 }); assert.ok(await page.evaluate(() => document.querySelector('.about-collage').getBoundingClientRect().bottom <= document.querySelector('.about-introduction').getBoundingClientRect().top)); await page.setViewportSize({ width:1440,height:1000 });
  await page.getByRole('button', { name: '콜라주 편집', exact: true }).click(); await dialog().locator('.about-image-editor').last().getByRole('button', { name: '이미지 삭제', exact: true }).click(); await close(); assert.equal(state.config.pages.about.images.length,3);
  await page.getByRole('button', { name: '콜라주 편집', exact: true }).click(); await dialog().locator('.about-image-editor').last().getByRole('button', { name: '이미지 삭제', exact: true }).click(); await dialog().getByRole('button', { name: '저장', exact: true }).click(); await expect(dialog()).toHaveCount(0); assert.equal(state.config.pages.about.images.length,2);
  pass('ABOUT legacy image retained, multiple mock Storage images, stable caption style on reorder, responsive gallery, cancel/delete');
  await page.screenshot({ path: 'test-results/extension/about-desktop.png', fullPage:true });
  const fresh = await browser.newContext({ viewport: { width:390,height:844 } }); await mock(fresh); const visitor = await fresh.newPage(); await visitor.goto(h.base); await expect(visitor.locator('.brand')).toHaveCSS('font-size','22px'); assert.equal(await visitor.locator(`[data-section-id="${fourth.id}"]`).count(),0); await expect(visitor.locator('.collection')).toHaveCount(3); await expect(visitor.locator('.admin-toolbar')).toHaveCount(0); await fresh.close();
  await page.getByRole('link', { name: 'WORK', exact:true }).click(); await page.screenshot({ path:'test-results/extension/work-desktop.png',fullPage:true }); await page.setViewportSize({width:390,height:844}); await page.screenshot({path:'test-results/extension/work-mobile.png',fullPage:true});
  assert.ok(uploads.every(p => p.includes(`/jdfilm-assets/${adminId}/`))); assert.equal(state.config.schemaVersion,5);
  pass('independent visitor context persists settings, hides empty/hidden sections, v5 JSON and unique admin-owned Storage paths');
  await writeFile('test-results/extension/storage-report.json',JSON.stringify({mode:'mock Auth/Data API/Storage; no live writes',uploads,deleted,thumbnailRequests:requests.length},null,2));
}
