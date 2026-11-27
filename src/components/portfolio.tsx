'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { PAGE_IDS, type Film, type PageId } from '@/lib/config-schema';
import { useSite } from './site-provider';
import { Editable, type TextEdit } from './editable';
import { FilmCard, SafeImage } from './film-card';
import { Carousel } from './carousel';
import { Editors, ExportButton, ImportConfirmation, type EditorState } from './editors';
import { PlayerModal } from './player-modal';
import { Errors } from './editor-fields';
import { downloadJson } from '@/lib/config-storage';

export function Portfolio() {
  const { config: saved, effective: config, ready, admin, status, logout, recovery, reset, previewKind } = useSite();
  const [page, setPage] = useState<PageId>('work'), [editor, setEditor] = useState<EditorState | null>(null), [playing, setPlaying] = useState<Film | null>(null), [error, setError] = useState<unknown>();
  const titleRef = useRef<HTMLHeadingElement>(null);
  const editing = admin && previewKind !== 'import';
  useEffect(() => {
    const route = () => { const value = location.hash.slice(1); setPage(PAGE_IDS.includes(value as PageId) ? value as PageId : 'work'); setPlaying(null); window.scrollTo(0, 0); };
    route(); window.addEventListener('hashchange', route); return () => window.removeEventListener('hashchange', route);
  }, []);
  useEffect(() => { document.title = config.site.title; }, [config.site.title]);
  useEffect(() => {
    const node = titleRef.current; if (!node) return;
    const fit = () => { node.style.fontSize = ''; node.style.whiteSpace = 'pre'; const size = parseFloat(getComputedStyle(node).fontSize), width = node.clientWidth; if (width && node.scrollWidth > width) { const adjusted = size * width / node.scrollWidth; node.style.fontSize = `${Math.max(28, adjusted)}px`; if (adjusted < 28) node.style.whiteSpace = 'pre-wrap'; } };
    const observer = new ResizeObserver(fit); observer.observe(node.parentElement!); fit(); return () => observer.disconnect();
  }, [page, config.pages.work.title, editing]);
  const textEdit = (edit: TextEdit) => setEditor({ type: 'text', edit });
  const editVideo = (film: Film) => setEditor({ type: 'video', videoId: film.id });
  const current = config.pages[page];
  const visible = (id: string | null) => id && config.videos[id]?.visible ? config.videos[id] : null;
  const featured = visible(config.pages.work.grid.featured), small = config.pages.work.grid.small.map(visible).filter((v): v is Film => !!v);
  const theme = Object.fromEntries(Object.entries(config.theme).map(([key, value]) => [`--${key}`, value])) as CSSProperties;
  const editText = (label: string, path: (string | number)[], value: string, child: React.ReactNode, multiline = false, className = '') => <Editable admin={editing} label={label} path={path} value={value} onEdit={textEdit} multiline={multiline} className={className}>{child}</Editable>;
  function restore() { if (!confirm('현재 브라우저의 수정 내용을 기본 설정으로 복원할까요? 필요한 JSON은 먼저 내보내세요.')) return; try { reset(); setError(undefined); } catch (e) { setError(e); } }
  return <div className={`site-shell ${editing ? 'admin-mode' : ''}`} style={theme}>
    {admin && <div className="admin-toolbar" role="region" aria-label="관리자 도구"><div className="toolbar-status"><strong>관리자 모드</strong><span role="status">{status}</span></div><div className="toolbar-actions"><button className="toolbar-button" disabled={previewKind === 'import'} onClick={() => setEditor({ type: 'color' })}>배경색</button><ExportButton /><button className="toolbar-button" disabled={previewKind === 'import'} onClick={() => setEditor({ type: 'import' })}>JSON 불러오기</button><button className="toolbar-button" disabled={previewKind === 'import'} onClick={restore}>기본 설정 복원</button><button className="toolbar-button" onClick={() => { try { logout(); setEditor(null); setError(undefined); } catch (e) { setError(e); } }}>로그아웃</button></div><p className="storage-scope">편집 결과는 현재 브라우저와 사이트 주소에 저장됩니다.</p></div>}
    {recovery && <div className="recovery-banner" role="alert"><p>{recovery.message}</p>{recovery.raw !== undefined && <button className="toolbar-button" onClick={() => downloadJson(recovery.raw!, 'site-config-recovery.json')}>보존된 저장 데이터 다운로드</button>}<p>정상 JSON 불러오기 또는 관리자 모드의 기본 설정 복원으로 복구할 수 있습니다.</p></div>}
    {!!error && <div className="toolbar-error"><Errors error={error} /></div>}
    <header className="site-header">{editText('브랜드', ['site', 'brand'], config.site.brand, <a className="brand" href={`#${config.site.brandPage}`}>{config.site.brand}</a>, false, 'brand-editable')}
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
          {editing && <div className="hero-tools"><button className="admin-button" onClick={() => setEditor({ type: 'grid' })}>대표 영상 편집</button></div>}
          {config.pages.work.grid.visible && (featured || small.length > 0) && <div className={`hero-grid ${!featured ? 'without-featured' : ''} ${featured && !small.length ? 'featured-only' : ''}`}>
            {featured && <FilmCard film={featured} className="hero-card featured" admin={editing} onPlay={setPlaying} onEdit={editVideo} />}{small.map((f, i) => <FilmCard key={`${i}-${f.id}`} film={f} className="hero-card small-card" admin={editing} onPlay={setPlaying} onEdit={editVideo} />)}
          </div>}
        </section>
        {[...config.sections].sort((a, b) => a.order - b.order).map(s => <Carousel key={s.id} section={s} config={config} admin={editing} onPlay={setPlaying} onVideoEdit={editVideo} onTextEdit={textEdit} onListEdit={() => setEditor({ type: 'list', sectionId: s.id })} />)}
      </> : <section className="content-page">
        {editText(`${page.toUpperCase()} 제목`, ['pages', page, 'title'], current.title, <h1>{current.title}</h1>)}
        {(current.description || editing) && editText(`${page.toUpperCase()} 설명`, ['pages', page, 'description'], current.description, <p className="page-description">{current.description || '설명을 입력하세요.'}</p>, true)}
        {page === 'about' && <div className="about-layout">{(config.pages.about.body || editing) && editText('ABOUT 소개 본문', ['pages', 'about', 'body'], config.pages.about.body, <p className="page-body">{config.pages.about.body || '소개 본문을 입력하세요.'}</p>, true)}{config.pages.about.image && <SafeImage src={config.pages.about.image} alt={config.pages.about.imageAlt} className="profile" />}</div>}
        {page === 'reel' && (() => { const f = visible(config.pages.reel.videoId); return f ? <FilmCard film={f} admin={editing} className="reel-card" onPlay={setPlaying} onEdit={editVideo} overrideThumbnail={config.pages.reel.thumbnail} /> : null; })()}
        {page === 'contact' && <div className="contact-links">{config.pages.contact.email && <a href={`mailto:${config.pages.contact.email}`}>{config.pages.contact.email}</a>}{config.pages.contact.phone && <a href={`tel:${config.pages.contact.phone.replace(/[^+\d]/g, '')}`}>{config.pages.contact.phone}</a>}{config.pages.contact.links.map((l, i) => <a key={i} href={l.url} target={l.newTab ? '_blank' : undefined} rel={l.newTab ? 'noopener noreferrer' : undefined}>{l.label}</a>)}</div>}
        {editing && <button className="admin-button page-edit" onClick={() => setEditor({ type: 'page', pageId: page })}>{page === 'about' ? '프로필 이미지 편집' : page === 'reel' ? '쇼릴 연결 편집' : '연락처 · 링크 편집'}</button>}
      </section>}
    </main>
    <footer className="site-footer">{!admin && <button className="login-trigger" disabled={!ready} onClick={() => setEditor({ type: 'login' })}>관리자 로그인</button>}{admin && <p>이 브라우저에서만 편집 · 저장</p>}</footer>
    {editor && <Editors key={JSON.stringify(editor)} editor={editor} onClose={() => setEditor(null)} />}
    {playing && <PlayerModal key={`${playing.id}-${playing.url}`} film={playing} settings={saved.player} onClose={() => setPlaying(null)} />}
    {previewKind === 'import' && <ImportConfirmation />}
  </div>;
}
