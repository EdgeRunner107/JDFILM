import{test}from'node:test';
import assert from'node:assert/strict';
import{readFile}from'node:fs/promises';
import{parseConfig,exportConfig}from'../src/lib/config-storage.ts';
import{configSchema}from'../src/lib/config-schema.ts';
import{cropRect,orderedAboutImages}from'../src/lib/about-images.ts';
import{buildMetadata}from'../src/lib/site-metadata.ts';
import {aboutSamples} from '../src/lib/about-samples.ts';
import{SITE_TITLE,SITE_URL}from'../src/lib/site-identity.ts';
import sample from'./fixtures/sample-site-config.json';
import {metadataConfig} from'../src/lib/server-metadata.ts';

test('v3 migration preserves existing ABOUT prose/photo IDs/order and gives legacy CSS crop + original compatibility',()=>{
  const old={...structuredClone(sample),schemaVersion:3,pages:{...structuredClone(sample.pages),about:{...sample.pages.about,description:'기존 소개 제목',body:'기존 본문',images:[{id:'photo-a',url:'https://example.test/a.png',alt:'원본',caption:'설명'}]}}};
  const before=structuredClone(old),c=parseConfig(old);assert.deepEqual(old,before);assert.equal(c.schemaVersion,5);assert.equal(c.site.title,SITE_TITLE);assert.equal(c.site.brand,old.site.brand);assert.equal(c.pages.work.title,old.pages.work.title);assert.equal(c.pages.about.description,'기존 소개 제목');assert.equal(c.pages.about.body,'기존 본문');assert.equal(c.pages.about.images[0].id,'photo-a');assert.equal(c.pages.about.images[0].url,old.pages.about.images[0].url);assert.equal(c.pages.about.images[0].original,null);assert.deepEqual(c.pages.about.images[0].crop,{x:.5,y:.5,zoom:1});assert.equal(c.pages.about.featuredImageId,'photo-a');
  assert.deepEqual(parseConfig(JSON.parse(exportConfig(c))),c);
});
test('v4 custom sharing values and individual title sizes survive reads and exports',()=>{
  const c=parseConfig(sample);c.site.title='관리자 지정 제목';c.site.description='수정한 공유 설명';c.typography.styles['videos.last-swell.title']={desktop:22,mobile:17};
  const next=parseConfig(JSON.parse(exportConfig(c)));assert.equal(next.site.title,c.site.title);assert.deepEqual(next.typography.styles,c.typography.styles);
});
test('cover crop geometry uses one square source region with no stretching or bars',()=>{
  assert.deepEqual(cropRect(2400,1200,{x:.5,y:.5,zoom:1}),{sx:600,sy:0,side:1200});
  assert.deepEqual(cropRect(1200,2400,{x:.5,y:.5,zoom:1}),{sx:0,sy:600,side:1200});
  assert.deepEqual(cropRect(1800,1800,{x:.5,y:.5,zoom:1}),{sx:0,sy:0,side:1800});
  assert.deepEqual(cropRect(2400,1200,{x:1,y:0,zoom:2}),{sx:1800,sy:0,side:600});
});
test('photo references include source/display URLs paths sizes and crop and reject invalid crops or mismatched display',()=>{
  const c=parseConfig(sample);c.pages.about.images=[{id:'photo-a',url:'https://example.test/display.webp',alt:'사진',caption:'',original:{url:'https://example.test/original.jpg',path:'uid/original.jpg',width:2400,height:1600,mime:'image/jpeg'},display:{url:'https://example.test/display.webp',path:'uid/display.webp',width:1200,height:1200,mime:'image/webp'},crop:{x:.3,y:.7,zoom:1.8}}];c.pages.about.featuredImageId='photo-a';
  assert.deepEqual(parseConfig(JSON.parse(exportConfig(c))).pages.about,c.pages.about);
  c.pages.about.images[0].crop.x=2;assert.equal(configSchema.safeParse(c).success,false);c.pages.about.images[0].crop.x=.5;c.pages.about.images[0].display!.width=900;assert.equal(configSchema.safeParse(c).success,false);
});
test('saved array order wins over legacy featured metadata without duplicate placeholders',()=>{
  const c=parseConfig(sample),photo=(id:string)=>({id,url:`https://example.test/${id}.png`,alt:'',caption:'',original:null,display:null,crop:{x:.5,y:.5,zoom:1}});
  c.pages.about.images=[photo('a'),photo('b'),photo('c')];assert.deepEqual(orderedAboutImages([...c.pages.about.images].reverse()).map(x=>x.id),['c','b','a']);assert.deepEqual(orderedAboutImages([]),[]);
});
test('gallery hint defaults preserve saved text, blank values and typography through JSON round trips',()=>{
  const c=parseConfig(sample);assert.equal(c.pages.about.dragLabel,'DRAG TO EXPLORE ↔');assert.equal(c.pages.about.swipeLabel,'SWIPE TO EXPLORE ↔');
  c.pages.about.dragLabel='가로로 드래그하세요 ↔';c.pages.about.swipeLabel='';c.typography.styles['pages.about.dragLabel']={font:'serif',desktop:18,mobile:12};
  const next=parseConfig(JSON.parse(exportConfig(c)));assert.equal(next.pages.about.dragLabel,c.pages.about.dragLabel);assert.equal(next.pages.about.swipeLabel,'');assert.deepEqual(next.typography,c.typography);
});
test('metadata uses absolute verified HTTPS URLs, one absolute title and large Twitter image',()=>{
  const c=parseConfig(sample),m=buildMetadata(c);assert.deepEqual(m.title,{absolute:'JDFILM_Portfolio'});assert.equal(String(m.metadataBase),new URL(SITE_URL).href);assert.equal(m.openGraph?.url,SITE_URL);assert.equal(m.openGraph?.title,SITE_TITLE);assert.equal((m.twitter as {card:string}).card,'summary_large_image');assert.ok(JSON.stringify(m).includes(`${SITE_URL}/assets/jdfilm-share.png`));assert.ok(!JSON.stringify(m).includes('localhost'));assert.ok(!JSON.stringify(m).includes('FRAME — Film Portfolio'));
  c.site.shareImage.url='blob:temporary';assert.equal(configSchema.safeParse(c).success,false);c.site.shareImage.url='/assets/jdfilm-share.png';c.site.url='http://localhost:3000';assert.equal(configSchema.safeParse(c).success,false);
});
test('bundled share image is a real PNG of exactly 1200 by 630 pixels',async()=>{
  const b=await readFile('public/assets/jdfilm-share.png');assert.equal(b.subarray(1,4).toString(),'PNG');assert.equal(b.readUInt32BE(16),1200);assert.equal(b.readUInt32BE(20),630);
});
test('server metadata reads fresh public config without session/write/cache across requests and honors later saved sharing edits',async()=>{
  const oldFetch=globalThis.fetch,oldUrl=process.env.NEXT_PUBLIC_SUPABASE_URL,oldKey=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,c=parseConfig(sample);let reads=0;
  process.env.NEXT_PUBLIC_SUPABASE_URL='https://metadata-test.supabase.co';process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY='public-test-only';
  globalThis.fetch=async(_input,init)=>{assert.equal(init?.method??'GET','GET');assert.equal(init?.cache,'no-store');reads++;return new Response(JSON.stringify([{id:'main',config:c,admin_user_id:null,revision:reads,updated_at:'2026-11-30T00:00:00Z'}]),{headers:{'content-type':'application/json'}});};
  try{assert.equal((await metadataConfig()).site.title,'JDFILM_Portfolio');c.site.title='새로 저장한 사이트 제목';c.site.description='새로 저장한 공유 설명';const updated=await metadataConfig();assert.equal(updated.site.title,c.site.title);assert.equal(updated.site.description,c.site.description);assert.equal(reads,2);}finally{globalThis.fetch=oldFetch;if(oldUrl===undefined)delete process.env.NEXT_PUBLIC_SUPABASE_URL;else process.env.NEXT_PUBLIC_SUPABASE_URL=oldUrl;if(oldKey===undefined)delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;else process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=oldKey;}
});


