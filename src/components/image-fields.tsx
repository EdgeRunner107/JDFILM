'use client';
import { useRef, useState, useEffect } from 'react';
import { uploadAsset, discardUploads, type UploadedAsset } from '@/lib/asset-storage';
import { Field } from './editor-fields';
import { SafeImage } from './film-card';
// The scope survives until its enclosing editor closes. It never deletes old
// config assets; failed/uncertain DB saves leave new uploads for later review.
export function useUploads() {
  const assets = useRef<UploadedAsset[]>([]), preserve = useRef(false);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  useEffect(() => () => { if (!preserve.current) void discardUploads(assets.current).catch(() => {}); }, []);
  async function uploadFile(file: File) {
    if (lock.current) throw new Error('이미지 업로드를 기다려 주세요.');
    lock.current = true; setBusy(true);
    try { const asset = await uploadAsset(file); assets.current.push(asset); return asset; }
    finally { lock.current = false; setBusy(false); }
  }
  return { busy, uploadFile, upload: async (file:File) => (await uploadFile(file)).url, preserve: () => { preserve.current = true; }, confirmed: () => { preserve.current = false; } };
}
export function ImageFields({ label, url, alt, onUrl, onAlt, uploads }: { label: string; url: string; alt: string; onUrl: (value: string) => void; onAlt: (value: string) => void; uploads: ReturnType<typeof useUploads> }) {
  const [error, setError] = useState('');
  return <div className="image-fields"><Field label={`${label} URL`} value={url} onChange={onUrl} /><label className="field"><span>{label} 파일 업로드 (PNG · JPEG · WebP, 5MB 이하)</span><input type="file" aria-label={`${label} 업로드`} disabled={uploads.busy} accept="image/png,image/jpeg,image/webp" onChange={async e => { const file = e.target.files?.[0]; e.target.value = ''; if (!file) return; setError(''); try { onUrl(await uploads.upload(file)); } catch (e) { setError(e instanceof Error ? e.message : '업로드 실패'); } }} /></label>
    {uploads.busy && <p role="status">이미지 업로드 중… 완료 후 저장을 눌러야 공개 설정에 반영됩니다.</p>}{error && <p className="form-errors" role="alert">{error}</p>}
    <Field label={`${label} 대체 텍스트`} value={alt} onChange={onAlt} />{url && <div className="asset-preview"><SafeImage src={url} alt={alt} /></div>}
  </div>;
}
