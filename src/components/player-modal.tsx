'use client';

import { useEffect, useRef, useState } from 'react';
import { type Film, type SiteConfig, thumbnail, youtubeId } from '@/lib/config-schema';
import { Modal } from './modal';
import { FilmThumbnail } from './film-card';
export function PlayerModal({ film, settings, onClose }: { film: Film; settings: SiteConfig['player']; onClose: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null), iframeRef = useRef<HTMLIFrameElement>(null);
  const [message, setMessage] = useState(film.url ? settings.unavailableMessage : '아직 영상 주소가 등록되지 않았습니다.');
  const id = youtubeId(film.url);
  useEffect(() => {
    const video = videoRef.current, iframe = iframeRef.current;
    if (settings.autoplay && video) video.play().catch(() => setMessage('재생 버튼을 눌러 시작하세요.'));
    return () => { if (video) { video.pause(); video.removeAttribute('src'); video.load(); } if (iframe) iframe.src = 'about:blank'; };
  }, [film.url, settings.autoplay]);
  return <Modal title={<span data-text={`videos.${film.id}.title`}>{film.title}</span>} onClose={onClose} className="player-modal">
    <div className="player" data-testid="player">
      {film.url && film.type === 'youtube' && id ? <iframe ref={iframeRef} title={film.title} src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=${settings.autoplay ? 1 : 0}&rel=0`} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen /> : film.url && film.type === 'direct' ? <video ref={videoRef} src={film.url} poster={thumbnail(film) || undefined} controls playsInline preload="metadata" onError={() => setMessage('영상을 재생할 수 없습니다. 주소나 형식을 확인하거나 원본 영상을 열어 주세요.')} /> : <FilmThumbnail film={film} className="player-preview" />}
    </div><div className="player-info"><p className="multiline" data-text={`videos.${film.id}.description`}>{film.description}</p><p role="status" data-text="player.unavailableMessage">{message}</p>{film.url && <a data-text="player.sourceLabel" href={film.url} target="_blank" rel="noopener noreferrer">{settings.sourceLabel}</a>}</div>
  </Modal>;
}