test('v5 initializes only older empty ABOUT photos, preserves other content, and does not resurrect deleted samples',()=>{
  const empty={...parseConfig(sample),schemaVersion:4};empty.pages.about.images=[];empty.pages.about.featuredImageId=null;
  empty.typography.styles['pages.about.description']={font:'serif',desktop:35,mobile:29};
  const before=structuredClone(empty),initialized=parseConfig(empty);
  assert.deepEqual(empty,before);assert.equal(initialized.schemaVersion,5);assert.deepEqual(initialized.pages.about.images,aboutSamples());
  assert.deepEqual(initialized.videos,empty.videos);assert.deepEqual(initialized.sections,empty.sections);assert.equal(initialized.pages.about.body,empty.pages.about.body);assert.deepEqual(initialized.typography,empty.typography);assert.deepEqual(initialized.site,empty.site);
  initialized.pages.about.images=[];initialized.pages.about.featuredImageId=null;
  assert.deepEqual(parseConfig(JSON.parse(exportConfig(initialized))).pages.about.images,[]);
});
test('existing uploaded photos always win; independent sample replacement survives repeated reads and JSON export',()=>{
  const c=parseConfig(sample);
  const uploaded={id:'user-photo',url:'https://example.test/upload.webp',alt:'직접 올린 사진',caption:'',original:null,display:null,crop:{x:.5,y:.5,zoom:1}};
  c.pages.about.images=[uploaded];c.pages.about.featuredImageId=uploaded.id;
  assert.deepEqual(parseConfig({...c,schemaVersion:4}).pages.about.images,[uploaded]);
  c.pages.about.images=aboutSamples();c.pages.about.featuredImageId=c.pages.about.images[0].id;
  const original=structuredClone(c.pages.about.images);c.pages.about.images[2]={...original[2],url:uploaded.url,alt:uploaded.alt};
  const next=parseConfig(JSON.parse(exportConfig(c)));assert.deepEqual(next.pages.about.images[2],c.pages.about.images[2]);
  assert.deepEqual(next.pages.about.images.filter((_,i)=>i!==2),original.filter((_,i)=>i!==2));
  for(const url of['blob:temporary','file:///C:/photo.jpg','/assets/../secret','/assets/about-samples/x.webp?bad','javascript:alert(1)']){next.pages.about.images[0].url=url;assert.equal(configSchema.safeParse(next).success,false);}
});
test('all six local stock samples are genuine decodable images with stable independent IDs and documented sources',async()=>{
  const sharp=(await import('sharp')).default,images=aboutSamples();assert.equal(new Set(images.map(x=>x.id)).size,6);
  for(const image of images){const buffer=await readFile(`public${image.url}`),meta=await sharp(buffer).metadata();assert.equal(meta.format,'webp');assert.ok(Math.min(meta.width!,meta.height!)>=1200);assert.ok(buffer.length<5*1024*1024);assert.match(image.alt,/샘플/);}
  const sources=await readFile('public/assets/about-samples/SOURCES.md','utf8');for(const image of images)assert.ok(sources.includes(image.url.split('/').pop()!));assert.ok(sources.includes('https://www.pexels.com/license/'));
});
