export const PAGE_IDS = ['work', 'about', 'reel', 'contact'];
export const THEME_LABELS = {
  background: '사이트 배경색', navigation: '내비게이션 배경색', text: '기본 글자색',
  muted: '보조 글자색', accent: '강조 · 활성 메뉴색', controls: '화살표 · 진행선 색상',
  modalBackground: '모달 배경색', modalText: '모달 글자색'
};
export function youtubeId(value) {
  try {
    const u = new URL(value);
    if (!['https:', 'http:'].includes(u.protocol) || u.username || u.password || u.port) return null;
    const host = u.hostname.toLowerCase();
    let id;
    if (host === 'youtu.be') id = /^\/([^/]+)\/?$/.exec(u.pathname)?.[1];
    else if (['youtube.com', 'www.youtube.com', 'm.youtube.com'].includes(host)) {
      if (u.pathname === '/watch') id = u.searchParams.get('v');
      else id = /^\/(?:shorts|embed)\/([^/]+)\/?$/.exec(u.pathname)?.[1];
    }
    return /^[A-Za-z0-9_-]{11}$/.test(id || '') ? id : null;
  } catch { return null; }
}
export function safeUrl(value, kind = 'external', optional = true) {
  if (typeof value !== 'string') return false;
  if (!value) return optional;
  if (kind === 'image' && /^\/assets\/[A-Za-z0-9_./-]+$/.test(value) && !value.includes('..')) return true;
  try {
    const u = new URL(value);
    return ['http:', 'https:'].includes(u.protocol) && !!u.hostname && !u.username && !u.password;
  } catch { return false; }
}
export function videoUses(config, id) {
  const uses = [];
  if (config.pages.work.grid.featured === id) uses.push('WORK 대표 영상');
  config.pages.work.grid.small.forEach((v, i) => { if (v === id) uses.push(`WORK 작은 카드 ${i + 1}`); });
  if (config.pages.reel.videoId === id) uses.push('REEL 쇼릴');
  config.sections.forEach(s => { if (s.videoIds.includes(id)) uses.push(`섹션: ${s.title} (${s.id})`); });
  return uses;
}
export function validateConfig(c) {
  const errors = [];
  const error = (path, message) => errors.push({ path, message });
  const obj = (v, p, keys) => {
    if (!v || typeof v !== 'object' || Array.isArray(v)) { error(p, '객체가 필요합니다.'); return false; }
    for (const k of keys) if (!Object.hasOwn(v, k)) error(`${p}.${k}`, '필수 항목입니다.');
    for (const k of Object.keys(v)) if (!keys.includes(k)) error(`${p}.${k}`, '허용되지 않은 항목입니다.');
    return true;
  };
  const str = (v, p, max = 10000, required = false) => {
    if (typeof v !== 'string' || v.length > max || (required && !v.trim())) error(p, `문자열${required ? ' (필수)' : ''}, 최대 ${max}자입니다.`);
  };
  const bool = (v, p) => { if (typeof v !== 'boolean') error(p, '참/거짓 값이 필요합니다.'); };
  const id = (v, p) => { if (typeof v !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/.test(v)) error(p, 'ID는 영문, 숫자, 밑줄, 하이픈으로 입력하세요.'); };
  const arr = (v, p, max = 500) => { if (!Array.isArray(v) || v.length > max) { error(p, `최대 ${max}개의 목록이 필요합니다.`); return false; } return true; };
  const url = (v, p, kind = 'external') => { if (!safeUrl(v, kind)) error(p, '올바른 HTTP(S) URL을 입력하세요. 이미지는 /assets/ 경로도 사용할 수 있습니다.'); };
  const order = (v, p) => { if (!Number.isSafeInteger(v) || v < 0 || v > 100000) error(p, '0 이상의 정수 순서를 입력하세요.'); };
  if (!obj(c, 'config', ['schemaVersion', 'revision', 'updatedAt', 'site', 'theme', 'navigation', 'pages', 'videos', 'sections', 'player'])) return errors;
  if (c.schemaVersion !== 1) error('schemaVersion', '지원하는 구조 버전은 1입니다.');
  if (!Number.isSafeInteger(c.revision) || c.revision < 0) error('revision', '0 이상의 버전이 필요합니다.');
  if (typeof c.updatedAt !== 'string' || !Number.isFinite(Date.parse(c.updatedAt))) error('updatedAt', '올바른 저장 시각이 필요합니다.');
  if (obj(c.site, 'site', ['title', 'brand', 'brandPage', 'dragLabel'])) {
    str(c.site.title, 'site.title', 200, true); str(c.site.brand, 'site.brand', 100, true);
    str(c.site.dragLabel, 'site.dragLabel', 200);
    if (!PAGE_IDS.includes(c.site.brandPage)) error('site.brandPage', '내부 페이지를 선택하세요.');
  }
  if (obj(c.theme, 'theme', Object.keys(THEME_LABELS))) for (const k of Object.keys(THEME_LABELS)) {
    if (typeof c.theme[k] !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(c.theme[k])) error(`theme.${k}`, '#RRGGBB 형식의 HEX 색상이어야 합니다.');
  }
  if (arr(c.navigation, 'navigation', 30)) {
    const seen = new Set();
    c.navigation.forEach((n, i) => {
      const p = `navigation[${i}]`;
      if (!obj(n, p, ['id', 'label', 'type', 'target', 'order', 'visible', 'newTab'])) return;
      id(n.id, `${p}.id`); if (seen.has(n.id)) error(`${p}.id`, '중복 ID입니다.'); seen.add(n.id);
      str(n.label, `${p}.label`, 100, true); bool(n.visible, `${p}.visible`); bool(n.newTab, `${p}.newTab`); order(n.order, `${p}.order`);
      if (n.type === 'internal') { if (!PAGE_IDS.includes(n.target)) error(`${p}.target`, '존재하는 내부 페이지가 필요합니다.'); }
      else if (n.type === 'external') { if (!safeUrl(n.target, 'external', false)) error(`${p}.target`, '외부 HTTP(S) URL이 필요합니다.'); }
      else error(`${p}.type`, 'internal 또는 external이어야 합니다.');
    });
  }
  const videosOk = obj(c.videos, 'videos', c.videos && typeof c.videos === 'object' ? Object.keys(c.videos) : []);
  if (videosOk) {
    if (Object.keys(c.videos).length > 500) error('videos', '영상은 최대 500개입니다.');
    for (const [key, v] of Object.entries(c.videos)) {
      const p = `videos.${key}`; id(key, p);
      if (!obj(v, p, ['id', 'title', 'description', 'category', 'year', 'duration', 'thumbnail', 'alt', 'type', 'url', 'visible'])) continue;
      if (v.id !== key) error(`${p}.id`, '영상 ID와 객체 키가 같아야 합니다.');
      str(v.title, `${p}.title`, 200, true); str(v.description, `${p}.description`); str(v.category, `${p}.category`, 100);
      str(v.year, `${p}.year`, 4); if (v.year && !/^\d{4}$/.test(v.year)) error(`${p}.year`, '연도는 네 자리입니다.');
      str(v.duration, `${p}.duration`, 30); str(v.alt, `${p}.alt`, 300); url(v.thumbnail, `${p}.thumbnail`, 'image'); bool(v.visible, `${p}.visible`);
      if (!['youtube', 'direct'].includes(v.type)) error(`${p}.type`, 'youtube 또는 direct를 선택하세요.');
      str(v.url, `${p}.url`, 2048);
      if (v.url) {
        if (v.type === 'youtube' && !youtubeId(v.url)) error(`${p}.url`, '유효한 YouTube watch, 공유, Shorts, embed 주소가 필요합니다.');
        if (v.type === 'direct' && (!safeUrl(v.url, 'external', false) || youtubeId(v.url) || /(^|\.)youtube\.com$|(^|\.)youtu\.be$/.test((() => { try { return new URL(v.url).hostname; } catch { return ''; } })()))) error(`${p}.url`, '일반 영상에는 직접 재생 가능한 HTTP(S) 주소를 입력하세요.');
      }
    }
  }
  const ref = (v, p, nullable = true) => {
    if (nullable && v === null) return;
    if (typeof v !== 'string' || !videosOk || !Object.hasOwn(c.videos, v)) error(p, '존재하는 영상 ID를 연결하세요.');
  };
  if (obj(c.pages, 'pages', PAGE_IDS)) {
    const w = c.pages.work;
    if (obj(w, 'pages.work', ['title', 'description', 'introLeft', 'introRight', 'grid'])) {
      for (const k of ['title', 'description', 'introLeft', 'introRight']) str(w[k], `pages.work.${k}`);
      if (obj(w.grid, 'pages.work.grid', ['visible', 'featured', 'small'])) {
        bool(w.grid.visible, 'pages.work.grid.visible'); ref(w.grid.featured, 'pages.work.grid.featured');
        if (arr(w.grid.small, 'pages.work.grid.small', 4)) {
          if (w.grid.small.length !== 4) error('pages.work.grid.small', '작은 카드 슬롯은 4개입니다.');
          w.grid.small.forEach((v, i) => ref(v, `pages.work.grid.small[${i}]`));
        }
      }
    }
    const a = c.pages.about;
    if (obj(a, 'pages.about', ['title', 'description', 'body', 'image', 'imageAlt'])) {
      for (const k of ['title', 'description', 'body', 'imageAlt']) str(a[k], `pages.about.${k}`);
      url(a.image, 'pages.about.image', 'image');
    }
    const r = c.pages.reel;
    if (obj(r, 'pages.reel', ['title', 'description', 'videoId', 'thumbnail'])) {
      str(r.title, 'pages.reel.title'); str(r.description, 'pages.reel.description'); ref(r.videoId, 'pages.reel.videoId'); url(r.thumbnail, 'pages.reel.thumbnail', 'image');
    }
    const t = c.pages.contact;
    if (obj(t, 'pages.contact', ['title', 'description', 'email', 'phone', 'links'])) {
      str(t.title, 'pages.contact.title'); str(t.description, 'pages.contact.description'); str(t.email, 'pages.contact.email', 254); str(t.phone, 'pages.contact.phone', 60);
      if (t.email && !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(t.email)) error('pages.contact.email', '이메일 형식을 확인하세요.');
      if (t.phone && !/^[+\d\s().-]+$/.test(t.phone)) error('pages.contact.phone', '연락처에는 숫자와 전화번호 구분 기호만 사용할 수 있습니다.');
      if (arr(t.links, 'pages.contact.links', 30)) t.links.forEach((l, i) => {
        const p = `pages.contact.links[${i}]`;
        if (obj(l, p, ['label', 'url', 'newTab'])) { str(l.label, `${p}.label`, 100, true); if (!safeUrl(l.url, 'external', false)) error(`${p}.url`, 'HTTP(S) URL이 필요합니다.'); bool(l.newTab, `${p}.newTab`); }
      });
    }
  }
  if (arr(c.sections, 'sections', 100)) {
    const seen = new Set();
    c.sections.forEach((s, i) => {
      const p = `sections[${i}]`;
      if (!obj(s, p, ['id', 'title', 'visible', 'order', 'videoIds'])) return;
      id(s.id, `${p}.id`); if (seen.has(s.id)) error(`${p}.id`, '중복 ID입니다.'); seen.add(s.id);
      str(s.title, `${p}.title`, 200, true); bool(s.visible, `${p}.visible`); order(s.order, `${p}.order`);
      if (arr(s.videoIds, `${p}.videoIds`)) { const ids = new Set(); s.videoIds.forEach((v, j) => { ref(v, `${p}.videoIds[${j}]`, false); if (ids.has(v)) error(`${p}.videoIds[${j}]`, '섹션 안의 영상이 중복됩니다.'); ids.add(v); }); }
    });
  }
  if (obj(c.player, 'player', ['autoplay', 'unavailableMessage', 'sourceLabel'])) {
    bool(c.player.autoplay, 'player.autoplay'); str(c.player.unavailableMessage, 'player.unavailableMessage', 1000); str(c.player.sourceLabel, 'player.sourceLabel', 100, true);
  }
  return errors;
}
