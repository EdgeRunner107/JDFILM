'use client';

import { useState } from 'react';
import { type Film, thumbnailCandidates } from '@/lib/config-schema';
import { EditButton } from './editable';
import { cardTitle } from '@/lib/card-title';
const resolvedThumbnail = new Map<string, number>();
export function SafeImage({ src, alt, className = '', candidates, fallback = '' }: { src: string; alt: string; className?: string; candidates?: string[]; fallback?: string }) {
  const urls = candidates ?? (src ? [src] : []);
  return urls.length ? <ImageResource key={urls.join('|')} urls={urls} alt={alt} className={className} fallback={fallback} /> : fallback ? <span className="image-unavailable">{fallback}</span> : null;
}
function ImageResource({ urls, alt, className, fallback }: { urls: string[]; alt: string; className: string; fallback: string }) {
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [index, setIndex] = useState(() => urls.length > 1 ? resolvedThumbnail.get(urls[0]) ?? 0 : 0);
  function fail() { if (index + 1 < urls.length) { setIndex(index + 1); setStatus('loading'); } else setStatus('failed'); }
  if (status === 'failed') return fallback ? <span className="image-unavailable">{fallback}</span> : null;
  // Native img supports administrator supplied HTTP(S) hosts without deployment-time host lists.
  return <img key={urls[index]} src={urls[index]} alt={alt} className={`${className} image-${status}`} draggable={false} loading="lazy" decoding="async" onLoad={e => { if (urls.length > 1 && e.currentTarget.naturalWidth <= 120) fail(); else { if (urls.length > 1) resolvedThumbnail.set(urls[0], index); setStatus('ready'); } }} onError={fail} />;
}
export function FilmThumbnail({ film, className = '' }: { film: Film; className?: string }) { return <SafeImage src="" candidates={thumbnailCandidates(film)} alt={film.alt || film.title} className={className} fallback="이미지 미리보기 없음" />; }
export function FilmCard({ film, className = '', admin, onPlay, onEdit, overrideThumbnail }: {
  film: Film; className?: string; admin: boolean; onPlay: (film: Film) => void; onEdit: (film: Film) => void; overrideThumbnail?: string;
}) {
  return <article className={`film ${className} ${admin ? 'can-edit' : ''}`} data-video-id={film.id}>
    <button type="button" className="film-open" aria-label={`${film.title} 영상 열기`} title={film.title} onClick={() => onPlay(film)}>
      {overrideThumbnail && film.type === 'direct' ? <SafeImage src={overrideThumbnail} alt={film.alt || film.title} /> : <FilmThumbnail film={film} />}
      <span className="card-copy"><span className="play-icon" aria-hidden="true" /><span className="card-words"><span className="card-title" data-text={`videos.${film.id}.title`}>{cardTitle(film.title)}</span><span className="card-meta"><span data-text={`videos.${film.id}.category`}>{film.category}</span>{film.category && film.year ? ' — ' : ''}<span data-text={`videos.${film.id}.year`}>{film.year}</span></span></span><span className="card-duration" data-text={`videos.${film.id}.duration`}>{film.duration}</span></span>
    </button>
    {admin && <EditButton label={`${film.title} 영상`} onClick={() => onEdit(film)} />}
  </article>;
}
