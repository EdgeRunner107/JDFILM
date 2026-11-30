'use client';

import { type ReactNode } from 'react';
import { ConfigError, downloadJson } from '@/lib/config-storage';
import { useSite } from './site-provider';
import { type ConfigIssue, type Film, type SiteConfig, type TextStyle, videoSchema } from '@/lib/config-schema';
import { FilmThumbnail } from './film-card';
import { TextStyleFields } from './text-style-fields';
import { ImageFields, type useUploads } from './image-fields';
import { FONTS } from '@/lib/typography';
import { CARD_TITLE_SIZE } from '@/lib/card-title';
export function Field({ label, value, onChange, multiline = false, help, type = 'text' }: { label: string; value: string; onChange: (value: string) => void; multiline?: boolean; help?: string; type?: string }) {
  return <label className="field"><span>{label}</span>{multiline ? <textarea aria-label={label} value={value} onChange={e => onChange(e.target.value)} rows={4} /> : <input aria-label={label} type={type} value={value} onChange={e => onChange(e.target.value)} />}{help && <small>{help}</small>}</label>;
}
export function Errors({ error }: { error: unknown }) {
  const { review, checkLatest, acceptLatest, saving } = useSite();
  if (!error) return null;
  const message = error instanceof Error ? error.message : String(error);
  const issues: ConfigIssue[] = error instanceof ConfigError ? error.issues : [];
  return <div className="form-errors" role="alert"><p>{message}</p>{!!issues.length && <ul>{issues.map((i, n) => <li key={n}>{i.path}: {i.message}</li>)}</ul>}{review && <div className="save-review"><p>{review.message}</p><p>편집 기준 DB 버전: {review.baseRevision} · 최신 조회 버전: {review.latest?.revision || '미확인'}</p>{review.latest?.config && <p>최신 브랜드: {review.latest.config.site.brand}</p>}<div className="row-buttons"><button type="button" className="secondary" onClick={() => downloadJson(JSON.stringify(review.draft, null, 2), 'site-config-unsaved-draft.json')}>초안 다운로드</button>{review.latest?.config && <button type="button" className="secondary" onClick={() => downloadJson(JSON.stringify(review.latest!.config, null, 2), 'site-config-latest-db.json')}>최신 DB JSON 다운로드</button>}<button type="button" className="secondary" disabled={saving || review.checking} onClick={() => void checkLatest()}>DB 상태 다시 확인</button><button type="button" className="secondary" disabled={saving || review.checking || !review.latest} onClick={() => { if (confirm('초안은 메모리에 보관하고 최신 DB 설정을 불러옵니다. 편집창이 닫히며 자동 저장하지 않습니다. 계속할까요?')) acceptLatest(); }}>최신 DB 설정 불러오기</button></div></div>}</div>;
}
export function EditorFooter({ onClose, onSave, label = '저장', disabled = false, children }: { onClose: () => void; onSave: () => void; label?: string; disabled?: boolean; children?: ReactNode }) {
  const { saving } = useSite();
  return <div className="editor-footer">{children}<button type="button" className="secondary" disabled={saving} onClick={onClose}>취소</button><button type="button" className="primary" disabled={disabled || saving} onClick={onSave}>{saving ? 'DB에 저장 중…' : label}</button></div>;
}
export function newFilm(): Film { return { id: `video-${crypto.randomUUID()}`, title: '', description: '', category: '', year: '', duration: '', thumbnail: '', alt: '', type: 'direct', url: '', visible: true }; }
export function VideoFields({ video, onChange, styles, onStyle, uploads }: { video: Film; onChange: (value: Film) => void; styles: Record<string, TextStyle>; onStyle: (key: string, value: TextStyle) => void; uploads: ReturnType<typeof useUploads> }) {
  const { effective } = useSite();
  const set = (key: keyof Film, value: string | boolean) => onChange({ ...video, [key]: value, thumbnailMode: key === 'type' ? (value === 'youtube' ? 'auto' : 'manual') : video.type === 'youtube' ? 'auto' : video.thumbnailMode });
  return <>
    <p className="field-id">고유 ID: {video.id}</p><Field label="영상 제목" value={video.title} onChange={v => set('title', v)} /><Field label="영상 설명" value={video.description} onChange={v => set('description', v)} multiline />
    <div className="form-row"><Field label="분류" value={video.category} onChange={v => set('category', v)} /><Field label="제작 연도" value={video.year} onChange={v => set('year', v)} /><Field label="표시용 재생시간" value={video.duration} onChange={v => set('duration', v)} /></div>
    <label className="field"><span>영상 종류</span><select aria-label="영상 종류" value={video.type} onChange={e => set('type', e.target.value)}><option value="direct">직접 재생 영상 URL</option><option value="youtube">YouTube</option></select></label>
    <Field label="영상 주소" value={video.url} onChange={v => set('url', v)} help="YouTube watch / 공유 / Shorts / embed / live, 또는 직접 재생 가능한 HTTP(S) 주소" />
    {video.type === 'youtube' ? <div className="thumbnail-preview"><FilmThumbnail film={{ ...video, thumbnailMode: 'auto' }} /><span>현재 YouTube 주소의 자동 썸네일</span></div> : <ImageFields label="썸네일" url={video.thumbnail} alt={video.alt} onUrl={v => set('thumbnail', v)} onAlt={v => set('alt', v)} uploads={uploads} />}
    {(['title', 'description', 'category', 'year', 'duration'] as const).map((field, i) => { const key = `videos.${video.id}.${field}`, label = ['영상 제목', '영상 설명', '분류', '제작 연도', '표시용 재생시간'][i]; return <details key={key}><summary>{label} 글자 스타일</summary><TextStyleFields value={styles[key] ?? {}} onChange={v => onStyle(key, v)} label={label} defaultSize={field === 'title' ? CARD_TITLE_SIZE : undefined} />{(['desktop','mobile'] as const).map(device => <p key={device} className={`text-sample ${device === 'mobile' ? 'mobile-sample' : ''}`} style={{ fontFamily: FONTS[styles[key]?.font ?? effective.typography.defaultFont].family, fontSize: styles[key]?.[device] ?? (field === 'title' ? CARD_TITLE_SIZE : undefined) }}>{device === 'desktop' ? 'PC' : '모바일'}: {video[field]}</p>)}</details>; })}
    <label className="check-field"><input type="checkbox" checked={video.visible} onChange={e => set('visible', e.target.checked)} />영상 표시</label>
  </>;
}
export function validateFilm(video: Film): Film {
  const result = videoSchema.safeParse(video);
  if (!result.success) throw new ConfigError('영상 입력값을 확인하세요.', result.error.issues.map(i => ({ path: i.path.map(String).join('.'), message: i.message })));
  return result.data;
}
export function VideoSelect({ label, value, config, onChange }: { label: string; value: string | null; config: SiteConfig; onChange: (value: string | null) => void }) {
  return <label className="field"><span>{label}</span><select aria-label={label} value={value || ''} onChange={e => onChange(e.target.value || null)}><option value="">연결 안 함</option>{Object.values(config.videos).map(v => <option key={v.id} value={v.id}>{v.title}{v.visible ? '' : ' (숨김)'}</option>)}</select></label>;
}
