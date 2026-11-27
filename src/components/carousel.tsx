'use client';

import { useEffect, useRef, useState } from 'react';
import { type Film, type Section, type SiteConfig } from '@/lib/config-schema';
import { FilmCard } from './film-card';
import { Editable, type TextEdit } from './editable';

export function Carousel({ section, config, admin, onPlay, onVideoEdit, onTextEdit, onListEdit }: {
  section: Section; config: SiteConfig; admin: boolean; onPlay: (film: Film) => void; onVideoEdit: (film: Film) => void;
  onTextEdit: (edit: TextEdit) => void; onListEdit: () => void;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const drag = useRef({ pointer: -1, mouse: false, x: 0, left: 0, moved: false });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [position, setPosition] = useState({ previous: false, next: false, ratio: 1, offset: 0 });
  const [dragging, setDragging] = useState(false);
  const films = section.videoIds.map(id => config.videos[id]).filter(v => v?.visible);
  useEffect(() => {
    const track = trackRef.current; if (!track) return;
    const update = () => {
      const max = Math.max(0, track.scrollWidth - track.clientWidth), ratio = Math.min(1, track.clientWidth / Math.max(1, track.scrollWidth));
      setPosition({ previous: track.scrollLeft > 1, next: track.scrollLeft < max - 1, ratio, offset: max ? track.scrollLeft / max * (1 - ratio) : 0 });
    };
    const move = (e: PointerEvent) => {
      const d = drag.current; if (d.pointer !== e.pointerId) return;
      if (Math.abs(e.clientX - d.x) > 6) d.moved = true;
      if (d.mouse && d.moved) { setDragging(true); track.scrollLeft = d.left - (e.clientX - d.x); e.preventDefault(); }
    };
    const end = (e: PointerEvent) => {
      if (drag.current.pointer !== e.pointerId) return;
      drag.current.pointer = -1; setDragging(false);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => { drag.current.moved = false; }, 450);
    };
    const observer = new ResizeObserver(update); observer.observe(track); update();
    track.addEventListener('scroll', update, { passive: true }); window.addEventListener('pointermove', move, { passive: false }); window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end);
    return () => { observer.disconnect(); track.removeEventListener('scroll', update); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', end); window.removeEventListener('pointercancel', end); if (timer.current) clearTimeout(timer.current); };
  }, [section.videoIds, section.visible, config.videos, admin]);
  function advance(direction: number) {
    const track = trackRef.current, card = track?.querySelector<HTMLElement>('.film'); if (!track || !card) return;
    track.scrollBy({ left: direction * (card.offsetWidth + parseFloat(getComputedStyle(track).gap)), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  }
  if ((!section.visible || !films.length) && !admin) return null;
  const sectionIndex = config.sections.findIndex(s => s.id === section.id);
  return <section className={`collection ${!section.visible ? 'hidden-section' : ''}`} data-section-id={section.id} aria-labelledby={`heading-${section.id}`}>
    <div className="section-heading"><div className="heading-tools"><Editable admin={admin} label="영상 목록 섹션 제목" path={['sections', sectionIndex, 'title']} value={section.title} onEdit={onTextEdit}><h2 id={`heading-${section.id}`}>{section.title}</h2></Editable>{admin && <button className="admin-button" onClick={onListEdit}>목록 편집</button>}</div>
      <div className="arrows"><button className="arrow prev" aria-label={`${section.title} 이전 영상`} disabled={!position.previous} onClick={() => advance(-1)}>‹</button><button className="arrow next" aria-label={`${section.title} 다음 영상`} disabled={!position.next} onClick={() => advance(1)}>›</button></div>
    </div>
    {!!films.length && <><div ref={trackRef} className={`track ${dragging ? 'dragging' : ''}`} tabIndex={0} role="region" aria-label={`${section.title} 영상 목록`}
      onPointerDown={e => { if (e.button !== 0 || (e.target as HTMLElement).closest('.edit-button')) return; drag.current = { pointer: e.pointerId, mouse: e.pointerType === 'mouse', x: e.clientX, left: e.currentTarget.scrollLeft, moved: false }; }}
      onClickCapture={e => { if (drag.current.moved) { e.stopPropagation(); e.preventDefault(); drag.current.moved = false; } }}
      onKeyDown={e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); advance(e.key === 'ArrowLeft' ? -1 : 1); } }}>
      {films.map(f => <FilmCard key={f.id} film={f} admin={admin} onPlay={onPlay} onEdit={onVideoEdit} />)}
    </div><div className={`scroll-control ${position.ratio === 1 ? 'no-overflow' : ''}`}><div className="progress"><span style={{ width: `${position.ratio * 100}%`, left: `${position.offset * 100}%` }} /></div><Editable admin={admin} label="드래그 · 스와이프 안내" path={['site', 'dragLabel']} value={config.site.dragLabel} onEdit={onTextEdit}><p>{config.site.dragLabel}</p></Editable></div></>}
    {!films.length && admin && <p className="admin-empty">연결된 영상이 없습니다. 목록 편집에서 영상을 추가하세요.</p>}
  </section>;
}
