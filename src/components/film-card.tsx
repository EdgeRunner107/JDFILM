'use client';

import { useEffect, useState } from 'react';
import { type Film, thumbnail } from '@/lib/config-schema';
import { EditButton } from './editable';
export function SafeImage({ src, alt, className = '' }: { src: string; alt: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  if (!src || failed) return null;
  // Native img supports administrator supplied HTTP(S) hosts without deployment-time host lists.
  return <img src={src} alt={alt} className={className} draggable={false} onError={() => setFailed(true)} />;
}
export function FilmCard({ film, className = '', admin, onPlay, onEdit, overrideThumbnail }: {
  film: Film; className?: string; admin: boolean; onPlay: (film: Film) => void; onEdit: (film: Film) => void; overrideThumbnail?: string;
}) {
  return <article className={`film ${className} ${admin ? 'can-edit' : ''}`} data-video-id={film.id}>
    <button type="button" className="film-open" aria-label={`${film.title} 영상 열기`} onClick={() => onPlay(film)}>
      <SafeImage src={overrideThumbnail || thumbnail(film)} alt={film.alt || film.title} />
      <span className="card-copy"><span className="play-icon" aria-hidden="true" /><span className="card-words"><span className="card-title">{film.title}</span><span className="card-meta">{[film.category, film.year].filter(Boolean).join(' — ')}</span></span><span className="card-duration">{film.duration}</span></span>
    </button>
    {admin && <EditButton label={`${film.title} 영상`} onClick={() => onEdit(film)} />}
  </article>;
}
