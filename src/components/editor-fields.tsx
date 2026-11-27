'use client';

import { type ReactNode } from 'react';
import { ConfigError } from '@/lib/config-storage';
import { type ConfigIssue, type Film, type SiteConfig, videoSchema } from '@/lib/config-schema';
export function Field({ label, value, onChange, multiline = false, help, type = 'text' }: { label: string; value: string; onChange: (value: string) => void; multiline?: boolean; help?: string; type?: string }) {
  return <label className="field"><span>{label}</span>{multiline ? <textarea aria-label={label} value={value} onChange={e => onChange(e.target.value)} rows={4} /> : <input aria-label={label} type={type} value={value} onChange={e => onChange(e.target.value)} />}{help && <small>{help}</small>}</label>;
}
export function Errors({ error }: { error: unknown }) {
  if (!error) return null;
  const message = error instanceof Error ? error.message : String(error);
  const issues: ConfigIssue[] = error instanceof ConfigError ? error.issues : [];
  return <div className="form-errors" role="alert"><p>{message}</p>{!!issues.length && <ul>{issues.map((i, n) => <li key={n}>{i.path}: {i.message}</li>)}</ul>}</div>;
}
export function EditorFooter({ onClose, onSave, label = '저장', disabled = false, children }: { onClose: () => void; onSave: () => void; label?: string; disabled?: boolean; children?: ReactNode }) {
  return <div className="editor-footer">{children}<button type="button" className="secondary" onClick={onClose}>취소</button><button type="button" className="primary" disabled={disabled} onClick={onSave}>{label}</button></div>;
}
export function newFilm(): Film { return { id: `video-${crypto.randomUUID()}`, title: '', description: '', category: '', year: '', duration: '', thumbnail: '', alt: '', type: 'direct', url: '', visible: true }; }
export function VideoFields({ video, onChange }: { video: Film; onChange: (value: Film) => void }) {
  const set = (key: keyof Film, value: string | boolean) => onChange({ ...video, [key]: value });
  return <>
    <p className="field-id">고유 ID: {video.id}</p><Field label="영상 제목" value={video.title} onChange={v => set('title', v)} /><Field label="영상 설명" value={video.description} onChange={v => set('description', v)} multiline />
    <div className="form-row"><Field label="분류" value={video.category} onChange={v => set('category', v)} /><Field label="제작 연도" value={video.year} onChange={v => set('year', v)} /><Field label="표시용 재생시간" value={video.duration} onChange={v => set('duration', v)} /></div>
    <label className="field"><span>영상 종류</span><select aria-label="영상 종류" value={video.type} onChange={e => set('type', e.target.value)}><option value="direct">직접 재생 영상 URL</option><option value="youtube">YouTube</option></select></label>
    <Field label="영상 주소" value={video.url} onChange={v => set('url', v)} help="YouTube watch / 공유 / Shorts / embed, 또는 직접 재생 가능한 HTTP(S) 주소" />
    <Field label="썸네일 주소" value={video.thumbnail} onChange={v => set('thumbnail', v)} help="비워 두면 YouTube 기본 썸네일을 사용합니다. 글자 없는 원본 이미지를 등록하세요." /><Field label="썸네일 대체 텍스트" value={video.alt} onChange={v => set('alt', v)} />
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
