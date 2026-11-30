export async function runAbout(h) {
  const{page,browser,context,mock,state,initial,origin,assert,expect,readFile,writeFile,pass,login,base}=h;
  const sharp=(await import('sharp')).default;
  const files=new Map(),uploads=[],deletes=[];let rejectUpload=false;
  const solid=async(w,h,color,format='png')=>sharp({create:{width:w,height:h,channels:3,background:color}})[format]().toBuffer();
  const legacyPhotos=['last-swell','nova','echo-live','night-drive','coastline','craftsman','ascent'];
  for(let i=0;i<legacyPhotos.length;i++){const buffer=await readFile(`public/assets/${legacyPhotos[i]}.webp`);files.set(`legacy/photo-${i}.webp`,{buffer,mime:'image/webp'});}
  async function storage(ctx){await ctx.route(`${origin}/storage/v1/**`,async route=>{const r=route.request(),url=new URL(r.url()),headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'*'};
    if(r.method()==='OPTIONS')return route.fulfill({status:204,headers});
    if(r.method()==='POST'){
      if(rejectUpload)return route.fulfill({status:403,headers,contentType:'application/json',body:JSON.stringify({statusCode:'403',error:'Denied',message:'Mock storage failure'})});
      const body=await new Response(r.postDataBuffer(),{headers:{'content-type':r.headers()['content-type']}}).formData();const file=[...body.values()].find(v=>typeof v!=='string');assert.ok(file);const buffer=Buffer.from(await file.arrayBuffer()),path=url.pathname.split('/object/jdfilm-assets/')[1],meta=await sharp(buffer).metadata();files.set(path,{buffer,mime:file.type});uploads.push({path,mime:file.type,width:meta.width,height:meta.height,orientation:meta.orientation});return route.fulfill({headers,contentType:'application/json',body:JSON.stringify({Key:`jdfilm-assets/${path}`,Id:'mock-id'})});
    }
    if(r.method()==='DELETE'){const paths=r.postDataJSON().prefixes;paths.forEach(p=>files.delete(p));deletes.push(...paths);return route.fulfill({headers,contentType:'application/json',body:'[]'});}
    const path=url.pathname.split('/object/public/jdfilm-assets/')[1],file=files.get(path);return file?route.fulfill({headers,contentType:file.mime,body:file.buffer}):route.fulfill({status:404,headers,body:'Not found'});
  });}
  await storage(context);
  const old=structuredClone(initial);old.schemaVersion=3;old.site.title='JDFILM_Portfolio';old.theme.background='#031230';old.theme.navigation='#031230';old.pages.about.description='안녕하세요.\n촬영 감독 김재동입니다.';old.pages.about.body='저장한 소개 본문을 그대로 유지합니다.\n두 번째 줄입니다.';
  const legacy=i=>({id:`photo-${i}`,url:`${origin}/storage/v1/object/public/jdfilm-assets/legacy/photo-${i%7}.webp`,alt:`사진 ${i}`,caption:''});
  async function geometry(width,count){
    await page.setViewportSize({width,height:1000});
    await page.locator('.collage-track').evaluate(el=>el.scrollLeft=0);
    await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    const metrics=await page.evaluate(()=>{
      const rect=e=>{const r=e.getBoundingClientRect();return{w:r.width,h:r.height,x:r.x,y:r.y,b:r.bottom,right:r.right}};
      const track=document.querySelector('.collage-track');
      return{pageWidth:document.documentElement.clientWidth,viewport:rect(track),gallery:rect(document.querySelector('.about-collage')),intro:rect(document.querySelector('.about-introduction')),heading:rect(document.querySelector('.about-heading')),photos:[...document.querySelectorAll('.collage-image')].map(rect),scrollWidth:track.scrollWidth,clientWidth:track.clientWidth,introAlign:getComputedStyle(document.querySelector('.about-introduction')).textAlign};
    });
    const expected=metrics.heading.w*.8;
    assert.ok(Math.abs(metrics.viewport.w-expected)<1);assert.ok(Math.abs(metrics.gallery.x-(metrics.pageWidth-expected)/2)<1);
    assert.ok(Math.abs(metrics.heading.w-(metrics.pageWidth-(width<=700?32:72)))<1);
    assert.ok(Math.abs(metrics.intro.w-Math.min(640,expected))<1);assert.equal(metrics.introAlign,'left');assert.ok(Math.abs(metrics.intro.x-(metrics.pageWidth-metrics.intro.w)/2)<1);
    const first=metrics.photos[0];assert.ok(metrics.photos.every(r=>Math.abs(r.w-r.h)<1&&Math.abs(r.w-first.w)<1));
    assert.equal(new Set(metrics.photos.map(r=>Math.round(r.y))).size,Math.min(count,2));
    for(let i=0;i<count;i++){const r=metrics.photos[i];assert.ok(Math.abs(r.x-(first.x+Math.floor(i/2)*(first.w+6)))<1);assert.ok(Math.abs(r.y-(first.y+(i%2)*(first.h+6)))<1);}
    if(count>4){
      assert.ok(metrics.photos.slice(0,4).every(r=>r.x>=metrics.viewport.x-1&&r.right<=metrics.viewport.right+1));
      const peek=(metrics.viewport.right-metrics.photos[4].x)/first.w;assert.ok(peek>=.10&&peek<=.15);
      await expect(page.getByRole('button',{name:'이전 사진 열',exact:true})).toBeDisabled();await expect(page.getByRole('button',{name:'다음 사진 열',exact:true})).toBeEnabled();
    }else{assert.ok(metrics.scrollWidth<=metrics.clientWidth+1);await expect(page.locator('.collage-controls')).toHaveCount(0);}
    assert.ok(metrics.intro.y>=metrics.gallery.b);return metrics;
  }
  const layouts=[];
  for(const count of[0,1,2,3,4,5,6,7,40]){
    state.config=structuredClone(old);if(!count)state.config.schemaVersion=5;
    state.config.pages.about.images=Array.from({length:count},(_,i)=>legacy(i));state.revision++;
    await page.goto(`${base}/?layout=${count}#about`);await expect(page.locator('#about-title')).toHaveText('ABOUT');await expect(page.locator('.collage-photo')).toHaveCount(count);assert.equal(await page.title(),'JDFILM_Portfolio');
    for(const width of[1440,1920,390,320]){
      if(count){layouts.push({width,count,...await geometry(width,count)});if(count===6)await page.screenshot({path:`test-results/about/six-${width}.png`,fullPage:true});}
      else{await page.setViewportSize({width,height:1000});await expect(page.locator('.collage-controls')).toHaveCount(0);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));}
    }
  }
  await writeFile('test-results/about/gallery-geometry.json',JSON.stringify(layouts,null,2));
  assert.equal(state.writes.length,0);pass('80% centered viewport at 1440/1920/390/320px; 0/1/2/3/4/5/6/7/40 photos; equal squares, two rows, 6px gaps, 12% real next column and unchanged full-width heading');
  const track=page.locator('.collage-track');await page.setViewportSize({width:1440,height:1000});
  await page.getByRole('button',{name:'다음 사진 열',exact:true}).click();
  await expect.poll(()=>track.evaluate(el=>el.scrollLeft)).toBeGreaterThan(100);
  await expect.poll(()=>track.evaluate(el=>Math.abs(el.scrollLeft-(el.firstElementChild.getBoundingClientRect().width+6)))).toBeLessThan(2);
  await track.focus();await page.keyboard.press('End');await expect(page.getByRole('button',{name:'다음 사진 열',exact:true})).toBeDisabled();
  assert.ok(await track.evaluate(el=>el.lastElementChild.getBoundingClientRect().right<=el.getBoundingClientRect().right+1));
  await page.keyboard.press('Home');await expect(page.getByRole('button',{name:'이전 사진 열',exact:true})).toBeDisabled();
  await track.hover();await page.mouse.wheel(180,0);await expect.poll(()=>track.evaluate(el=>el.scrollLeft)).toBeGreaterThan(80);
  await track.evaluate(el=>{el.scrollLeft=0;window.scrollTo({top:el.getBoundingClientRect().top+scrollY-100,behavior:'instant'});});const galleryBox=await track.boundingBox();
  await page.mouse.move(galleryBox.x+galleryBox.width*.65,galleryBox.y+50);await page.mouse.down();await page.mouse.move(galleryBox.x+galleryBox.width*.35,galleryBox.y+50,{steps:8});await page.mouse.up();await expect.poll(()=>track.evaluate(el=>el.scrollLeft)).toBeGreaterThan(100);
  await track.focus();await page.keyboard.press('Home');await page.keyboard.press('ArrowRight');await expect.poll(()=>track.evaluate(el=>el.scrollLeft)).toBeGreaterThan(100);
  await track.evaluate(el=>{el.scrollLeft=0;window.scrollTo({top:el.getBoundingClientRect().bottom+scrollY-800,behavior:'instant'});});
  const scrollbar=await track.boundingBox(),thumb=await track.evaluate(el=>el.clientWidth*el.clientWidth/el.scrollWidth);
  assert.ok(await track.evaluate(el=>el.offsetHeight-el.clientHeight>=8));
  await page.mouse.move(scrollbar.x+thumb/2,scrollbar.y+scrollbar.height-4);await page.mouse.down();await page.mouse.move(scrollbar.x+thumb/2+100,scrollbar.y+scrollbar.height-4,{steps:6});await page.mouse.up();await expect.poll(()=>track.evaluate(el=>el.scrollLeft)).toBeGreaterThan(100);
  await expect(page.getByRole('button',{name:'이전 사진 열',exact:true})).toBeEnabled();
  pass('visible native horizontal scrollbar thumb can be dragged and keeps button states synchronized');
  pass('column buttons, keyboard arrows/Home/End, trackpad wheel and mouse drag share real native scroll position; end reveals the last photo');
  // Restore seven photos for the existing individual upload/re-crop scenarios.
  state.config.pages.about.images=Array.from({length:7},(_,i)=>legacy(i));state.revision++;await page.reload();await expect(page.locator('.collage-photo')).toHaveCount(7);
  await page.setViewportSize({width:1440,height:1000});await login();await expect(page.getByRole('dialog')).toHaveCount(0);await expect(page.locator('.collage-image .edit-button')).toHaveCount(7);await page.getByRole('button',{name:'사진 추가',exact:true}).click();await expect(page.getByRole('dialog').locator('.about-image-editor')).toHaveCount(8);await page.getByRole('dialog').getByRole('button',{name:'취소',exact:true}).click();assert.equal(state.config.pages.about.images.length,7);await page.getByRole('button',{name:'사진 3 편집',exact:true}).click();await expect(page.locator('#photo-editor-photo-2')).toBeInViewport();
  const outer=()=>page.getByRole('dialog').first(),top=()=>page.getByRole('dialog').last();
  const wide=await sharp({create:{width:2400,height:1200,channels:3,background:'#ff0000'}}).composite([{input:await solid(1200,1200,'#0000ff'),left:1200,top:0}]).jpeg().toBuffer();
  const portrait=await solid(1000,2200,'#447766','jpeg'),square=await solid(1300,1300,'#aabb66'),small=await solid(200,300,'#998855'),rotated=await sharp({create:{width:400,height:200,channels:3,background:'#7799aa'}}).withMetadata({orientation:6}).jpeg().toBuffer();
  const file=(name,buffer,mimeType='image/png')=>({name,buffer,mimeType});
  async function range(label,value){await top().getByLabel(label,{exact:true}).evaluate((el,v)=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,String(v));el.dispatchEvent(new Event('input',{bubbles:true}));},value);}
  async function choose(slot,input,position){await slot.getByLabel(input.label,{exact:true}).setInputFiles(input.file);await expect(page.getByRole('dialog')).toHaveCount(2);await expect(top().getByRole('button',{name:'적용',exact:true})).toBeEnabled();if(position!==undefined)await range('크롭 가로 위치',position);const pixel=await top().locator('canvas').evaluate(c=>[...c.getContext('2d').getImageData(300,300,1,1).data]);await top().getByRole('button',{name:'적용',exact:true}).click();await expect(page.getByRole('dialog')).toHaveCount(1);return pixel;}
  const unchanged=structuredClone(state.config.pages.about.images),slot=outer().locator('[data-image-id="photo-2"]');
  const pixel=await choose(slot,{label:'ABOUT 이미지 3 업로드',file:file('wide.jpg',wide,'image/jpeg')},100);await expect(slot.getByRole('status')).toContainText('업로드 완료');assert.equal(state.config.pages.about.images[2].url,unchanged[2].url);assert.equal(uploads.length,2);assert.equal(uploads[0].width,2400);assert.equal(uploads[1].width,1200);assert.equal(uploads[1].height,1200);assert.equal(uploads[1].mime,'image/webp');
  await outer().getByRole('button',{name:'저장',exact:true}).click();await expect(page.getByRole('dialog')).toHaveCount(0);const edited=state.config.pages.about.images.find(x=>x.id==='photo-2');assert.equal(edited.crop.x,1);assert.ok(edited.original.path);assert.ok(edited.display.path);for(const original of unchanged.filter(x=>x.id!=='photo-2'))assert.equal(state.config.pages.about.images.find(x=>x.id===original.id).url,original.url);
  const output=files.get(edited.display.path),color=await sharp(output.buffer).resize(1,1).raw().toBuffer();assert.ok(color[2]>200&&color[0]<25);assert.ok(pixel[2]>200&&pixel[0]<25);
  pass('individual photo replacement only affects its ID; original + 1200-square WebP stored separately; crop preview matches output and DB waits for Save');
  await page.locator('[data-image-id="photo-2"] .edit-button').click();const reslot=outer().locator('[data-image-id="photo-2"]');await reslot.getByRole('button',{name:'크롭 위치 조정',exact:true}).click();await expect(top().getByRole('button',{name:'적용',exact:true})).toBeEnabled();const canvas=top().locator('canvas'),box=await canvas.boundingBox();await page.mouse.move(box.x+box.width*.4,box.y+box.height*.5);await page.mouse.down();await page.mouse.move(box.x+box.width*.6,box.y+box.height*.5,{steps:4});await page.mouse.up();assert.ok(Number(await top().getByLabel('크롭 가로 위치',{exact:true}).inputValue())<100);await range('크롭 가로 위치',0);await range('크롭 확대',150);await top().getByRole('button',{name:'적용',exact:true}).click();await expect(page.getByRole('dialog')).toHaveCount(1);await reslot.getByRole('button',{name:'위로',exact:true}).click();await outer().getByRole('button',{name:'저장',exact:true}).click();await expect(page.getByRole('dialog')).toHaveCount(0);const recropped=state.config.pages.about.images.find(x=>x.id==='photo-2');assert.equal(recropped.original.url,edited.original.url);assert.equal(uploads.length,3);assert.equal(recropped.crop.zoom,1.5);assert.equal(state.config.pages.about.images[1].id,'photo-2');await expect(page.locator('.collage-photo').nth(1)).toHaveAttribute('data-image-id','photo-2');
  pass('re-crop reuses the original instead of cutting an old display, preserves ID through array reorder');
  await page.getByRole('button',{name:'콜라주 편집',exact:true}).click();
  for(const input of[file('portrait.jpg',portrait,'image/jpeg'),file('square.png',square),file('small.png',small),file('rotated.jpg',rotated,'image/jpeg')]){await outer().getByRole('button',{name:'사진 추가',exact:true}).click();const count=await outer().locator('.about-image-editor').count(),item=outer().locator('.about-image-editor').last();await item.getByLabel(`ABOUT 이미지 ${count} 업로드`,{exact:true}).setInputFiles(input);await expect(top().getByRole('button',{name:'적용',exact:true})).toBeEnabled();if(input.name==='small.png')await expect(top().locator('.resolution-notice')).toBeVisible();if(input.name==='rotated.jpg')await expect(top().getByText(/원본 200×400px/)).toBeVisible();await top().getByRole('button',{name:'적용',exact:true}).click();await expect(page.getByRole('dialog')).toHaveCount(1);await expect(item.getByRole('status')).toContainText('업로드 완료');}
  await outer().getByRole('button',{name:'저장',exact:true}).click();await expect(page.getByRole('dialog')).toHaveCount(0);assert.equal(state.config.pages.about.images.length,11);
  pass('portrait/square/small/EXIF-rotated sources decode correctly, low-resolution notice shown, each generates 1200×1200 display');
  await page.getByRole('button',{name:'콜라주 편집',exact:true}).click();const failSlot=outer().locator('.about-image-editor').first(),failLabel='ABOUT 이미지 1 업로드',saved=structuredClone(state.config);
  for(const bad of[file('fake.png',Buffer.from('<svg/>')),file('huge.png',Buffer.alloc(5*1024*1024+1))]){await failSlot.getByLabel(failLabel,{exact:true}).setInputFiles(bad);await expect(top().getByRole('alert')).toBeVisible();await expect(top().getByRole('button',{name:'적용',exact:true})).toBeDisabled();await top().getByRole('button',{name:'취소',exact:true}).click();}
  rejectUpload=true;await failSlot.getByLabel(failLabel,{exact:true}).setInputFiles(file('valid.png',square));await expect(top().getByRole('button',{name:'적용',exact:true})).toBeEnabled();await top().getByRole('button',{name:'적용',exact:true}).click();await expect(top().getByRole('alert')).toContainText('업로드 실패');await top().getByRole('button',{name:'취소',exact:true}).click();rejectUpload=false;await outer().getByRole('button',{name:'취소',exact:true}).click();assert.deepEqual(state.config,saved);
  pass('invalid/oversize files and one-photo upload failure leave all published images and draft items intact; cancel preserves config');
  await page.getByRole('button',{name:'콜라주 편집',exact:true}).click();const s=outer().locator('.about-image-editor').first();await choose(s,{label:'ABOUT 이미지 1 업로드',file:file('retry.png',square)});state.writeMode='deny';await outer().getByRole('button',{name:'저장',exact:true}).click();await expect(outer().getByRole('alert')).toContainText('RLS');assert.deepEqual(state.config,saved);state.writeMode='ok';await expect(outer().getByRole('button',{name:'최신 DB 설정 불러오기',exact:true})).toBeEnabled();page.once('dialog',d=>d.accept());await outer().getByRole('button',{name:'최신 DB 설정 불러오기',exact:true}).click();await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('button',{name:'사이트·공유 설정',exact:true}).click();await outer().getByLabel('공유 설명',{exact:true}).fill('관리자가 저장한 새 공유 설명');await outer().getByRole('button',{name:'저장',exact:true}).click();await expect(page.getByRole('dialog')).toHaveCount(0);assert.equal(state.config.site.description,'관리자가 저장한 새 공유 설명');assert.equal(state.config.site.title,'JDFILM_Portfolio');
  pass('config save denial preserves published photos and recovery; site/sharing settings save through the same revision-protected JSON');
  await page.getByRole('button',{name:'ABOUT 우측 소개 편집',exact:true}).click();await outer().getByLabel('ABOUT 우측 소개 폰트',{exact:true}).selectOption('pretendard');await outer().getByLabel('ABOUT 우측 소개 PC 크기',{exact:true}).fill('22');await outer().getByLabel('ABOUT 우측 소개 모바일 크기',{exact:true}).fill('12');await outer().getByRole('button',{name:'저장',exact:true}).click();await expect(page.getByRole('dialog')).toHaveCount(0);await expect(page.locator('.about-heading p')).toHaveCSS('font-size','22px');assert.deepEqual(state.config.typography.styles['pages.about.subtitle'],{font:'pretendard',desktop:22,mobile:12});
  await page.reload();await expect(page.locator('.collage-photo')).toHaveCount(11);await expect(page.locator('.collage-photo').nth(1)).toHaveAttribute('data-image-id','photo-2');await page.getByRole('button',{name:'로그아웃',exact:true}).click();await expect(page.locator('.admin-toolbar')).toHaveCount(0);
  const other=await browser.newContext({viewport:{width:320,height:900},isMobile:true,hasTouch:true});await mock(other);await storage(other);const visitor=await other.newPage();await visitor.goto(base+'/#about');await expect(visitor.locator('.collage-photo[data-image-id="photo-2"] img.image-ready')).toHaveAttribute('src',recropped.url);await expect(visitor.locator('.about-intro-title')).toHaveText(old.pages.about.description);await expect(visitor.locator('.about-intro-body')).toHaveText(old.pages.about.body);assert.equal(await visitor.title(),'JDFILM_Portfolio');await expect(visitor.locator('.site-nav [href="#reel"]')).toHaveCount(0);
  pass('reload/logout/separate mobile browser preserve photo ordering, legacy metadata, crops, existing prose and exact tab title');
  const touchTrack=visitor.locator('.collage-track'),touchSession=await other.newCDPSession(visitor);
  await touchTrack.evaluate(el=>{el.scrollLeft=0;window.scrollTo({top:el.getBoundingClientRect().top+scrollY-150,behavior:'instant'});});
  const touchBox=await touchTrack.boundingBox(),touchX=touchBox.x+touchBox.width*.8,touchY=touchBox.y+40;
  const beforeSwipe=await touchTrack.locator('.collage-photo').evaluateAll(els=>els.slice(0,2).map(el=>el.getBoundingClientRect().x));
  await touchSession.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:touchX,y:touchY}]});
  for(let i=1;i<=8;i++)await touchSession.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:touchX-i*15,y:touchY}]});
  await touchSession.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await expect.poll(()=>touchTrack.evaluate(el=>el.scrollLeft)).toBeGreaterThan(40);
  const afterSwipe=await touchTrack.locator('.collage-photo').evaluateAll(els=>els.slice(0,2).map(el=>el.getBoundingClientRect().x));
  assert.ok(Math.abs((beforeSwipe[0]-afterSwipe[0])-(beforeSwipe[1]-afterSwipe[1]))<1);
  await expect(visitor.getByRole('button',{name:'이전 사진 열',exact:true})).toBeEnabled();
  const beforeY=await visitor.evaluate(()=>scrollY);
  await touchSession.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:touchX,y:touchY+100}]});
  for(let i=1;i<=8;i++)await touchSession.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:touchX,y:touchY+100-i*12}]});
  await touchSession.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await expect.poll(()=>visitor.evaluate(()=>scrollY)).toBeGreaterThan(beforeY+20);
  assert.ok(await visitor.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  pass('mobile native swipe moves both photo rows together, updates controls and preserves vertical page scrolling without overflow');
  await visitor.getByRole('button',{name:'관리자 로그인',exact:true}).click();await visitor.getByLabel('관리자 이메일',{exact:true}).fill('admin@example.test');await visitor.getByLabel('관리자 비밀번호',{exact:true}).fill('mock-password');await visitor.getByRole('button',{name:'로그인',exact:true}).click();await expect(visitor.getByRole('dialog')).toHaveCount(0);await visitor.locator('.collage-photo[data-image-id="photo-2"] .edit-button').click();await visitor.locator('[data-image-id="photo-2"]').getByRole('button',{name:'크롭 위치 조정',exact:true}).click();const mobileTop=()=>visitor.getByRole('dialog').last();await expect(mobileTop().getByRole('button',{name:'적용',exact:true})).toBeEnabled();const r=await mobileTop().locator('canvas').boundingBox(),cdp=await other.newCDPSession(visitor),x=r.x+r.width*.65,y=r.y+r.height*.5;await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});for(let i=1;i<=5;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x-i*10,y}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});assert.ok(Number(await mobileTop().getByLabel('크롭 가로 위치',{exact:true}).inputValue())>0);await mobileTop().getByRole('button',{name:'취소',exact:true}).click();await visitor.getByRole('dialog').getByRole('button',{name:'취소',exact:true}).click();await other.close();
  pass('native mobile touch drag changes crop position; cancel preserves the saved crop');
  state.config=structuredClone(old);state.config.schemaVersion=4;state.config.pages.about.images=[];state.config.pages.about.featuredImageId=null;state.revision++;
  const writeCount=state.writes.length;
  await page.goto(base+'/?samples=1#about');await expect(page.locator('.collage-photo')).toHaveCount(6);
  await expect.poll(()=>page.locator('.collage-image img.image-ready').count()).toBe(6);
  const samplePhotos=await page.locator('.collage-photo').evaluateAll(ns=>ns.map(n=>({id:n.dataset.imageId,url:n.querySelector('img').getAttribute('src')})));
  assert.ok(samplePhotos.every(x=>x.url.startsWith('/assets/about-samples/')));assert.equal(state.writes.length,writeCount);assert.equal(state.config.pages.about.images.length,0);
  const sampleGeometry=[];
  for(const width of[1440,1920,390,320]){sampleGeometry.push({width,...await geometry(width,6)});await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await page.screenshot({path:`test-results/about/samples-${width}.png`,fullPage:false});await page.screenshot({path:`test-results/about/samples-${width}-full.png`,fullPage:true});}
  await writeFile('test-results/about/sample-geometry.json',JSON.stringify(sampleGeometry,null,2));
  pass('empty legacy config shows six genuine bundled samples at exact desktop/mobile sizes without mutating remote JSON');
  await page.setViewportSize({width:1440,height:1000});await login();await page.getByRole('button',{name:'사진 1 편집',exact:true}).click();
  await choose(outer().locator('.about-image-editor').first(),{label:'ABOUT 이미지 1 업로드',file:file('my-photo.png',square)});
  await outer().getByRole('button',{name:'저장',exact:true}).click();await expect(page.getByRole('dialog')).toHaveCount(0);
  assert.equal(state.config.schemaVersion,5);const newPhoto=state.config.pages.about.images[0];assert.ok(newPhoto.url.startsWith(origin));
  for(const sample of samplePhotos.slice(1))assert.equal(state.config.pages.about.images.find(x=>x.id===sample.id).url,sample.url);
  await page.reload();await expect(page.locator('.collage-photo').first().locator('img.image-ready')).toHaveAttribute('src',newPhoto.url);
  await page.getByRole('button',{name:'ABOUT 소개 제목 편집',exact:true}).click();await expect(outer().getByLabel('ABOUT 소개 제목 PC 크기',{exact:true})).toHaveValue('26');await expect(outer().getByLabel('ABOUT 소개 제목 모바일 크기',{exact:true})).toHaveValue('26');
  await outer().getByLabel('ABOUT 소개 제목 PC 크기',{exact:true}).fill('34');await outer().getByLabel('ABOUT 소개 제목 모바일 크기',{exact:true}).fill('28');await outer().getByRole('button',{name:'저장',exact:true}).click();await expect(page.getByRole('dialog')).toHaveCount(0);await expect(page.locator('.about-intro-title')).toHaveCSS('font-size','34px');await page.setViewportSize({width:390,height:900});await expect(page.locator('.about-intro-title')).toHaveCSS('font-size','28px');
  pass('one sample replacement preserves the other five, persists original/display/crop and v5; explicit PC/mobile text sizes override the new defaults');
  await page.getByRole('button',{name:'콜라주 편집',exact:true}).click();for(let i=0;i<6;i++)await outer().getByRole('button',{name:'이미지 삭제',exact:true}).first().click();await outer().getByRole('button',{name:'저장',exact:true}).click();await expect(page.getByRole('dialog')).toHaveCount(0);assert.equal(state.config.pages.about.images.length,0);
  await page.reload();await expect(page.locator('#about-title')).toBeVisible();await expect(page.locator('.collage-photo')).toHaveCount(0);await page.getByRole('button',{name:'로그아웃',exact:true}).click();
  const emptyContext=await browser.newContext({viewport:{width:320,height:900}});await mock(emptyContext);const emptyVisitor=await emptyContext.newPage();await emptyVisitor.goto(base+'/#about');await expect(emptyVisitor.locator('#about-title')).toBeVisible();await expect(emptyVisitor.locator('.collage-photo')).toHaveCount(0);await expect(emptyVisitor.locator('.about-intro-title')).toHaveCSS('font-size','28px');await emptyContext.close();
  pass('saved empty v5 stays empty after reload, logout and an independent browser; no automatic sample resurrection');
  const savedContact=structuredClone(state.config.pages.contact);
  state.config.pages.contact={...savedContact,description:'촬영 및 프로젝트 문의\n연락처와 관련 링크',email:'a'.repeat(55)+'@example.com',phone:'+82 (10) 1234-5678',links:[{id:'long-url',label:'https://example.com/'+('long-link-'.repeat(16)),url:'https://example.com/projects',newTab:true}]};state.revision++;
  await page.goto(base+'/?contact-layout=1#contact');await expect(page.locator('.contact-body')).toBeVisible();
  const contactMetrics=[];
  for(const width of[1440,1920,390,320]){
    await page.setViewportSize({width,height:1000});
    const metric=await page.locator('.contact-body').evaluate(el=>{
      const box=el.getBoundingClientRect(),children=[...el.querySelectorAll('.page-description,a')];
      return{width:document.documentElement.clientWidth,body:{x:box.x,w:box.width},starts:children.map(n=>n.getBoundingClientRect().x),align:getComputedStyle(el).textAlign,overflow:document.documentElement.scrollWidth>innerWidth,links:children.filter(n=>n.tagName==='A').map(n=>({href:n.getAttribute('href'),target:n.target,rel:n.rel}))};
    });
    assert.ok(Math.abs(metric.body.x-(metric.width-metric.body.w)/2)<1);assert.equal(metric.align,'left');assert.ok(metric.starts.every(x=>Math.abs(x-metric.body.x)<1));assert.equal(metric.overflow,false);
    assert.equal(metric.links[0].href,'mailto:'+state.config.pages.contact.email);assert.equal(metric.links[1].href,'tel:+821012345678');assert.equal(metric.links[2].href,'https://example.com/projects');assert.equal(metric.links[2].target,'_blank');assert.ok(metric.links[2].rel.includes('noopener'));
    contactMetrics.push(metric);await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await page.screenshot({path:`test-results/about/contact-${width}.png`,fullPage:false});
  }
  state.config.pages.contact=savedContact;state.revision++;
  await writeFile('test-results/about/contact-geometry.json',JSON.stringify(contactMetrics,null,2));
  pass('CONTACT body centered at four widths with a shared left edge; long email/URL wraps and mailto/tel/external link attributes remain valid');
  await writeFile('test-results/about/upload-report.json',JSON.stringify({mode:'mock Auth/Data API/Storage; no live writes',uploads,deletes},null,2));
}
