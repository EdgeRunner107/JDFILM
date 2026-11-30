'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { PUBLIC_PAGE_IDS, type Film, type PageId } from '@/lib/config-schema';
import { useSite } from './site-provider';
import { Editable, type TextEdit } from './editable';
import { FilmCard, SafeImage } from './film-card';
import { Carousel } from './carousel';
import { Editors, ExportButton, ImportConfirmation, type EditorState } from './editors';
import { PlayerModal } from './player-modal';
import { Errors } from './editor-fields';
import { downloadJson, importLegacyConfig } from '@/lib/config-storage';
import { ConfigBootScreen } from './config-boot-screen';

export function Portfolio() {
  const { resolved, preview } = useSite();
  return resolved || preview !== null ? <PortfolioContent /> : <ConfigBootScreen />;
}
function PortfolioContent() {
  const { config: saved, effective: config, ready, admin, signedIn, status, logout, reset, previewKind, source, loadError, authMessage, loading, saving, snapshot, reload, setPreview, recoveryDraft, setRecoveryDraft, editorEpoch, review } = useSite();
  const [page, setPage] = useState<PageId>('work'), [editor, setEditor] = useState<EditorState | null>(null), [playing, setPlaying] = useState<Film | null>(null), [error, setError] = useState<unknown>();
  const titleRef = useRef<HTMLHeadingElement>(null);
  const editing = admin && !loading && source === 'database' && previewKind !== 'import';
  useEffect(() => { setEditor(current => current?.type === 'login' ? current : null); }, [admin, editorEpoch]);
  useEffect(() => {
    const route = () => { const value = location.hash.slice(1); const valid = PUBLIC_PAGE_IDS.some(id => id === value); if (value && !valid) history.replaceState(null, '', `${location.pathname}${location.search}#work`); setPage(valid ? value as PageId : 'work'); setPlaying(null); window.scrollTo(0, 0); };
    route(); window.addEventListener('hashchange', route); return () => window.removeEventListener('hashchange', route);
  }, []);
  useEffect(() => { document.title = config.site.title; }, [config.site.title]);
  useEffect(() => {
    const node = titleRef.current; if (!node) return;
    const fit = () => { const style = config.typography.styles['pages.work.title']; if (style?.[matchMedia('(max-width:700px)').matches ? 'mobile' : 'desktop'] !== undefined) { node.style.fontSize = ''; node.style.whiteSpace = 'pre-wrap'; return; } node.style.fontSize = ''; node.style.whiteSpace = 'pre'; const size = parseFloat(getComputedStyle(node).fontSize), width = node.clientWidth; if (width && node.scrollWidth > width) { const adjusted = size * width / node.scrollWidth; node.style.fontSize = `${Math.max(28, adjusted)}px`; if (adjusted < 28) node.style.whiteSpace = 'pre-wrap'; } };
    const observer = new ResizeObserver(fit); observer.observe(node.parentElement!); fit(); return () => observer.disconnect();
  }, [page, config.pages.work.title, config.typography.styles, editing]);
  const textEdit = (edit: TextEdit) => setEditor({ type: 'text', edit });
  const editVideo = (film: Film) => setEditor({ type: 'video', videoId: film.id });
  const current = config.pages[page];
  const visible = (id: string | null) => id && config.videos[id]?.visible ? config.videos[id] : null;
  const featured = visible(config.pages.work.grid.featured), small = config.pages.work.grid.small.map(visible).filter((v): v is Film => !!v);
  const theme = Object.fromEntries(Object.entries(config.theme).map(([key, value]) => [`--${key}`, value])) as CSSProperties;
  const editText = (label: string, path: (string | number)[], value: string, child: React.ReactNode, multiline = false, className = '') => <Editable admin={editing} label={label} path={path} value={value} onEdit={textEdit} multiline={multiline} className={className}>{child}</Editable>;
  async function restore() { if (!confirm('프로젝트 기본 설정을 DB에 저장할까요? 모든 방문자에게 적용됩니다. 필요한 현재 설정은 먼저 JSON으로 내보내세요.')) return; try { await reset(); setError(undefined); } catch (e) { setError(e); } }
  return <div className={`site-shell ${editing ? 'admin-mode' : ''}`} style={{ ...theme, "--logo-desktop": `${config.logo.desktopHeight}px`, "--logo-mobile": `${config.logo.mobileHeight}px` } as CSSProperties}>
    {admin && <div className="admin-toolbar" role="region" aria-label="관리자 도구"><div className="toolbar-status"><strong>관리자 모드</strong><span role="status">{status}</span></div><div className="toolbar-actions"><button className="toolbar-button" disabled={previewKind === 'import' || saving || source !== 'database'} onClick={() => setEditor({ type: 'color' })}>배경색</button><button className="toolbar-button" disabled={saving} onClick={() => setEditor({ type: 'font' })}>기본 폰트</button><ExportButton /><button className="toolbar-button" disabled={previewKind === 'import' || saving} onClick={() => setEditor({ type: 'import' })}>JSON 불러오기</button><button className="toolbar-button" disabled={!!previewKind || saving} onClick={() => { try { setPreview(importLegacyConfig()); setError(undefined); } catch (e) { setError(e); } }}>기존 브라우저 설정 가져오기</button><button className="toolbar-button" disabled={previewKind === 'import' || saving} onClick={() => void restore()}>{source === 'empty' ? '기본 설정 DB 등록' : '기본 설정 복원'}</button>{recoveryDraft && <button className="toolbar-button" onClick={() => downloadJson(JSON.stringify(recoveryDraft, null, 2), 'site-config-unsaved-draft.json')}>보관한 초안 다운로드</button>}<button className="toolbar-button" disabled={saving} onClick={async () => { if ((previewKind || recoveryDraft) && !confirm('저장하지 않은 내용은 이 탭의 메모리에 보관하고 로그아웃할까요? 탭을 닫기 전 초안을 다운로드하세요.')) return; try { await logout(); setEditor(null); setError(undefined); } catch (e) { setError(e); } }}>로그아웃</button></div><p className="storage-scope">Supabase DB에 저장한 내용은 다른 방문자의 새 접속과 새로고침에도 적용됩니다. DB 버전 {snapshot?.revision}.</p></div>}
    {!loading && source !== 'database' && <div className="recovery-banner" role="alert"><p>{source === 'empty' ? 'DB의 config가 NULL입니다. 마지막으로 확인한 화면을 유지합니다. 지정된 관리자가 초기 설정을 등록해야 합니다.' : source === 'invalid' ? 'DB 설정이 현재 JSON 스키마와 맞지 않습니다. 마지막으로 확인한 화면을 유지하며 DB 원본은 변경하지 않았습니다.' : loadError?.message || 'DB 설정을 확인하지 못했습니다.'}</p>{snapshot?.kind === 'invalid' && <ul>{snapshot.issues.map((i, n) => <li key={n}>{i.path}: {i.message}</li>)}</ul>}<button className="toolbar-button" disabled={saving} onClick={() => void reload()}>DB 설정 다시 조회</button></div>}
    {authMessage && !admin && <div className="auth-notice" role="status">{authMessage}</div>}
    {!!error && <div className="toolbar-error"><Errors error={error} /></div>}
    <header className="site-header"><div className="brand-group">{config.logo.visible && config.logo.url && <a className="brand-logo" href={`#${config.site.brandPage}`} aria-label={config.logo.alt || config.site.brand}><SafeImage src={config.logo.url} alt={config.logo.alt} /></a>}{editText('브랜드', ['site', 'brand'], config.site.brand, <a className="brand" href={`#${config.site.brandPage}`}>{config.site.brand}</a>, false, 'brand-editable')}{editing && <button className="admin-button" onClick={() => setEditor({ type: 'logo' })}>로고 편집</button>}</div>
      <nav className="site-nav" aria-label="메인 메뉴">{[...config.navigation].filter(n => n.visible).sort((a, b) => a.order - b.order).map(n => {
        const i = config.navigation.findIndex(x => x.id === n.id);
        return <Editable key={n.id} admin={editing} label={`${n.target} 메뉴 이름`} path={['navigation', i, 'label']} value={n.label} onEdit={textEdit}><a href={n.type === 'internal' ? `#${n.target}` : n.target} className={n.type === 'internal' && n.target === page ? 'active' : undefined} aria-current={n.type === 'internal' && n.target === page ? 'page' : undefined} target={n.type === 'external' && n.newTab ? '_blank' : undefined} rel={n.type === 'external' && n.newTab ? 'noopener noreferrer' : undefined}>{n.label}</a></Editable>;
      })}</nav>
    </header>
    <main>
      {page === 'work' ? <>
        <section className="intro" aria-labelledby="intro-title">{editText('메인 제목', ['pages', 'work', 'title'], config.pages.work.title, <h1 ref={titleRef} id="intro-title">{config.pages.work.title}</h1>)}
          <div className="intro-sub">{editText('왼쪽 소개 문구', ['pages', 'work', 'introLeft'], config.pages.work.introLeft, <p>{config.pages.work.introLeft}</p>, true)}{editText('오른쪽 소개 문구', ['pages', 'work', 'introRight'], config.pages.work.introRight, <p>{config.pages.work.introRight}</p>, true)}</div>
          {(config.pages.work.description || editing) && editText('WORK 설명', ['pages', 'work', 'description'], config.pages.work.description, <p className="intro-description">{config.pages.work.description || 'WORK 설명을 입력하세요.'}</p>, true)}
          {editing && <div className="hero-tools"><button className="admin-button" onClick={() => setEditor({ type: 'grid' })}>대표 영상 편집</button><button className="admin-button" onClick={() => textEdit({ label: '플레이어 안내 문구', path: ['player', 'unavailableMessage'], value: config.player.unavailableMessage, multiline: true })}>플레이어 안내 문구</button><button className="admin-button" onClick={() => textEdit({ label: '원본 링크 문구', path: ['player', 'sourceLabel'], value: config.player.sourceLabel })}>원본 링크 문구</button></div>}
          {config.pages.work.grid.visible && (featured || small.length > 0) && <div className={`hero-grid ${!featured ? 'without-featured' : ''} ${featured && !small.length ? 'featured-only' : ''}`}>
            {featured && <FilmCard film={featured} className="hero-card featured" admin={editing} onPlay={setPlaying} onEdit={editVideo} />}{small.map((f, i) => <FilmCard key={`${i}-${f.id}`} film={f} className="hero-card small-card" admin={editing} onPlay={setPlaying} onEdit={editVideo} />)}
          </div>}
        </section>
        {[...config.sections].sort((a, b) => a.order - b.order).map(s => <Carousel key={s.id} section={s} config={config} admin={editing} onPlay={setPlaying} onVideoEdit={editVideo} onTextEdit={textEdit} onListEdit={() => setEditor({ type: 'list', sectionId: s.id })} />)}
        {editing && <div className="add-section"><button className="admin-button" onClick={() => setEditor({ type: 'section' })}>+ 영상 섹션 추가</button></div>}
      </> : <section className="content-page">
        {editText(`${page.toUpperCase()} 제목`, ['pages', page, 'title'], current.title, <h1>{current.title}</h1>)}
        {page !== 'about' && (current.description || editing) && editText(`${page.toUpperCase()} 설명`, ['pages', page, 'description'], current.description, <p className="page-description">{current.description || '설명을 입력하세요.'}</p>, true)}
        {page === 'about' && <>
          <div className={`about-layout ${config.pages.about.images.some(x => x.url) ? 'with-images' : ''}`}>
            {config.pages.about.images.filter(x => x.url).slice(0, 1).map(image => <figure className="about-featured" key={image.id}><SafeImage src={image.url} alt={image.alt} />{(image.caption || editing) && editText('이미지 설명', ['pages', 'about', 'images', config.pages.about.images.findIndex(x => x.id === image.id), 'caption'], image.caption, <figcaption>{image.caption}</figcaption>, true)}</figure>)}
            <div>{(current.description || editing) && editText('ABOUT 설명', ['pages', 'about', 'description'], current.description, <p className="page-description">{current.description}</p>, true)}{(config.pages.about.body || editing) && editText('ABOUT 소개 본문', ['pages', 'about', 'body'], config.pages.about.body, <p className="page-body">{config.pages.about.body || '소개 본문을 입력하세요.'}</p>, true)}</div>
          </div>
          <div className="about-gallery">{config.pages.about.images.filter(x => x.url).slice(1).map(image => <figure key={image.id}><SafeImage src={image.url} alt={image.alt} />{(image.caption || editing) && editText('이미지 설명', ['pages', 'about', 'images', config.pages.about.images.findIndex(x => x.id === image.id), 'caption'], image.caption, <figcaption>{image.caption}</figcaption>, true)}</figure>)}</div>
        </>}
        {page === 'reel' && (() => { const f = visible(config.pages.reel.videoId); return f ? <FilmCard film={f} admin={editing} className="reel-card" onPlay={setPlaying} onEdit={editVideo} overrideThumbnail={config.pages.reel.thumbnail} /> : null; })()}
        {page === 'contact' && <div className="contact-links">{config.pages.contact.email && editText('이메일 표시', ['pages', 'contact', 'email'], config.pages.contact.email, <a href={`mailto:${config.pages.contact.email}`}>{config.pages.contact.email}</a>)}{config.pages.contact.phone && editText('연락처 표시', ['pages', 'contact', 'phone'], config.pages.contact.phone, <a href={`tel:${config.pages.contact.phone.replace(/[^+\d]/g, '')}`}>{config.pages.contact.phone}</a>)}{config.pages.contact.links.map((l, i) => <Editable key={l.id} admin={editing} label="연락 링크 문구" path={['pages','contact','links',i,'label']} value={l.label} onEdit={textEdit}><a href={l.url} target={l.newTab ? '_blank' : undefined} rel={l.newTab ? 'noopener noreferrer' : undefined}>{l.label}</a></Editable>)}</div>}
        {editing && <button className="admin-button page-edit" onClick={() => setEditor(page === 'about' ? { type: 'images' } : { type: 'page', pageId: page })}>{page === 'about' ? '이미지 편집' : page === 'reel' ? '쇼릴 연결 편집' : '연락처 · 링크 편집'}</button>}
      </section>}
    </main>
    <footer className="site-footer">{!admin && <button className="login-trigger" disabled={!ready} onClick={() => setEditor({ type: 'login' })}>관리자 로그인</button>}{!admin && signedIn && <button className="login-trigger" disabled={saving} onClick={async () => { try { await logout(); } catch (e) { setError(e); } }}>로그아웃</button>}{admin && <p>Supabase DB 공통 설정</p>}</footer>
    {editor && <Editors key={JSON.stringify(editor)} editor={editor} onClose={() => { if (editor.type !== 'login') setRecoveryDraft(null); setEditor(null); }} />}
    {!editor && review && <div className="save-review-banner"><Errors error={new Error('이전 저장 결과를 확인하세요.')} /></div>}
    {playing && <PlayerModal key={`${playing.id}-${playing.url}`} film={playing} settings={saved.player} onClose={() => setPlaying(null)} />}
    {previewKind === 'import' && <ImportConfirmation />}
  </div>;
}
