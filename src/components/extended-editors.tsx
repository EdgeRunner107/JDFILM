'use client';
import { useEffect, useState } from 'react';
import { FONT_IDS, INITIAL_LOGO, configSchema, type SiteConfig } from '@/lib/config-schema';
import { cloneConfig } from '@/lib/default-config';
import { FONTS } from '@/lib/typography';
import { useSite } from './site-provider';
import { Modal } from './modal';
import { Field, Errors, EditorFooter } from './editor-fields';
import { ImageFields, useUploads } from './image-fields';

export function ExtendedEditor({ type, onClose }: { type: 'logo' | 'section' | 'font'; onClose: () => void }) {
  const { config, commit, setPreview, setRecoveryDraft } = useSite();
  const [draft, setDraft] = useState(() => cloneConfig(config)), [name, setName] = useState(''), [error, setError] = useState<unknown>();
  const uploads = useUploads();
  const dirty = JSON.stringify(draft) !== JSON.stringify(config) || !!name;
  useEffect(() => () => setPreview(null), [setPreview]);
  useEffect(() => { if (dirty) setRecoveryDraft(draft); }, [draft, dirty, setRecoveryDraft]);
  function preview() { const parsed = configSchema.safeParse(draft); if (!parsed.success) { setError(new Error(parsed.error.issues.map(i => i.message).join('\n'))); return; } setPreview(parsed.data, 'edit'); }
  async function save() {
    if (uploads.busy) return;
    let next = draft;
    if (type === 'section') next = { ...draft, sections: [...draft.sections, { id: `section-${crypto.randomUUID()}`, title: name.trim(), order: Math.max(-1, ...draft.sections.map(s => s.order)) + 1, visible: true, videoIds: [] }] };
    try { uploads.preserve(); await commit(next); uploads.confirmed(); onClose(); } catch (e) { setError(e); }
  }
  return <Modal title={{ logo: '로고 편집', section: '영상 섹션 추가', font: '전체 기본 폰트' }[type]} onClose={onClose} busy={uploads.busy} className="editor-modal" dirty={dirty}>
    <div className="editor-body">
      {type === 'font' && <label className="field"><span>전체 기본 폰트</span><select aria-label="전체 기본 폰트" value={draft.typography.defaultFont} onChange={e => setDraft(c => ({ ...c, typography: { ...c.typography, defaultFont: e.target.value as SiteConfig['typography']['defaultFont'] } }))}>{FONT_IDS.map(id => <option key={id} value={id}>{FONTS[id].label}</option>)}</select><small>개별 폰트 설정이 없는 모든 공개 문구에 적용됩니다. 글자 크기와 굵기는 유지합니다.</small></label>}
      {type === 'section' && <Field label="새 섹션 이름" value={name} onChange={setName} help="WORK 영상 목록의 맨 아래에 추가됩니다. 영상은 생성 후 목록 편집에서 연결하세요." />}
      {type === 'logo' && <><ImageFields label="로고 이미지" url={draft.logo.url} alt={draft.logo.alt} onUrl={url => setDraft(c => ({ ...c, logo: { ...c.logo, url } }))} onAlt={alt => setDraft(c => ({ ...c, logo: { ...c.logo, alt } }))} uploads={uploads} />
        <label className="check-field"><input type="checkbox" checked={draft.logo.visible} onChange={e => setDraft(c => ({ ...c, logo: { ...c.logo, visible: e.target.checked } }))} />로고 표시</label>
        <div className="form-row">{(['desktopHeight', 'mobileHeight'] as const).map(key => <label className="field" key={key}><span>{key === 'desktopHeight' ? 'PC' : '모바일'} 높이 (px)</span><input type="number" aria-label={`로고 ${key === 'desktopHeight' ? 'PC' : '모바일'} 높이`} min="12" max={key === 'desktopHeight' ? 120 : 80} value={draft.logo[key]} onChange={e => setDraft(c => ({ ...c, logo: { ...c.logo, [key]: Number(e.target.value) } }))} /></label>)}</div>
        <button className="secondary" onClick={() => setDraft(c => ({ ...c, logo: { ...INITIAL_LOGO } }))}>첨부 로고로 복원</button></>}
      <Errors error={error} />
    </div>
    <EditorFooter onClose={onClose} onSave={save} disabled={uploads.busy} label={type === 'section' ? '섹션 생성' : '저장'}>{type !== 'section' && <button className="secondary" disabled={uploads.busy} onClick={preview}>페이지에서 미리보기</button>}</EditorFooter>
  </Modal>;
}
