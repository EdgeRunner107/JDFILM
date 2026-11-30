import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createClient} from '@supabase/supabase-js';
import {ABOUT_HINT_DEFAULTS} from '../src/lib/about-hints.ts';
import {configSchema,migrateConfig,validateConfig,type SiteConfig} from '../src/lib/config-schema.ts';
import {createSettingsRepository,parseConfig,exportConfig,importConfig} from '../src/lib/config-storage.ts';
import {DEFAULT_CONFIG} from '../src/lib/default-config.ts';
import type {Database} from '../src/lib/supabase-client.ts';
import sample from './fixtures/sample-site-config.json';

const labels={dragLabel:'  드래그 ↔\n두 번째 줄 🎬  ',swipeLabel:'스와이프 →\n한글 & 기호!'};
test('all supported JSON versions accept explicit ABOUT hints or fill only missing fields in memory',()=>{
  for(const schemaVersion of [1,2,3,4,5])for(const missing of [[],['dragLabel'],['swipeLabel'],['dragLabel','swipeLabel']]){
    const raw={...structuredClone(sample),schemaVersion} as unknown as SiteConfig;
    Object.assign(raw.pages.about,labels);for(const key of missing)delete (raw.pages.about as unknown as Record<string,unknown>)[key];
    const before=structuredClone(raw),normalized=migrateConfig(raw) as SiteConfig,parsed=parseConfig(raw);
    for(const key of ['dragLabel','swipeLabel'] as const){const expected=missing.includes(key)?ABOUT_HINT_DEFAULTS[key]:labels[key];assert.equal(normalized.pages.about[key],expected);assert.equal(parsed.pages.about[key],expected);}
    assert.deepEqual(raw,before);assert.equal(parsed.schemaVersion,5);
  }
  assert.equal(DEFAULT_CONFIG.pages.about.dragLabel,ABOUT_HINT_DEFAULTS.dragLabel);assert.equal(DEFAULT_CONFIG.pages.about.swipeLabel,ABOUT_HINT_DEFAULTS.swipeLabel);
});
test('custom whitespace, Korean, symbols, newlines and intentional blank hints survive actual JSON import/export',async()=>{
  for(const hints of [labels,{dragLabel:'',swipeLabel:''}]){
    const c=parseConfig(sample);Object.assign(c.pages.about,hints);c.typography.styles['pages.about.swipeLabel']={font:'serif',desktop:19,mobile:13};
    const json=exportConfig(c),next=await importConfig({size:Buffer.byteLength(json),text:async()=>json});assert.deepEqual(next,c);
  }
});
test('ABOUT hint types and length remain strict instead of coercing or silently discarding fields',()=>{
  for(const key of ['dragLabel','swipeLabel'])for(const bad of [null,false,42,[],{},'x'.repeat(10001)]){
    const c=parseConfig(sample);Object.assign(c.pages.about,{[key]:bad});const issues=validateConfig(c);assert.ok(issues.some(issue=>issue.path===`pages.about.${key}`));
  }
  const c=parseConfig(sample);assert.equal(configSchema.safeParse({...c,pages:{...c.pages,about:{...c.pages.about,unrecognizedHint:'no'}}}).success,false);
  assert.equal(configSchema.safeParse({...c,admin:true}).success,false);assert.equal(configSchema.safeParse({...c,theme:{...c.theme,background:'invalid'}}).success,false);
});
test('SDK load/save/returned response/reload preserve hints and use revision-filtered config-only UPDATE',async()=>{
  let config=parseConfig(sample),revision=120;Object.assign(config.pages.about,labels);
  const requests:{method:string;url:URL;body:Record<string,unknown>|null}[]=[];
  const client=createClient<Database>('https://about-hints.test.supabase.co','public-test-only',{auth:{persistSession:false,autoRefreshToken:false},global:{fetch:async(input,init)=>{
    const method=init?.method??'GET',url=new URL(String(input)),body=init?.body?JSON.parse(String(init.body)):null;requests.push({method,url,body});
    if(method==='PATCH'){assert.equal(url.searchParams.get('revision'),`eq.${revision}`);assert.deepEqual(Object.keys(body),['config']);config=structuredClone(body.config);revision++;}
    const row={id:'main',config,revision,updated_at:'2026-11-30T14:49:39Z',admin_user_id:null};return new Response(JSON.stringify(method==='GET'?[row]:row),{headers:{'Content-Type':'application/json'}});
  }}});
  const repository=createSettingsRepository(client),loaded=await repository.loadConfig();assert.equal(loaded.kind,'ready');assert.deepEqual(requests.map(r=>r.method),['GET']);
  const draft=structuredClone(loaded.config!);draft.pages.about.dragLabel='';const saved=await repository.saveConfig(draft,loaded.revision);assert.deepEqual(saved.config,draft);assert.equal(saved.revision,'121');
  const reloaded=await repository.loadConfig();assert.deepEqual(reloaded.config,draft);assert.deepEqual(requests.map(r=>r.method),['GET','PATCH','GET']);
});
