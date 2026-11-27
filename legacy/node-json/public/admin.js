import { loadConfig, saveConfig, request } from './config-client.js';
import { PAGE_IDS, THEME_LABELS, validateConfig, videoUses } from './config-schema.js';

const clone = c => structuredClone(c);
let saved, draft, active = 'site', saving = false, previewReady = false, timer;
const fieldset = document.querySelector('#editor-fields'), form = document.querySelector('#form-content'), status = document.querySelector('#status'), errorPanel = document.querySelector('#errors'), frame = document.querySelector('#preview');
const tabs = [['site','기본 설정'],['theme','디자인 · 색상'],['navigation','내비게이션'],['work','WORK · 메인 화면'],['about','ABOUT 페이지'],['reel','REEL 페이지'],['contact','CONTACT 페이지'],['videos','영상 관리'],['sections','영상 목록 섹션'],['json','JSON 가져오기 · 내보내기']];
const dirty = () => !!saved && JSON.stringify(saved) !== JSON.stringify(draft);
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
function button(label, fn, cls = '') { const b = el('button', cls, label); b.type = 'button'; b.onclick = fn; return b; }
function valueAt(path) { return path.reduce((o, k) => o?.[k], draft); }
function setAt(path, value) { let target = draft; for (const key of path.slice(0,-1)) target = target[key]; target[path.at(-1)] = value; changed(); }
function field(parent, label, path, options = {}) {
  const wrap = el('label', 'field'), caption = el('span', '', label); let input;
  if (options.choices) {
    input = el('select'); options.choices.forEach(([value, text]) => { const o = el('option', '', text); o.value = value; input.append(o); });
  } else input = el(options.multiline ? 'textarea' : 'input');
  if (input.tagName === 'INPUT') input.type = options.type || 'text';
  input.value = valueAt(path) ?? ''; input.dataset.path = path.join('.'); input.id = `field-${path.join('-')}`; input.setAttribute('aria-label', label);
  input.readOnly = !!options.readonly; if (options.placeholder) input.placeholder = options.placeholder;
  input.addEventListener('input', () => { setAt(path, options.nullable && input.value === '' ? null : input.value); options.onChange?.(input.value); });
  wrap.append(caption, input); if (options.help) wrap.append(el('p', 'help', options.help)); parent.append(wrap); return input;
}
function check(parent, label, path) { const wrap = el('label','check'), input = el('input'); input.type = 'checkbox'; input.checked = valueAt(path); input.dataset.path = path.join('.'); input.onchange = () => setAt(path, input.checked); wrap.append(input, el('span','',label)); parent.append(wrap); }
function heading(text, description) { form.append(el('h2','',text)); if (description) form.append(el('p','description',description)); }
function box(parent, title) { const b = el('div','box'); if (title) b.append(el('h3','',title)); parent.append(b); return b; }
function videoChoices() { return [['','연결 안 함'], ...Object.values(draft.videos).map(v => [v.id, `${v.title}${v.visible ? '' : ' (숨김)'} · ${v.id}`])]; }
function videoSelect(parent, label, path) { return field(parent, label, path, { choices: videoChoices(), nullable: true }); }
function errors(list = [], message = '') {
  errorPanel.replaceChildren(); errorPanel.hidden = !message && !list.length;
  if (message) errorPanel.append(el('p','',message));
  if (list.length) { const ul = el('ul'); list.forEach(e => { const li = el('li'); li.append(button(`${e.path}: ${e.message}`, () => {
    const p = e.path.replace(/\[(\d+)\]/g, '.$1'), area = p.startsWith('pages.') ? p.split('.')[1] : p.split('.')[0];
    if (tabs.some(([id]) => id === area)) { active = area; render(); }
    [...form.querySelectorAll('[data-path]')].find(n => n.dataset.path === p)?.focus();
  })); ul.append(li); }); errorPanel.append(ul); }
}
function showState(message, state) { status.textContent = message; status.dataset.state = state; }
function updateState() {
  if (saving) return;
  showState(dirty() ? '저장하지 않은 변경사항이 있습니다.' : '저장된 설정과 동일합니다.', dirty() ? 'dirty' : 'saved');
  document.querySelector('#save').disabled = !draft || !dirty(); document.querySelector('#cancel').disabled = !dirty();
  if (saved) document.querySelector('#saved-info').textContent = `저장 버전 ${saved.revision} · ${new Date(saved.updatedAt).toLocaleString('ko-KR')}`;
}
function sendPreview() { if (previewReady && draft && !validateConfig(draft).length) frame.contentWindow.postMessage({ type: 'frame-preview', config: draft }, location.origin); }
function changed() { updateState(); clearTimeout(timer); timer = setTimeout(() => { const list = validateConfig(draft); errors(list, list.length ? '입력 오류를 수정하면 미리보기가 갱신됩니다. 마지막 정상 미리보기를 표시합니다.' : ''); if (!list.length) sendPreview(); }, 180); }
function structural() { render(); changed(); }
function reorder(items, index, direction, ordered = false) {
  const next = index + direction; if (next < 0 || next >= items.length) return;
  [items[index],items[next]] = [items[next],items[index]]; if (ordered) items.forEach((x,i) => { x.order = i; }); structural();
}
function moves(parent, items, i, ordered = false) {
  const group = el('div','row-actions'), up = button('위로',()=>reorder(items,i,-1,ordered)), down = button('아래로',()=>reorder(items,i,1,ordered));
  up.disabled = i === 0; down.disabled = i === items.length - 1; group.append(up, down); parent.append(group); return group;
}
function uniqueId(prefix, existing) { let id; do { id = `${prefix}-${crypto.randomUUID().slice(0,8)}`; } while (existing.includes(id)); return id; }

