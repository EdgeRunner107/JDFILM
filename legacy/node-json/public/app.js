import { loadConfig } from './config-client.js';
import { PAGE_IDS, youtubeId, validateConfig } from './config-schema.js';

const content = document.querySelector('#content'), modal = document.querySelector('#viewer');
const player = document.querySelector('#player');
let config, disposers = [], lastFocus, scrollPosition = 0;
const preview = new URLSearchParams(location.search).get('preview') === '1' && window.parent !== window;
function el(tag, className, text) { const n = document.createElement(tag); if (className) n.className = className; if (text !== undefined) n.textContent = text; return n; }
function image(src, alt, className = '') {
  const img = el('img', className); img.src = src; img.alt = alt; img.draggable = false;
  img.addEventListener('error', () => { img.hidden = true; }, { once: true }); return img;
}
function thumbnail(v) { return v.thumbnail || (youtubeId(v.url) ? `https://i.ytimg.com/vi/${youtubeId(v.url)}/hqdefault.jpg` : ''); }
function card(v, className = '', override = '') {
  const b = el('button', `film ${className}`); b.type = 'button'; b.dataset.videoId = v.id; b.setAttribute('aria-label', `${v.title} 영상 열기`);
  const src = override || thumbnail(v); if (src) b.append(image(src, v.alt || v.title));
  const copy = el('span', 'card-copy'), icon = el('span', 'play-icon'), words = el('span', 'card-words'); icon.setAttribute('aria-hidden', 'true');
  words.append(el('span', 'card-title', v.title), el('span', 'card-meta', [v.category, v.year].filter(Boolean).join(' — ')));
  copy.append(icon, words, el('span', 'card-duration', v.duration)); b.append(copy);
  b.addEventListener('click', () => openVideo(v, b)); return b;
}
function visibleVideo(id) { const v = config.videos[id]; return v?.visible ? v : null; }
function collection(section) {
  const videos = section.videoIds.map(visibleVideo).filter(Boolean); if (!section.visible || !videos.length) return null;
  const s = el('section', 'collection'); s.dataset.sectionId = section.id;
  const heading = el('div', 'section-heading'), title = el('h2', '', section.title), arrows = el('div', 'arrows'); title.id = `heading-${section.id}`; s.setAttribute('aria-labelledby', title.id);
  const prev = el('button', 'arrow prev', '‹'), next = el('button', 'arrow next', '›'); prev.setAttribute('aria-label', `${section.title} 이전 영상`); next.setAttribute('aria-label', `${section.title} 다음 영상`);
  arrows.append(prev, next); heading.append(title, arrows);
  const track = el('div', 'track'); track.tabIndex = 0; track.setAttribute('role', 'region'); track.setAttribute('aria-label', `${section.title} 영상 목록`);
  videos.forEach(v => track.append(card(v)));
  const control = el('div', 'scroll-control'), progress = el('div', 'progress'), thumb = el('span'); progress.append(thumb); control.append(progress, el('p', '', config.site.dragLabel)); s.append(heading, track, control);
  let down = false, activePointer = null, start = 0, initial = 0, dragged = false, resetTimer;
  const update = () => {
    const max = Math.max(0, track.scrollWidth - track.clientWidth), ratio = Math.min(1, track.clientWidth / Math.max(1, track.scrollWidth));
    thumb.style.width = `${ratio * 100}%`; thumb.style.left = `${max > 0 ? track.scrollLeft / max * (1 - ratio) * 100 : 0}%`;
    prev.disabled = track.scrollLeft <= 1; next.disabled = track.scrollLeft >= max - 1; control.classList.toggle('no-overflow', max <= 1); arrows.hidden = max <= 1;
  };
  const advance = d => track.scrollBy({ left: d * (track.querySelector('.film').offsetWidth + parseFloat(getComputedStyle(track).gap)), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  prev.onclick = () => advance(-1); next.onclick = () => advance(1); track.addEventListener('scroll', update, { passive: true });
  track.addEventListener('keydown', e => { if (['ArrowLeft', 'ArrowRight'].includes(e.key)) { e.preventDefault(); advance(e.key === 'ArrowLeft' ? -1 : 1); } });
  track.addEventListener('pointerdown', e => { if (e.button !== 0) return; activePointer = e.pointerId; start = e.clientX; initial = track.scrollLeft; dragged = false; down = e.pointerType === 'mouse'; });
  const move = e => { if (e.pointerId !== activePointer) return; if (Math.abs(e.clientX - start) > 6) dragged = true; if (down && dragged) { track.classList.add('dragging'); track.scrollLeft = initial - (e.clientX - start); e.preventDefault(); } };
  const up = e => { if (e.pointerId !== activePointer) return; activePointer = null; down = false; track.classList.remove('dragging'); clearTimeout(resetTimer); resetTimer = setTimeout(() => { dragged = false; }, 500); };
  window.addEventListener('pointermove', move, { passive: false }); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  track.addEventListener('click', e => { if (dragged) { e.preventDefault(); e.stopPropagation(); dragged = false; } }, true);
  const ro = new ResizeObserver(update); ro.observe(track); requestAnimationFrame(update);
  disposers.push(() => { ro.disconnect(); clearTimeout(resetTimer); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); });
  return s;
}
function renderWork() {
  const w = config.pages.work, intro = el('section', 'intro');
  const title = el('h1', '', w.title); title.id = 'intro-title'; intro.setAttribute('aria-labelledby', title.id); intro.append(title);
  const fitTitle = () => {
    title.style.fontSize = ''; title.style.whiteSpace = 'pre';
    const base = parseFloat(getComputedStyle(title).fontSize), width = title.clientWidth;
    if (width && title.scrollWidth > width) {
      const size = base * width / title.scrollWidth;
      title.style.fontSize = `${Math.max(28, size)}px`;
      if (size < 28) title.style.whiteSpace = 'pre-wrap';
    }
  };
  const titleObserver = new ResizeObserver(fitTitle); titleObserver.observe(intro);
  disposers.push(() => titleObserver.disconnect());
  const sub = el('div', 'intro-sub'); sub.append(el('p', '', w.introLeft), el('p', '', w.introRight)); intro.append(sub);
  if (w.description) intro.append(el('p', 'intro-description', w.description));
  if (w.grid.visible) {
    const grid = el('div', 'hero-grid'), featured = visibleVideo(w.grid.featured);
    if (featured) { const c = card(featured, 'hero-card featured'); grid.append(c); }
    w.grid.small.map(visibleVideo).filter(Boolean).forEach(v => grid.append(card(v, 'hero-card')));
    if (!featured) grid.classList.add('without-featured');
    if (grid.childElementCount) intro.append(grid);
  }
  content.append(intro);
  [...config.sections].sort((a, b) => a.order - b.order).forEach(s => { const c = collection(s); if (c) content.append(c); });
}
function renderPage(id) {
  const page = config.pages[id], section = el('section', 'content-page'); section.append(el('h1', '', page.title));
  if (page.description) section.append(el('p', 'page-description', page.description));
  if (id === 'about') { const layout = el('div', 'about-layout'); if (page.body) layout.append(el('p', 'page-body', page.body)); if (page.image) layout.append(image(page.image, page.imageAlt, 'profile')); section.append(layout); }
  if (id === 'reel') { const v = visibleVideo(page.videoId); if (v) section.append(card(v, 'reel-card', page.thumbnail)); }
  if (id === 'contact') {
    const links = el('div', 'contact-links');
    if (page.email) { const a = el('a', '', page.email); a.href = `mailto:${page.email}`; links.append(a); }
    if (page.phone) { const a = el('a', '', page.phone); a.href = `tel:${page.phone.replace(/[^+\d]/g, '')}`; links.append(a); }
    page.links.forEach(l => { const a = el('a', '', l.label); a.href = l.url; if (l.newTab) { a.target = '_blank'; a.rel = 'noopener noreferrer'; } links.append(a); }); section.append(links);
  }
  content.append(section);
}
function route() {
  if (!config) return;
  if (modal.open) modal.close();
  disposers.forEach(fn => fn()); disposers = []; content.replaceChildren();
  const candidate = location.hash.slice(1).toLowerCase(), id = PAGE_IDS.includes(candidate) ? candidate : 'work';
  const nav = document.querySelector('nav'); nav.replaceChildren();
  [...config.navigation].filter(n => n.visible).sort((a, b) => a.order - b.order).forEach(n => {
    const a = el('a', n.type === 'internal' && n.target === id ? 'active' : '', n.label); a.href = n.type === 'internal' ? `#${n.target}` : n.target;
    if (a.classList.contains('active')) a.setAttribute('aria-current', 'page');
    if (n.type === 'external' && n.newTab) { a.target = '_blank'; a.rel = 'noopener noreferrer'; } nav.append(a);
  });
  if (id === 'work') renderWork(); else renderPage(id);
}
function applyConfig(next) {
  config = next; document.title = config.site.title;
  for (const [k, v] of Object.entries(config.theme)) document.documentElement.style.setProperty(`--${k}`, v);
  document.querySelector('meta[name="theme-color"]').content = config.theme.background;
  const brand = document.querySelector('.brand'); brand.textContent = config.site.brand; brand.href = `#${config.site.brandPage}`; route();
}
function stopPlayback() {
  const video = player.querySelector('video'); if (video) { video.pause(); video.removeAttribute('src'); video.load(); }
  const frame = player.querySelector('iframe'); if (frame) frame.src = 'about:blank';
  player.replaceChildren();
}
function openVideo(v, trigger) {
  stopPlayback(); if (!modal.open) { lastFocus = trigger || document.activeElement; scrollPosition = window.scrollY; document.body.style.overflow = 'hidden'; }
  document.querySelector('#modal-title').textContent = v.title;
  document.querySelector('#modal-description').textContent = v.description;
  const message = document.querySelector('#player-message'), source = document.querySelector('#source-link'); source.hidden = !v.url; source.textContent = config.player.sourceLabel; if (v.url) source.href = v.url; else source.removeAttribute('href');
  message.textContent = v.url ? config.player.unavailableMessage : '아직 영상 주소가 등록되지 않았습니다.';
  if (v.url && v.type === 'youtube') {
    const id = youtubeId(v.url), frame = el('iframe'); frame.title = v.title;
    frame.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=${config.player.autoplay ? 1 : 0}&rel=0`;
    frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; frame.allowFullscreen = true; player.append(frame);
  } else if (v.url) {
    const video = el('video'); video.controls = true; video.playsInline = true; video.preload = 'metadata'; video.src = v.url; if (thumbnail(v)) video.poster = thumbnail(v);
    video.addEventListener('error', () => { message.textContent = '영상을 재생할 수 없습니다. 주소나 파일 형식을 확인하거나 원본 영상을 열어 주세요.'; });
    player.append(video); if (config.player.autoplay) video.play().catch(() => { message.textContent = '재생 버튼을 눌러 영상을 시작해 주세요.'; });
  } else if (thumbnail(v)) player.append(image(thumbnail(v), v.alt, 'preview'));
  if (!modal.open) modal.showModal(); modal.querySelector('.close').focus();
}
modal.querySelector('.close').addEventListener('click', () => modal.close());
modal.addEventListener('close', () => { stopPlayback(); document.body.style.overflow = ''; window.scrollTo(0, scrollPosition); if (lastFocus?.isConnected) lastFocus.focus({ preventScroll: true }); });
modal.addEventListener('click', e => { if (e.target !== modal) return; const r = modal.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) modal.close(); });
modal.addEventListener('keydown', e => {
  if (e.key !== 'Tab') return;
  const all = [...modal.querySelectorAll('button,a[href],video,iframe')].filter(n => !n.hidden && n.getClientRects().length);
  const first = all[0], last = all.at(-1);
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
});
window.addEventListener('hashchange', () => { route(); window.scrollTo(0, 0); });
if (preview) {
  window.addEventListener('message', e => {
    if (e.origin !== location.origin || e.source !== window.parent || e.data?.type !== 'frame-preview') return;
    if (validateConfig(e.data.config).length === 0) applyConfig(e.data.config);
  });
  window.parent.postMessage({ type: 'frame-preview-ready' }, location.origin);
} else {
  const refresh = async () => {
    try { const next = await loadConfig(); if (!config || next.revision !== config.revision) applyConfig(next); }
    catch (err) { if (!config) { content.replaceChildren(el('p', 'load-error', err.message)); const retry = el('button', '', '다시 시도'); retry.onclick = refresh; content.append(retry); } }
  };
  refresh(); window.addEventListener('pageshow', e => { if (e.persisted) refresh(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && !modal.open) refresh(); });
}
