'use client';

import { useEffect, useMemo, useState } from 'react';
import { colorSchema, configSchema, type TextStyle, type Film, type SiteConfig, videoUses } from '@/lib/config-schema';
import { cloneConfig } from '@/lib/default-config';
import { ConfigError, downloadJson, exportConfig, importConfig } from '@/lib/config-storage';
import { useSite } from './site-provider';
import { type TextEdit, type TextPath } from './editable';
import { Modal } from './modal';
import { EditorFooter, Errors, Field, newFilm, validateFilm, VideoFields, VideoSelect } from './editor-fields';
import { FilmThumbnail } from './film-card';
import { ExtendedEditor } from './extended-editors';
import { TextStyleFields } from './text-style-fields';
import { FONTS, textKey } from '@/lib/typography';
import { useUploads } from './image-fields';
import { AboutImagesEditor } from './about-images-editor';
import { SiteSharingEditor } from './site-sharing-editor';

export type EditorState = { type: 'login' } | { type: 'text'; edit: TextEdit } | { type: 'color' } | { type: 'grid' } | { type: 'list'; sectionId: string } | { type: 'video'; videoId: string } | { type: 'import' } | { type: 'page'; pageId: 'about' | 'reel' | 'contact' } | { type: 'logo' | 'section' | 'font' | 'sharing' } | {type:'images';imageId?:string;addPhoto?:boolean};
function updateAt(config: SiteConfig, path: TextPath, value: string): SiteConfig {
  const next = cloneConfig(config);
  let node: unknown = next;
  for (const key of path.slice(0, -1)) node = (node as Record<string | number, unknown>)[key];
  (node as Record<string | number, unknown>)[path[path.length - 1]] = value;
  return next;
}
function useDraftRecovery(draft: SiteConfig, dirty: boolean) {
  const { setRecoveryDraft } = useSite();
  useEffect(() => { if (dirty) setRecoveryDraft(draft); }, [draft, dirty, setRecoveryDraft]);
}
export function Editors({ editor, onClose }: { editor: EditorState; onClose: () => void }) {
  switch (editor.type) {
    case 'logo': case 'section': case 'font': return <ExtendedEditor type={editor.type} onClose={onClose} />;
    case 'images': return <AboutImagesEditor imageId={editor.imageId} addPhoto={editor.addPhoto} onClose={onClose}/>;
    case 'sharing': return <SiteSharingEditor onClose={onClose}/>;
    case 'login': return <LoginEditor onClose={onClose} />;
    case 'text': return <TextEditor edit={editor.edit} onClose={onClose} />;
    case 'color': return <ColorEditor onClose={onClose} />;
    case 'grid': return <GridEditor onClose={onClose} />;
    case 'list': return <ListEditor sectionId={editor.sectionId} onClose={onClose} />;
    case 'video': return <VideoEditor videoId={editor.videoId} onClose={onClose} />;
    case 'import': return <ImportEditor onClose={onClose} />;
    case 'page': return <PageEditor pageId={editor.pageId} onClose={onClose} />;
  }
}
function LoginEditor({ onClose }: { onClose: () => void }) {
  const { login } = useSite(); const [email, setEmail] = useState(''), [value, setValue] = useState(''), [error, setError] = useState<unknown>(), [busy, setBusy] = useState(false);
  const submit = async () => { if (busy) return; setBusy(true); try { await login(email, value); onClose(); } catch (e) { setError(e); } finally { setBusy(false); } };
  return <Modal title="관리자 로그인" onClose={onClose} className="editor-modal small-modal"><form onSubmit={e => { e.preventDefault(); void submit(); }}><fieldset disabled={busy} className="modal-content"><div className="editor-body"><p className="editor-help">Supabase에 등록된 지정 관리자 계정으로 로그인하세요.</p><Field label="관리자 이메일" value={email} onChange={setEmail} type="email" /><Field label="관리자 비밀번호" value={value} onChange={setValue} type="password" /><Errors error={error} /></div><EditorFooter onClose={onClose} onSave={submit} label={busy ? '로그인 중…' : '로그인'} disabled={busy} /></fieldset></form></Modal>;
}
function TextEditor({ edit, onClose }: { edit: TextEdit; onClose: () => void }) {
  const { config, commit, setPreview } = useSite(); const [value, setValue] = useState(edit.value), [error, setError] = useState<unknown>();
  const key = textKey(config, edit.path), [style, setStyle] = useState<TextStyle>(() => config.typography.styles[key] ?? {});
  const defaultSize = key === 'pages.about.description' ? 26 : key === 'pages.about.body' ? 15 : key === 'pages.about.eyebrow' || /^pages\.about\.areas\.[A-Za-z0-9_-]+\.label$/.test(key) ? 12 : key === 'pages.about.contactLabel' ? 16 : undefined;
  const draft = useMemo(() => ({ ...updateAt(config, edit.path, value), typography: { ...config.typography, styles: { ...config.typography.styles, [key]: style } } }), [config, edit.path, value, key, style]);
  const dirty = value !== edit.value || JSON.stringify(style) !== JSON.stringify(config.typography.styles[key] ?? {});
  useDraftRecovery(draft, dirty);
  useEffect(() => () => setPreview(null), [setPreview]);
  const save = async () => { try { await commit(draft); onClose(); } catch (e) { setError(e); } };
  return <Modal title={`${edit.label} 편집`} onClose={onClose} className="editor-modal" dirty={dirty}><div className="editor-body"><Field label={edit.label} value={value} onChange={setValue} multiline={edit.multiline} /><TextStyleFields label={edit.label} value={style} onChange={setStyle} defaultSize={defaultSize} /><div className="text-sample" style={{ fontFamily: FONTS[style.font ?? config.typography.defaultFont].family, fontSize: style.desktop ?? defaultSize }}>PC 미리보기: {value}</div><div className="text-sample mobile-sample" style={{ fontFamily: FONTS[style.font ?? config.typography.defaultFont].family, fontSize: style.mobile ?? defaultSize }}>모바일 미리보기: {value}</div><Errors error={error} /></div><EditorFooter onClose={onClose} onSave={save}><button className="secondary" onClick={() => { const parsed = configSchema.safeParse(draft); if (parsed.success) setPreview(parsed.data, 'edit'); else setError(new ConfigError('내용과 글자 크기를 확인하세요.', parsed.error.issues.map(i => ({ path: i.path.join('.'), message: i.message })))); }}>페이지에서 미리보기</button></EditorFooter></Modal>;
}
function ColorEditor({ onClose }: { onClose: () => void }) {
  const { config, commit, setPreview } = useSite(); const [value, setValue] = useState(config.theme.background), [error, setError] = useState<unknown>();
  useEffect(() => () => setPreview(null), [setPreview]);
  const draft = useMemo(() => ({ ...config, theme: { ...config.theme, background: value, navigation: value } }), [config, value]);
  useDraftRecovery(draft, value !== config.theme.background);
  function change(value: string) {
    setValue(value); setError(undefined);
    if (colorSchema.safeParse(value).success) setPreview({ ...config, theme: { ...config.theme, background: value, navigation: value } }, 'color');
  }
  const save = async () => { try { if (!colorSchema.safeParse(value).success) throw new ConfigError('#RRGGBB 형식의 HEX 색상을 입력하세요.'); await commit(draft); onClose(); } catch (e) { setError(e); } };
  return <Modal title="배경색 편집" onClose={onClose} className="editor-modal small-modal" dirty={value !== config.theme.background}><div className="editor-body"><div className="color-inputs"><label>컬러 선택기<input aria-label="컬러 선택기" type="color" value={/^#[a-f\d]{6}$/i.test(value) ? value : '#000000'} onChange={e => change(e.target.value)} /></label><Field label="HEX 색상" value={value} onChange={change} /></div><div className="color-preview" style={{ background: colorSchema.safeParse(value).success ? value : config.theme.background }}>{config.pages.work.title}</div><p className="editor-help">뒤쪽 페이지에서 미리 볼 수 있습니다. 취소하면 기존 색상으로 돌아갑니다.</p><Errors error={error} /></div><EditorFooter onClose={onClose} onSave={save} /></Modal>;
}
function GridEditor({ onClose }: { onClose: () => void }) {
  const { config, commit } = useSite(); const [grid, setGrid] = useState(() => cloneConfig(config).pages.work.grid), [error, setError] = useState<unknown>();
  const draft = useMemo(() => ({ ...config, pages: { ...config.pages, work: { ...config.pages.work, grid } } }), [config, grid]);
  useDraftRecovery(draft, JSON.stringify(grid) !== JSON.stringify(config.pages.work.grid));
  const save = async () => { try { await commit(draft); onClose(); } catch (e) { setError(e); } };
  function move(index: number, delta: number) { const values = [...grid.small], other = index + delta; if (other < 0 || other >= values.length) return; [values[index], values[other]] = [values[other], values[index]]; setGrid({ ...grid, small: values }); }
  return <Modal title="대표 영상 편집" onClose={onClose} className="editor-modal grid-editor" dirty={JSON.stringify(grid) !== JSON.stringify(config.pages.work.grid)}><div className="editor-body"><p className="editor-help">같은 영상을 여러 위치에 연결할 수 있습니다. 새 영상은 목록 편집에서 등록하세요.</p><label className="check-field"><input type="checkbox" checked={grid.visible} onChange={e => setGrid({ ...grid, visible: e.target.checked })} />대표 영상 그리드 표시</label><div className="slot featured-slot"><VideoSelect label="왼쪽 큰 대표 영상" value={grid.featured} config={config} onChange={featured => setGrid({ ...grid, featured })} />{grid.featured && <FilmThumbnail film={config.videos[grid.featured]} />}</div><div className="slot-grid">{grid.small.map((id, i) => <div className="slot" key={i}><VideoSelect label={`작은 영상 ${i + 1}`} value={id} config={config} onChange={value => setGrid({ ...grid, small: grid.small.map((id, j) => j === i ? value : id) })} /><div className="row-buttons"><button className="secondary" disabled={i === 0} onClick={() => move(i, -1)}>위로</button><button className="secondary" disabled={i === 3} onClick={() => move(i, 1)}>아래로</button></div></div>)}</div><Errors error={error} /></div><EditorFooter onClose={onClose} onSave={save} label="대표 영상 저장" /></Modal>;
}
function VideoEditor({ videoId, onClose }: { videoId: string; onClose: () => void }) {
  const { config, commit } = useSite(); const uploads = useUploads(); const [styles, setStyles] = useState(() => config.typography.styles); const [video, setVideo] = useState<Film>(() => ({ ...config.videos[videoId] })), [error, setError] = useState<unknown>();
  const draft = useMemo(() => ({ ...config, typography: { ...config.typography, styles }, videos: { ...config.videos, [videoId]: video } }), [config, videoId, video, styles]);
  useDraftRecovery(draft, JSON.stringify(draft) !== JSON.stringify(config));
  const save = async () => { try { if (uploads.busy) return; const valid = validateFilm(video); uploads.preserve(); await commit({ ...draft, videos: { ...draft.videos, [videoId]: valid } }); uploads.confirmed(); onClose(); } catch (e) { setError(e); } };
  return <Modal title="영상 정보 편집" onClose={onClose} busy={uploads.busy} className="editor-modal" dirty={JSON.stringify(draft) !== JSON.stringify(config)}><div className="editor-body"><p className="editor-help">사용 위치: {videoUses(config, videoId).join(' / ') || '연결된 위치 없음'}. 저장하면 모든 위치에 함께 반영됩니다.</p><VideoFields video={video} onChange={setVideo} styles={styles} onStyle={(key, value) => setStyles(s => ({ ...s, [key]: value }))} uploads={uploads} /><Errors error={error} /></div><EditorFooter onClose={onClose} onSave={save} /></Modal>;
}
function ListEditor({ sectionId, onClose }: { sectionId: string; onClose: () => void }) {
  const { config, commit } = useSite(); const uploads = useUploads(); const [draft, setDraft] = useState(() => cloneConfig(config));
  const [formVideo, setFormVideo] = useState<Film>(newFilm), [selected, setSelected] = useState<string | null>(null), [catalog, setCatalog] = useState('');
  const [error, setError] = useState<unknown>(), [notice, setNotice] = useState('');
  const section = draft.sections.find(s => s.id === sectionId)!;
  const ordered = [...draft.sections].sort((a, b) => a.order - b.order), sectionPosition = ordered.findIndex(s => s.id === sectionId);
  function moveSection(delta: number) { const other = sectionPosition + delta; if (other < 0 || other >= ordered.length) return; [ordered[sectionPosition], ordered[other]] = [ordered[other], ordered[sectionPosition]]; setDraft(c => ({ ...c, sections: ordered.map((s, order) => ({ ...s, order })) })); }
  const formChanged = selected ? JSON.stringify(formVideo) !== JSON.stringify(draft.videos[selected]) : !!(formVideo.title || formVideo.url || formVideo.description || formVideo.category || formVideo.year || formVideo.duration || formVideo.thumbnail || formVideo.alt || formVideo.type !== 'direct' || !formVideo.visible);
  const dirty = JSON.stringify(draft) !== JSON.stringify(config) || formChanged;
  const recovery = useMemo(() => formChanged ? { ...draft, videos: { ...draft.videos, [formVideo.id]: formVideo } } : draft, [draft, formChanged, formVideo]);
  useDraftRecovery(recovery, dirty);
  function updateList(ids: string[]) { setDraft(c => ({ ...c, sections: c.sections.map(s => s.id === sectionId ? { ...s, videoIds: ids } : s) })); }
  function move(i: number, delta: number) { const ids = [...section.videoIds], other = i + delta; if (other < 0 || other >= ids.length) return; [ids[i], ids[other]] = [ids[other], ids[i]]; updateList(ids); }
  function select(id: string) { if (formChanged && !confirm('적용하지 않은 영상 입력값을 버리고 다른 영상을 편집할까요?')) return; setSelected(id); setFormVideo({ ...draft.videos[id] }); setError(undefined); setNotice(''); }
  function applyVideo() {
    try {
      const valid = validateFilm(formVideo);
      setDraft(c => ({ ...c, videos: { ...c.videos, [valid.id]: valid }, sections: c.sections.map(s => s.id === sectionId && !s.videoIds.includes(valid.id) ? { ...s, videoIds: [...s.videoIds, valid.id] } : s) }));
      setSelected(null); setFormVideo(newFilm()); setNotice('편집 중인 목록에 반영했습니다. 목록 저장을 눌러야 DB에 저장됩니다.'); setError(undefined);
    } catch (e) { setError(e); }
  }
  function removeSource(id: string) {
    const uses = videoUses(draft, id);
    if (uses.length) { setError(new ConfigError(`영상 원본을 삭제할 수 없습니다. 먼저 모든 연결을 해제하세요. 사용 위치: ${uses.join(' / ')}`)); return; }
    if (!confirm('연결되지 않은 영상 원본을 편집 중인 데이터에서 삭제할까요? 목록 저장 전까지는 취소할 수 있습니다.')) return;
    const videos = { ...draft.videos }; delete videos[id]; setDraft({ ...draft, videos }); setCatalog(''); setSelected(null); setFormVideo(newFilm()); setNotice('영상 원본을 초안에서 삭제했습니다.'); setError(undefined);
  }
  async function save() {
    try { if (uploads.busy) return; if (formChanged) throw new ConfigError('오른쪽 영상 입력값을 먼저 “목록에 추가” 또는 “수정 적용”으로 반영하세요.'); uploads.preserve(); await commit(draft); uploads.confirmed(); onClose(); } catch (e) { setError(e); }
  }
  return <Modal title="영상 목록 편집" onClose={onClose} busy={uploads.busy} className="editor-modal list-editor" dirty={dirty}>
    <div className="list-editor-layout"><div className="list-panel"><h3>{section.title}</h3><div className="row-buttons"><button className="secondary" disabled={sectionPosition === 0} onClick={() => moveSection(-1)}>섹션 위로</button><button className="secondary" disabled={sectionPosition === ordered.length - 1} onClick={() => moveSection(1)}>섹션 아래로</button><button className="secondary danger" onClick={async () => { if (!confirm('이 섹션을 삭제해 DB에 저장할까요? 영상 원본과 다른 섹션은 보존됩니다.')) return; try { uploads.preserve(); await commit({ ...draft, sections: draft.sections.filter(s => s.id !== sectionId) }); uploads.confirmed(); onClose(); } catch (e) { setError(e); } }}>섹션 삭제</button></div><label className="check-field"><input type="checkbox" checked={section.visible} onChange={e => setDraft(c => ({ ...c, sections: c.sections.map(s => s.id === sectionId ? { ...s, visible: e.target.checked } : s) }))} />섹션 표시</label><p className="editor-help">삭제는 이 목록의 연결만 해제합니다. 영상 원본과 다른 위치는 유지됩니다.</p>
      <ol className="editing-film-list">{section.videoIds.map((id, i) => { const v = draft.videos[id]; return <li key={id} className={selected === id ? 'selected' : ''} data-video-id={id}><div className="editing-thumb"><FilmThumbnail film={v} /></div><div className="editing-film-info"><strong>{v.title}</strong><small>{v.category} {v.year}</small><div className="row-buttons"><button className="secondary" aria-label={`${v.title} 위로`} disabled={i === 0} onClick={() => move(i, -1)}>위로</button><button className="secondary" aria-label={`${v.title} 아래로`} disabled={i === section.videoIds.length - 1} onClick={() => move(i, 1)}>아래로</button><button className="secondary" aria-label={`${v.title} 수정`} onClick={() => select(id)}>수정</button><button className="danger secondary" aria-label={`${v.title} 목록에서 삭제`} onClick={() => { updateList(section.videoIds.filter(x => x !== id)); setNotice('이 목록에서 연결을 해제했습니다. 영상 원본은 유지됩니다.'); }}>삭제</button></div></div></li>; })}</ol>
      {!section.videoIds.length && <p className="empty-list">아직 영상이 없습니다. 새 영상을 추가하거나 기존 영상을 연결하세요.</p>}
      <div className="catalog"><h4>등록된 영상 연결 · 원본 관리</h4><label className="field"><span>등록된 영상</span><select aria-label="등록된 영상" value={catalog} onChange={e => setCatalog(e.target.value)}><option value="">영상 선택</option>{Object.values(draft.videos).map(v => <option key={v.id} value={v.id}>{v.title}{section.videoIds.includes(v.id) ? ' (연결됨)' : ''}</option>)}</select></label><div className="row-buttons"><button className="secondary" disabled={!catalog || section.videoIds.includes(catalog)} onClick={() => updateList([...section.videoIds, catalog])}>기존 영상 연결</button><button className="secondary" disabled={!catalog} onClick={() => select(catalog)}>영상 수정</button><button className="secondary danger" disabled={!catalog} onClick={() => removeSource(catalog)}>영상 원본 삭제</button></div></div>
    </div><div className="video-form-panel"><div className="panel-heading"><h3>{selected ? '영상 수정' : '새 영상 추가'}</h3>{selected && <button className="secondary" onClick={() => { setSelected(null); setFormVideo(newFilm()); setError(undefined); }}>새 영상</button>}</div><VideoFields video={formVideo} onChange={setFormVideo} styles={draft.typography.styles} onStyle={(key, value) => setDraft(c => ({ ...c, typography: { ...c.typography, styles: { ...c.typography.styles, [key]: value } } }))} uploads={uploads} /><button className="primary" onClick={applyVideo}>{selected ? '수정 적용' : '목록에 추가'}</button><p className="editor-help">추가 · 수정은 이 창의 초안에만 반영됩니다.</p></div></div>
    <div className="list-messages"><Errors error={error} />{notice && <p className="editor-notice" role="status">{notice}</p>}</div><EditorFooter onClose={onClose} onSave={save} label="목록 저장" />
  </Modal>;
}
function ImportEditor({ onClose }: { onClose: () => void }) {
  const { setPreview } = useSite(); const [incoming, setIncoming] = useState<SiteConfig | null>(null), [error, setError] = useState<unknown>();
  async function load(file?: File) { if (!file) return; setIncoming(null); try { setIncoming(await importConfig(file)); setError(undefined); } catch (e) { setError(e); } }
  return <Modal title="JSON 불러오기" onClose={onClose} className="editor-modal"><div className="editor-body"><p className="editor-help">파일을 검증하고 미리 본 다음 적용하세요. 현재 설정은 적용 전까지 유지됩니다.</p><label className="field"><span>설정 JSON 파일</span><input aria-label="설정 JSON 파일" type="file" accept=".json,application/json" onChange={e => { void load(e.target.files?.[0]); e.target.value = ''; }} /></label><Errors error={error} />{incoming && <div className="import-preview" style={{ background: incoming.theme.background, color: incoming.theme.text }}><strong>{incoming.site.brand}</strong><h3>{incoming.pages.work.title}</h3><p>영상 {Object.keys(incoming.videos).length}개 · 섹션 {incoming.sections.length}개</p><div>{Object.values(incoming.videos).slice(0, 3).map(v => <FilmThumbnail key={v.id} film={v} />)}</div></div>}</div><EditorFooter onClose={onClose} onSave={() => { if (incoming) { setPreview(incoming); onClose(); } }} label="페이지에서 미리보기" disabled={!incoming} /></Modal>;
}
function PageEditor({ pageId, onClose }: { pageId: 'about' | 'reel' | 'contact'; onClose: () => void }) {
  const { config, commit } = useSite(); const [draft, setDraft] = useState(() => cloneConfig(config)), [error, setError] = useState<unknown>();
  useDraftRecovery(draft, JSON.stringify(draft) !== JSON.stringify(config));
  const save = async () => { try { await commit(draft); onClose(); } catch (e) { setError(e); } };
  return <Modal title={`${pageId.toUpperCase()} 콘텐츠 편집`} onClose={onClose} className="editor-modal" dirty={JSON.stringify(draft) !== JSON.stringify(config)}><div className="editor-body">
    {pageId === 'about' && <><Field label="프로필 이미지 주소" value={draft.pages.about.image} onChange={image => setDraft(c => ({ ...c, pages: { ...c.pages, about: { ...c.pages.about, image } } }))} /><Field label="프로필 이미지 대체 텍스트" value={draft.pages.about.imageAlt} onChange={imageAlt => setDraft(c => ({ ...c, pages: { ...c.pages, about: { ...c.pages.about, imageAlt } } }))} /></>}
    {pageId === 'reel' && <><VideoSelect label="쇼릴 영상" value={draft.pages.reel.videoId} config={draft} onChange={videoId => setDraft(c => ({ ...c, pages: { ...c.pages, reel: { ...c.pages.reel, videoId } } }))} /><Field label="쇼릴 썸네일 주소" value={draft.pages.reel.thumbnail} onChange={thumbnail => setDraft(c => ({ ...c, pages: { ...c.pages, reel: { ...c.pages.reel, thumbnail } } }))} /></>}
    {pageId === 'contact' && <><Field label="이메일" value={draft.pages.contact.email} onChange={email => setDraft(c => ({ ...c, pages: { ...c.pages, contact: { ...c.pages.contact, email } } }))} /><Field label="연락처" value={draft.pages.contact.phone} onChange={phone => setDraft(c => ({ ...c, pages: { ...c.pages, contact: { ...c.pages.contact, phone } } }))} />{draft.pages.contact.links.map((l, i) => <div className="link-editor" key={i}><Field label={`링크 ${i + 1} 이름`} value={l.label} onChange={label => setDraft(c => ({ ...c, pages: { ...c.pages, contact: { ...c.pages.contact, links: c.pages.contact.links.map((x, j) => j === i ? { ...x, label } : x) } } }))} /><Field label={`링크 ${i + 1} URL`} value={l.url} onChange={url => setDraft(c => ({ ...c, pages: { ...c.pages, contact: { ...c.pages.contact, links: c.pages.contact.links.map((x, j) => j === i ? { ...x, url } : x) } } }))} /><label className="check-field"><input type="checkbox" checked={l.newTab} onChange={e => setDraft(c => ({ ...c, pages: { ...c.pages, contact: { ...c.pages.contact, links: c.pages.contact.links.map((x, j) => j === i ? { ...x, newTab: e.target.checked } : x) } } }))} />새 창에서 열기</label><button className="secondary danger" onClick={() => setDraft(c => ({ ...c, pages: { ...c.pages, contact: { ...c.pages.contact, links: c.pages.contact.links.filter((_, j) => j !== i) } } }))}>링크 삭제</button></div>)}<button className="secondary" onClick={() => setDraft(c => ({ ...c, pages: { ...c.pages, contact: { ...c.pages.contact, links: [...c.pages.contact.links, { id: `link-${crypto.randomUUID()}`, label: '', url: '', newTab: true }] } } }))}>외부 링크 추가</button></>}
    <Errors error={error} /></div><EditorFooter onClose={onClose} onSave={save} /></Modal>;
}
export function ImportConfirmation() {
  const { preview, previewKind, setPreview, commit, saving } = useSite(); const [error, setError] = useState<unknown>();
  if (!preview || previewKind !== 'import') return null;
  return <div className="import-confirmation" role="region" aria-label="불러온 JSON 적용"><p>불러온 JSON 미리보기 · DB에 저장하기 전입니다.</p><div><button className="secondary" disabled={saving} onClick={() => { setPreview(null); setError(undefined); }}>미리보기 취소</button><button className="primary" disabled={saving} onClick={async () => { try { await commit(preview); setError(undefined); } catch (e) { setError(e); } }}>{saving ? 'DB에 저장 중…' : 'DB에 적용'}</button></div><Errors error={error} /></div>;
}
export function ExportButton() {
  const { config } = useSite(); return <button className="toolbar-button" onClick={() => downloadJson(exportConfig(config))}>JSON 내보내기</button>;
}