function renderSite() {
  heading('기본 설정','브랜드와 브라우저 탭, 공통 영상 플레이어 문구를 관리합니다.');
  field(form,'브라우저 탭 제목',['site','title']); field(form,'브랜드 텍스트',['site','brand']);
  field(form,'브랜드 클릭 시 이동',['site','brandPage'],{choices:PAGE_IDS.map(p=>[p,p.toUpperCase()])}); field(form,'드래그 · 스와이프 안내',['site','dragLabel']);
  form.append(el('hr')); form.append(el('h3','','영상 플레이어'));
  check(form,'모달에서 자동재생 시도 (브라우저에서 제한될 수 있습니다)',['player','autoplay']);
  field(form,'재생 도움말',['player','unavailableMessage'],{multiline:true}); field(form,'원본 영상 링크 문구',['player','sourceLabel']);
}
function renderTheme() {
  heading('디자인 · 색상','색상 선택기 또는 6자리 HEX 값을 입력하세요. 관리자 화면의 색상은 유지됩니다.');
  Object.entries(THEME_LABELS).forEach(([key,label]) => {
    const wrap = el('div','field'); wrap.append(el('span','',label)); const row = el('div','color-row'), picker = el('input'), hex = el('input'); picker.type='color'; picker.value=/^#[\da-f]{6}$/i.test(draft.theme[key]) ? draft.theme[key] : '#000000'; picker.setAttribute('aria-label',`${label} 선택`); hex.value=draft.theme[key]; hex.setAttribute('aria-label',`${label} HEX`); hex.dataset.path=`theme.${key}`; hex.maxLength=7;
    picker.oninput=()=>{ hex.value=picker.value; draft.theme[key]=picker.value; changed(); }; hex.oninput=()=>{ draft.theme[key]=hex.value; if(/^#[\da-f]{6}$/i.test(hex.value)) picker.value=hex.value; changed(); };
    row.append(picker,hex); wrap.append(row); form.append(wrap);
  });
}
function renderNavigation() {
  heading('내비게이션','표시 이름을 바꿔도 내부 페이지 ID와 영상 연결은 유지됩니다.');
  draft.navigation.forEach((n,i)=>{
    const b=box(form,n.label); field(b,'고유 ID',['navigation',i,'id'],{readonly:true}); field(b,'메뉴 이름',['navigation',i,'label']);
    field(b,'연결 유형',['navigation',i,'type'],{choices:[['internal','내부 페이지'],['external','외부 URL']],onChange:type=>{n.target=type==='internal'?'work':'';structural();}});
    field(b,n.type==='internal'?'내부 페이지':'외부 URL',['navigation',i,'target'],n.type==='internal'?{choices:PAGE_IDS.map(p=>[p,p.toUpperCase()])}:{placeholder:'https://…'});
    check(b,'메뉴 표시',['navigation',i,'visible']); if(n.type==='external')check(b,'새 창에서 열기',['navigation',i,'newTab']);
    const group=moves(b,draft.navigation,i,true);group.append(button('메뉴 삭제',()=>{draft.navigation.splice(i,1);structural();},'danger'));
  });
  form.append(button('메뉴 추가',()=>{draft.navigation.push({id:uniqueId('nav',draft.navigation.map(n=>n.id)),label:'새 메뉴',type:'internal',target:'work',order:draft.navigation.length,visible:true,newTab:false});structural();}));
}
function pageFields(id) { field(form,'페이지 제목',['pages',id,'title']); field(form,'페이지 설명',['pages',id,'description'],{multiline:true}); }
function renderWork() {
  heading('WORK · 메인 화면','대표 영상 1개와 작은 카드 4개를 연결합니다. 연결하지 않은 슬롯은 숨겨집니다.'); pageFields('work');
  field(form,'왼쪽 소개 문구',['pages','work','introLeft'],{multiline:true}); field(form,'오른쪽 소개 문구',['pages','work','introRight'],{multiline:true});
  check(form,'메인 영상 그리드 표시',['pages','work','grid','visible']); videoSelect(form,'큰 대표 영상',['pages','work','grid','featured']);
  draft.pages.work.grid.small.forEach((_,i)=>{const b=box(form,`작은 카드 ${i+1}`);videoSelect(b,'연결할 영상',['pages','work','grid','small',i]);moves(b,draft.pages.work.grid.small,i);});
}
function renderAbout() { heading('ABOUT 페이지','직접 입력한 소개와 프로필 이미지만 표시합니다.');pageFields('about');field(form,'소개 본문',['pages','about','body'],{multiline:true});field(form,'프로필 이미지 URL',['pages','about','image']);field(form,'프로필 이미지 대체 텍스트',['pages','about','imageAlt']); }
function renderReel() { heading('REEL 페이지','영상 관리에 등록한 작품을 쇼릴로 연결하세요.');pageFields('reel');videoSelect(form,'쇼릴 영상',['pages','reel','videoId']);field(form,'쇼릴 전용 썸네일 URL',['pages','reel','thumbnail'],{help:'비워 두면 연결한 영상의 썸네일을 사용합니다.'}); }
function renderContact() {
  heading('CONTACT 페이지','비어 있는 이메일과 연락처는 방문자 화면에서 숨겨집니다.');pageFields('contact');field(form,'이메일',['pages','contact','email']);field(form,'연락처',['pages','contact','phone']);
  draft.pages.contact.links.forEach((_,i)=>{const b=box(form,`외부 링크 ${i+1}`);field(b,'링크 이름',['pages','contact','links',i,'label']);field(b,'외부 URL',['pages','contact','links',i,'url']);check(b,'새 창에서 열기',['pages','contact','links',i,'newTab']);const group=moves(b,draft.pages.contact.links,i);group.append(button('링크 삭제',()=>{draft.pages.contact.links.splice(i,1);structural();},'danger'));});
  form.append(button('외부 링크 추가',()=>{draft.pages.contact.links.push({label:'새 링크',url:'',newTab:true});structural();}));
}
let selectedVideo;
function renderVideos() {
  heading('영상 관리','하나의 영상 정보를 수정하면 같은 ID를 사용하는 모든 카드와 모달에 반영됩니다.');
  const ids=Object.keys(draft.videos);if(!ids.includes(selectedVideo))selectedVideo=ids[0];
  const picker=el('select');picker.setAttribute('aria-label','편집할 영상');ids.forEach(id=>{const o=el('option','',`${draft.videos[id].title} · ${id}`);o.value=id;picker.append(o);});picker.value=selectedVideo||'';picker.onchange=()=>{selectedVideo=picker.value;render();};form.append(picker);
  const actions=el('div','row-actions');actions.style.margin='16px 0';actions.append(button('영상 추가',()=>{const id=uniqueId('video',ids);draft.videos[id]={id,title:'새 영상',description:'',category:'',year:'',duration:'',thumbnail:'',alt:'',type:'direct',url:'',visible:true};selectedVideo=id;structural();}));form.append(actions);
  if(!selectedVideo){form.append(el('p','empty','등록된 영상이 없습니다.'));return;}
  const v=draft.videos[selectedVideo],base=['videos',selectedVideo],uses=videoUses(draft,selectedVideo);
  form.append(el('p','used-in',uses.length?`사용 위치: ${uses.join(' / ')}`:'사용 중인 위치가 없습니다.'));
  field(form,'고유 ID (변경 불가)',[...base,'id'],{readonly:true});field(form,'영상 제목',[...base,'title']);field(form,'설명 · 모달 본문',[...base,'description'],{multiline:true});field(form,'카테고리',[...base,'category']);field(form,'제작 연도',[...base,'year'],{placeholder:'2024'});field(form,'표시용 재생시간',[...base,'duration'],{placeholder:'04:27'});field(form,'썸네일 URL',[...base,'thumbnail'],{help:'텍스트가 없는 이미지를 사용하세요. 비워 두면 YouTube 기본 썸네일을 사용합니다.'});field(form,'썸네일 대체 텍스트',[...base,'alt']);
  field(form,'영상 유형',[...base,'type'],{choices:[['direct','일반 영상 URL (MP4 등)'],['youtube','YouTube']]});field(form,'영상 주소',[...base,'url'],{help:'YouTube: watch, youtu.be, Shorts, embed 주소 지원. 일반 영상: 직접 재생 가능한 HTTP(S) 주소. 업로드 기능은 제공하지 않습니다.'});check(form,'영상 표시',[...base,'visible']);
  form.append(button('영상 삭제',()=>{
    if(uses.length){errors([],`이 영상을 삭제하려면 먼저 연결을 해제하세요. 사용 위치: ${uses.join(' / ')}`);return;}
    if(!confirm(`“${v.title}” 영상을 초안에서 삭제할까요?`))return;delete draft.videos[selectedVideo];selectedVideo=null;structural();
  },'danger'));
}
function renderSections() {
  heading('영상 목록 섹션','각 섹션과 영상의 순서는 위로 · 아래로 버튼으로 변경합니다. 영상 연결은 같은 ID를 참조합니다.');
  draft.sections.forEach((s,i)=>{
    const b=box(form,s.title);field(b,'섹션 ID (변경 불가)',['sections',i,'id'],{readonly:true});field(b,'섹션 제목',['sections',i,'title']);check(b,'섹션 표시',['sections',i,'visible']);
    const group=moves(b,draft.sections,i,true);group.append(button('섹션 삭제',()=>{if(confirm(`“${s.title}” 섹션을 초안에서 삭제할까요?`)){draft.sections.splice(i,1);structural();}},'danger'));
    s.videoIds.forEach((id,j)=>{const row=el('div','reference-item');row.append(el('span','',`${draft.videos[id]?.title||id} · ${id}`));const a=moves(row,s.videoIds,j);a.append(button('연결 해제',()=>{s.videoIds.splice(j,1);structural();}));b.append(row);});
    const picker=el('select');picker.setAttribute('aria-label',`${s.title}에 연결할 영상`);const none=el('option','','연결할 영상 선택');none.value='';picker.append(none);
    Object.values(draft.videos).filter(v=>!s.videoIds.includes(v.id)).forEach(v=>{const o=el('option','',`${v.title} · ${v.id}`);o.value=v.id;picker.append(o);});b.append(picker);
    b.append(button('영상 연결',()=>{if(picker.value){s.videoIds.push(picker.value);structural();}}));
  });
  form.append(button('섹션 추가',()=>{draft.sections.push({id:uniqueId('section',draft.sections.map(s=>s.id)),title:'MORE FILMS / NEW',visible:true,order:draft.sections.length,videoIds:[]});structural();}));
}
function download(config,name) {const blob=new Blob([JSON.stringify(config,null,2)+'\n'],{type:'application/json'}),url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function renderJson() {
  heading('JSON 가져오기 · 내보내기','가져온 파일은 초안에만 반영됩니다. 구조와 URL, 색상, 영상 연결을 검증한 후 저장 버튼으로 적용하세요.');
  const group=el('div','row-actions');group.append(button('현재 저장 설정 다운로드',async()=>{try{const current=await loadConfig();download(current,'site-config-saved.json');}catch(e){errors(e.errors,e.message);}}),button('편집 중인 초안 다운로드',()=>download(draft,'site-config-draft.json')));form.append(group,el('hr'));
  const label=el('label','field');label.append(el('span','','JSON 파일 불러오기'));const input=el('input','import-input');input.type='file';input.accept='.json,application/json';input.id='import-json';
  input.onchange=async()=>{
    const file=input.files[0];if(!file)return;
    try{
      if(file.size>1024*1024)throw new Error('최대 1MB의 JSON을 불러올 수 있습니다.');
      const next=JSON.parse(await file.text()),list=validateConfig(next);if(list.length){errors(list,'불러오지 않았습니다. JSON의 항목별 오류를 확인하세요.');return;}
      if(dirty()&&!confirm('현재 초안을 불러온 JSON으로 교체할까요?'))return;
      // Imported metadata never bypasses current optimistic concurrency checks.
      next.revision=saved.revision;next.updatedAt=saved.updatedAt;next.navigation.sort((a,b)=>a.order-b.order);next.sections.sort((a,b)=>a.order-b.order);draft=next;render();changed();showState('JSON을 초안에 불러왔습니다. 저장하면 실제 사이트에 적용됩니다.','dirty');
    }catch(e){errors([],e instanceof SyntaxError?'올바른 JSON 파일이 아닙니다. 기존 설정과 초안은 유지됩니다.':e.message);}
    finally{input.value='';}
  };label.append(input);form.append(label,el('p','help','내보내기에는 비밀번호와 세션이 포함되지 않습니다. 잘못된 JSON은 기존 저장 설정을 변경하지 않습니다.'));
}
const renderers={site:renderSite,theme:renderTheme,navigation:renderNavigation,work:renderWork,about:renderAbout,reel:renderReel,contact:renderContact,videos:renderVideos,sections:renderSections,json:renderJson};
function render() {
  if(!draft)return;form.replaceChildren();const nav=document.querySelector('#admin-tabs');nav.replaceChildren();
  tabs.forEach(([id,label])=>{const b=button(label,()=>{active=id;render();});b.setAttribute('aria-current',String(id===active));nav.append(b);});renderers[active]();updateState();
}
async function reload(ask=true) {
  if(ask&&dirty()&&!confirm('저장하지 않은 초안을 버리고 서버의 설정을 다시 불러올까요?'))return;
  try{const next=await loadConfig();saved=clone(next);draft=clone(next);draft.navigation.sort((a,b)=>a.order-b.order);draft.sections.sort((a,b)=>a.order-b.order);saved=clone(draft);fieldset.disabled=false;errors();render();sendPreview();}catch(e){showState(e.message,'error');errors(e.errors,e.message);}
}
document.querySelector('#save').onclick=async()=>{
  if(saving||!draft)return;clearTimeout(timer);const list=validateConfig(draft);if(list.length){errors(list,'저장하지 않았습니다. 입력 오류를 수정하세요.');showState('입력값 검증에 실패했습니다.','error');return;}
  saving=true;fieldset.disabled=true;document.querySelector('#save').disabled=true;document.querySelector('#cancel').disabled=true;document.querySelector('#reload').disabled=true;showState('서버에 저장 중…','saving');errors();
  try{const next=await saveConfig(draft,saved.revision);saved=clone(next);draft=clone(next);errors();render();sendPreview();}
  catch(e){errors(e.errors,e.message);showState(e.message,'error');}
  finally{saving=false;fieldset.disabled=false;document.querySelector('#reload').disabled=false;updateState();if(!dirty())showState('저장 완료 · 방문자 사이트에 적용되었습니다.','saved');else if(!errorPanel.hidden)showState('저장에 실패했습니다. 초안은 유지됩니다. 오류를 확인하세요.','error');}
};
document.querySelector('#cancel').onclick=()=>{if(dirty()&&confirm('저장하지 않은 변경사항을 취소할까요?')){draft=clone(saved);errors();render();sendPreview();}};
document.querySelector('#reload').onclick=()=>reload();
document.querySelector('#logout').onclick=async()=>{if(dirty()&&!confirm('초안을 저장하지 않고 로그아웃할까요?'))return;try{await request('/api/logout',{method:'POST',body:'{}'});saved=clone(draft);location.href='/login';}catch(e){errors([],e.message);}};
window.addEventListener('beforeunload',e=>{if(dirty()){e.preventDefault();e.returnValue='';}});
function sizePreview(){const width=Number(document.querySelector('#preview-width').value),stage=document.querySelector('#preview-stage'),scale=Math.min(1,stage.clientWidth/width);frame.style.width=`${width}px`;frame.style.height='900px';frame.style.transform=`scale(${scale})`;stage.style.height=`${900*scale}px`;}
new ResizeObserver(sizePreview).observe(document.querySelector('#preview-stage'));document.querySelector('#preview-width').onchange=sizePreview;
function refreshPreview(){frame.contentWindow.location.hash=document.querySelector('#preview-page').value;sendPreview();}
document.querySelector('#preview-page').onchange=refreshPreview;document.querySelector('#preview-refresh').onclick=()=>{frame.contentWindow.location.reload();};
window.addEventListener('message',e=>{if(e.origin===location.origin&&e.source===frame.contentWindow&&e.data?.type==='frame-preview-ready'){previewReady=true;sendPreview();}});
frame.addEventListener('load',()=>{previewReady=true;sendPreview();});
reload(false);
