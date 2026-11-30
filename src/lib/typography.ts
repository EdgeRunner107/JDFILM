import type { SiteConfig } from './config-schema';
import { CARD_TITLE_SIZE } from './card-title';
export const FONTS = {
  pretendard: { label: 'Pretendard', family: "'JD Pretendard',sans-serif" },
  'noto-sans-kr': { label: 'Noto Sans KR', family: "'JD Noto Sans KR',sans-serif" },
  'nanum-gothic': { label: '나눔고딕', family: "'JD Nanum Gothic',sans-serif" },
  sans: { label: '기본 고딕', family: "Arial,Helvetica,'Malgun Gothic',sans-serif" },
  serif: { label: '기본 명조', family: "Georgia,'Batang','AppleMyungjo',serif" },
};
// Array positions resolve to persistent IDs before saving a style.
export function textKey(c: SiteConfig, path: (string | number)[]): string {
  const p = [...path];
  if (p[0] === 'navigation' && typeof p[1] === 'number') p[1] = c.navigation[p[1]].id;
  if (p[0] === 'sections' && typeof p[1] === 'number') p[1] = c.sections[p[1]].id;
  if (p[0] === 'pages' && p[1] === 'about' && p[2] === 'images' && typeof p[3] === 'number') p[3] = c.pages.about.images[p[3]].id;
  if (p[0] === 'pages' && p[1] === 'about' && p[2] === 'areas' && typeof p[3] === 'number') p[3] = c.pages.about.areas[p[3]].id;
  if (p[0] === 'pages' && p[1] === 'contact' && p[2] === 'links' && typeof p[3] === 'number') p[3] = c.pages.contact.links[p[3]].id;
  return p.join('.');
}
export function typographyCss(c: SiteConfig): string {
  let css = `.site-shell{--card-title-default:${CARD_TITLE_SIZE}px;--public-font:${FONTS[c.typography.defaultFont].family};font-family:var(--public-font)}.player-modal{font-family:${FONTS[c.typography.defaultFont].family}}`;
  for (const [key, value] of Object.entries(c.typography.styles)) {
    const selector = `[data-text="${key}"]`;
    const videoTitle = /^videos\.[A-Za-z0-9_-]+\.title$/.test(key);
    const sizeSelector = videoTitle ? `.film .card-title${selector},.player-modal ${selector}` : selector;
    const priority = videoTitle ? '' : '!important';
    if (value.font) css += `${selector}{font-family:${FONTS[value.font].family}!important}`;
    if (value.desktop !== undefined) css += `@media(min-width:701px){${sizeSelector}{font-size:${value.desktop}px${priority}}}`;
    if (value.mobile !== undefined) css += `@media(max-width:700px){${sizeSelector}{font-size:${value.mobile}px${priority}}}`;
  }
  return css;
}
