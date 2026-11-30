import { z } from 'zod';
import { CARD_TITLE_SIZE } from './card-title';
import { aboutSamples } from './about-samples';
import { ABOUT_HINT_DEFAULTS } from './about-hints';
import { SITE_TITLE, SITE_URL, SITE_DESCRIPTION, SHARE_IMAGE } from './site-identity';

export const PAGE_IDS = ['work', 'about', 'reel', 'contact'] as const;
export const PUBLIC_PAGE_IDS = ['work', 'about', 'contact'] as const;
export type PageId = typeof PAGE_IDS[number];
const pageId = z.enum(PAGE_IDS);
const id = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/, 'ID는 영문, 숫자, 밑줄, 하이픈을 사용하세요.');
const text = z.string().max(10000, '문구는 10,000자 이내로 입력하세요.');
const title = z.string().trim().min(1, '제목을 입력하세요.').max(200, '제목은 200자 이내로 입력하세요.');
const order = z.number().int().min(0).max(100000);
export const colorSchema = z.string().regex(/^#[0-9A-Fa-f]{6}$/, '#RRGGBB 형식의 HEX 색상을 입력하세요.');

export function youtubeId(value: string): string | null {
  try {
    const u = new URL(value);
    if (!['http:', 'https:'].includes(u.protocol) || u.username || u.password || u.port) return null;
    let result: string | null | undefined;
    if (u.hostname === 'youtu.be') result = /^\/([^/]+)\/?$/.exec(u.pathname)?.[1];
    else if (['youtube.com', 'www.youtube.com', 'm.youtube.com'].includes(u.hostname)) {
      result = u.pathname === '/watch' ? u.searchParams.get('v') : /^\/(?:shorts|embed|live)\/([^/]+)\/?$/.exec(u.pathname)?.[1];
    }
    return result && /^[A-Za-z0-9_-]{11}$/.test(result) ? result : null;
  } catch { return null; }
}
export function isHttpUrl(value: string): boolean {
  try { const u = new URL(value); return ['http:', 'https:'].includes(u.protocol) && !!u.hostname && !u.username && !u.password; }
  catch { return false; }
}
const url = z.string().max(2048).refine(v => !v || isHttpUrl(v), 'HTTP(S) 주소를 입력하세요.');
const imageUrl = z.string().max(2048).refine(v => !v || isHttpUrl(v) || (/^\/assets\/[A-Za-z0-9_./-]+$/.test(v) && !v.includes('..')), '이미지는 HTTP(S) 또는 /assets/ 경로를 사용하세요.');

export const FONT_IDS = ['pretendard', 'noto-sans-kr', 'nanum-gothic', 'sans', 'serif'] as const;
export const textStyleSchema = z.object({
  font: z.enum(FONT_IDS).optional(),
  desktop: z.number().finite().min(8).max(300).optional(),
  mobile: z.number().finite().min(8).max(180).optional(),
}).strict();
export type TextStyle = z.infer<typeof textStyleSchema>;
const assetRef = z.object({ url: imageUrl, path: z.string().max(1024).refine(v => !v.includes('..'), '잘못된 Storage 경로입니다.'), width: z.number().int().positive().max(40000), height: z.number().int().positive().max(40000), mime: z.enum(['image/png','image/jpeg','image/webp']) }).strict();
export const cropSchema = z.object({ x: z.number().finite().min(0).max(1), y: z.number().finite().min(0).max(1), zoom: z.number().finite().min(1).max(4) }).strict();
const aboutImage = z.object({ id, url: imageUrl, alt: z.string().max(300), caption: text, original: assetRef.nullable(), display: assetRef.nullable(), crop: cropSchema }).strict().superRefine((v, ctx) => {
  if (v.display && (v.url !== v.display.url || v.display.width !== 1200 || v.display.height !== 1200)) ctx.addIssue({ code:'custom', path:['display'], message:'표시용 이미지 URL과 1200×1200 규격을 확인하세요.' });
});
export type AboutImage = z.infer<typeof aboutImage>;
export type Crop = z.infer<typeof cropSchema>;
export const INITIAL_LOGO = { url: '/assets/jd-studio.png', alt: 'JD STUDIO', visible: true, desktopHeight: 40, mobileHeight: 30 };

export const videoSchema = z.object({
  id, title, description: text, category: z.string().max(100),
  year: z.string().regex(/^(?:\d{4})?$/, '연도는 네 자리 숫자로 입력하세요.'),
  duration: z.string().max(30), thumbnail: imageUrl, alt: z.string().max(300),
  type: z.enum(['youtube', 'direct']), url, visible: z.boolean(), thumbnailMode: z.enum(['auto', 'manual']).optional(),
}).strict().superRefine((v, ctx) => {
  if (!v.url) return;
  if (v.type === 'youtube' && !youtubeId(v.url)) ctx.addIssue({ code: 'custom', path: ['url'], message: '올바른 YouTube watch, 공유, Shorts 또는 embed 주소를 입력하세요.' });
  if (v.type === 'direct' && isHttpUrl(v.url)) {
    const host = new URL(v.url).hostname;
    if (/(^|\.)youtube\.com$|(^|\.)youtu\.be$/.test(host)) ctx.addIssue({ code: 'custom', path: ['url'], message: 'YouTube 주소는 영상 종류를 YouTube로 선택하세요.' });
  }
});
const navigation = z.discriminatedUnion('type', [
  z.object({ id, label: title, type: z.literal('internal'), target: pageId, order, visible: z.boolean(), newTab: z.boolean() }).strict(),
  z.object({ id, label: title, type: z.literal('external'), target: z.string().refine(isHttpUrl, '외부 HTTP(S) URL을 입력하세요.'), order, visible: z.boolean(), newTab: z.boolean() }).strict(),
]);
const currentConfigSchema = z.object({
  schemaVersion: z.literal(5, { error: '지원하지 않는 설정 버전입니다. schemaVersion은 1~5를 사용하세요.' }),
  revision: z.number().int().nonnegative(), updatedAt: z.string().refine(v => Number.isFinite(Date.parse(v)), '저장 시각이 올바르지 않습니다.'),
  site: z.object({ title, brand: z.string().trim().min(1).max(100), brandPage: pageId, dragLabel: z.string().max(200), description: text, url: z.string().refine(v => { try { const u = new URL(v); return u.protocol === 'https:' && !u.username && !u.password && !u.port && !u.hash && !u.search && !['localhost','127.0.0.1','example.com'].includes(u.hostname) && !u.hostname.endsWith('.localhost'); } catch { return false; } }, '운영 HTTPS 주소를 입력하세요.'), shareImage: z.object({ url: imageUrl.refine(v => !v || v.startsWith('/assets/') || v.startsWith('https://'), '공유 이미지는 공개 HTTPS URL을 사용하세요.'), alt: z.string().max(300), width: z.number().int().positive().max(12000), height: z.number().int().positive().max(12000) }).strict() }).strict(),
  typography: z.object({ defaultFont: z.enum(FONT_IDS), styles: z.record(z.string().regex(/^[A-Za-z0-9_.-]{1,240}$/), textStyleSchema) }).strict(),
  logo: z.object({ url: imageUrl, alt: z.string().max(300), visible: z.boolean(), desktopHeight: z.number().finite().min(12).max(120), mobileHeight: z.number().finite().min(12).max(80) }).strict(),
  theme: z.object({ background: colorSchema, navigation: colorSchema, text: colorSchema, muted: colorSchema, accent: colorSchema, controls: colorSchema, modalBackground: colorSchema, modalText: colorSchema }).strict(),
  navigation: z.array(navigation).max(30),
  pages: z.object({
    work: z.object({ title: text, description: text, introLeft: text, introRight: text, grid: z.object({ visible: z.boolean(), featured: id.nullable(), small: z.array(id.nullable()).length(4) }).strict() }).strict(),
    about: z.object({ title: text, description: text, body: text, image: imageUrl, imageAlt: z.string().max(300), images: z.array(aboutImage).max(100), featuredImageId: id.nullable(), subtitle: text, eyebrow: text, areas: z.array(z.object({ id, label:text }).strict()).max(20), contactLabel: text, footerLeft: text, footerRight: text,
      // Shared by server/client reads, editor previews, pre-save validation,
      // save responses and JSON import/export. Keep all other keys strict.
      dragLabel: text.default(ABOUT_HINT_DEFAULTS.dragLabel),
      swipeLabel: text.default(ABOUT_HINT_DEFAULTS.swipeLabel),
    }).strict(),
    reel: z.object({ title: text, description: text, videoId: id.nullable(), thumbnail: imageUrl }).strict(),
    contact: z.object({ title: text, description: text, email: z.union([z.literal(''), z.email('이메일 형식을 확인하세요.')]), phone: z.string().regex(/^[+\d\s().-]*$/, '전화번호 형식을 확인하세요.'), links: z.array(z.object({ id, label: title, url: z.string().refine(isHttpUrl, 'HTTP(S) URL을 입력하세요.'), newTab: z.boolean() }).strict()).max(30) }).strict(),
  }).strict(),
  videos: z.record(id, videoSchema).refine(v => Object.keys(v).length <= 500, '영상은 최대 500개입니다.'),
  sections: z.array(z.object({ id, title, order, visible: z.boolean(), videoIds: z.array(id).max(500) }).strict()).max(100),
  player: z.object({ autoplay: z.boolean(), unavailableMessage: z.string().max(1000), sourceLabel: title }).strict(),
}).strict().superRefine((c, ctx) => {
  const issue = (path: (string | number)[], message: string) => ctx.addIssue({ code: 'custom', path, message });
  const ref = (value: string | null, path: (string | number)[]) => { if (value !== null && !Object.hasOwn(c.videos, value)) issue(path, '존재하는 영상 ID를 연결하세요.'); };
  for (const [key, value] of Object.entries(c.videos)) if (value.id !== key) issue(['videos', key, 'id'], '영상 ID와 객체 키가 같아야 합니다.');
  ref(c.pages.work.grid.featured, ['pages', 'work', 'grid', 'featured']);
  c.pages.work.grid.small.forEach((v, i) => ref(v, ['pages', 'work', 'grid', 'small', i]));
  ref(c.pages.reel.videoId, ['pages', 'reel', 'videoId']);
  const unique = (values: string[], path: (string | number)[]) => { if (new Set(values).size !== values.length) issue(path, '중복 ID가 있습니다.'); };
  unique(c.navigation.map(n => n.id), ['navigation']); unique(c.sections.map(s => s.id), ['sections']);
  unique(c.pages.about.images.map(x => x.id), ['pages', 'about', 'images']);
  unique(c.pages.about.areas.map(x => x.id), ['pages', 'about', 'areas']);
  if (c.pages.about.featuredImageId !== null && !c.pages.about.images.some(x => x.id === c.pages.about.featuredImageId)) issue(['pages','about','featuredImageId'], '존재하는 사진을 대표 사진으로 선택하세요.');
  unique(c.pages.contact.links.map(x => x.id), ['pages', 'contact', 'links']);
  c.sections.forEach((s, i) => { unique(s.videoIds, ['sections', i, 'videoIds']); s.videoIds.forEach((v, j) => ref(v, ['sections', i, 'videoIds', j])); });
});

// Pure versioned read migration: never writes to Supabase. Existing photos always win.
export function migrateConfig(value: unknown): unknown {
  const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
  if (!record(value)) return value;
  const c = structuredClone(value);
  if (c.schemaVersion !== 1 && c.schemaVersion !== 2 && c.schemaVersion !== 3 && c.schemaVersion !== 4 && c.schemaVersion !== 5) return c;
  const previousVersion = c.schemaVersion;
  c.schemaVersion = 5;
  if (record(c.site)) {
    if (previousVersion < 4) c.site.title = SITE_TITLE;
    if (!Object.hasOwn(c.site, 'description')) c.site.description = SITE_DESCRIPTION;
    if (!Object.hasOwn(c.site, 'url')) c.site.url = SITE_URL;
    if (!Object.hasOwn(c.site, 'shareImage')) c.site.shareImage = { ...SHARE_IMAGE };
  }
  if (!Object.hasOwn(c, 'typography')) c.typography = { defaultFont: 'sans', styles: {} };
  // Versioned once per document, never per save/session. Fonts and other text
  // styles survive. Once saved as v3, future administrator sizes are preserved.
  if (previousVersion < 3 && record(c.typography) && record(c.typography.styles)) {
    for (const [key, style] of Object.entries(c.typography.styles)) {
      if (/^videos\.[A-Za-z0-9_-]+\.title$/.test(key) && record(style)) c.typography.styles[key] = { ...style, desktop: CARD_TITLE_SIZE, mobile: CARD_TITLE_SIZE };
    }
  }
  // Also sanitize imported v3 documents so the retired menu cannot reappear.
  // The REEL page configuration and all video references remain untouched.
  if (Array.isArray(c.navigation)) c.navigation = c.navigation.filter(n => !record(n) || !(n.type === 'internal' && n.target === 'reel'));
  if (!Object.hasOwn(c, 'logo')) c.logo = { ...INITIAL_LOGO };
  const pages = record(c.pages) ? c.pages : {};
  if (record(pages.about) && !Object.hasOwn(pages.about, 'images')) {
    pages.about.images = pages.about.image ? [{ id: 'legacy-about-image', url: pages.about.image, alt: pages.about.imageAlt ?? '', caption: '' }] : [];
  }
  if (record(pages.about)) {
    const a = pages.about;
    const defaults = { ...ABOUT_HINT_DEFAULTS, subtitle:'VIDEOGRAPHER / KIM JAE DONG', eyebrow:'BEHIND THE FRAME', contactLabel:'CONTACT ↗', footerLeft:'JDFILM', footerRight:'FRAME BY FRAME.', areas:[{id:'fashion-beauty',label:'FASHION & BEAUTY'},{id:'brand-film',label:'BRAND FILM'},{id:'web-entertainment',label:'WEB ENTERTAINMENT'}] };
    for (const [key, value] of Object.entries(defaults)) if (!Object.hasOwn(a,key)) a[key] = value;
    // Initialize only older empty documents once. A saved v5 empty array means
    // the administrator deliberately removed photos; never refill it on reads.
    if (previousVersion < 5 && Array.isArray(a.images) && a.images.length === 0 && !a.image) {
      a.images = aboutSamples();
      a.featuredImageId = 'sample-camera-operator';
    }
    if (Array.isArray(a.images)) {
      for (const image of a.images) if (record(image)) {
        if (!Object.hasOwn(image,'original')) image.original = null;
        if (!Object.hasOwn(image,'display')) image.display = null;
        if (!Object.hasOwn(image,'crop')) image.crop = {x:0.5,y:0.5,zoom:1};
      }
      if (!Object.hasOwn(a,'featuredImageId')) a.featuredImageId = (a.images.find(x => record(x) && !!x.url) as Record<string,unknown> | undefined)?.id ?? null;
    }
  }
  if (record(pages.contact) && Array.isArray(pages.contact.links)) {
    const counts = new Map<string, number>();
    pages.contact.links.forEach(x => { if (record(x) && !Object.hasOwn(x, 'id')) { const base = stableId('link', `${x.url}|${x.label}`), count = counts.get(base) ?? 0; counts.set(base, count + 1); x.id = count ? `${base}-${count}` : base; } });
  }
  if (record(c.videos)) Object.values(c.videos).forEach(v => { if (record(v) && !Object.hasOwn(v, 'thumbnailMode')) v.thumbnailMode = v.type === 'youtube' ? 'auto' : 'manual'; });
  return c;
}
function stableId(prefix: string, value: string): string { let hash = 2166136261; for (const char of value) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619); return `${prefix}-${(hash >>> 0).toString(16)}`; }
export const configSchema = z.preprocess(migrateConfig, currentConfigSchema);
export type SiteConfig = z.infer<typeof currentConfigSchema>;
export type Film = z.infer<typeof videoSchema>;
export type Section = SiteConfig['sections'][number];
export type ConfigIssue = { path: string; message: string };
export function validateConfig(value: unknown): ConfigIssue[] {
  const result = configSchema.safeParse(value);
  return result.success ? [] : result.error.issues.map(i => ({ path: i.path.map(String).join('.') || 'config', message: i.message }));
}
export function videoUses(c: SiteConfig, id: string): string[] {
  const uses: string[] = [];
  if (c.pages.work.grid.featured === id) uses.push('WORK 큰 대표 영상');
  c.pages.work.grid.small.forEach((v, i) => { if (v === id) uses.push(`WORK 작은 영상 ${i + 1}`); });
  if (c.pages.reel.videoId === id) uses.push('REEL');
  c.sections.forEach(s => { if (s.videoIds.includes(id)) uses.push(s.title); });
  return uses;
}
export function thumbnailCandidates(v: Film): string[] {
  if (v.type === 'youtube' && v.thumbnailMode !== 'manual') { const id = youtubeId(v.url); return id ? ['maxresdefault', 'sddefault', 'hqdefault', 'mqdefault'].map(q => `https://i.ytimg.com/vi/${id}/${q}.jpg`) : []; }
  return v.thumbnail ? [v.thumbnail] : [];
}
export function thumbnail(v: Film): string { return thumbnailCandidates(v)[0] || ''; }
