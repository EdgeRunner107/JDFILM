import { getSupabaseClient } from './supabase-client';
import { ConfigError, loadConfig } from './config-storage';
export const ASSET_BUCKET = 'jdfilm-assets';
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export type UploadedAsset = { path: string; url: string };
export async function validateImage(file: File): Promise<string> {
  if (!file.size || file.size > MAX_IMAGE_BYTES) throw new ConfigError('이미지는 5MB 이하로 선택하세요.');
  const b = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const ext = b[0] === 137 && b[1] === 80 && b[2] === 78 && b[3] === 71 ? 'png' : b[0] === 255 && b[1] === 216 && b[2] === 255 ? 'jpg' : String.fromCharCode(...b.slice(0, 4)) === 'RIFF' && String.fromCharCode(...b.slice(8, 12)) === 'WEBP' ? 'webp' : '';
  const mime = ({ png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp' } as Record<string, string>)[ext];
  const extension = file.name.split('.').pop()?.toLowerCase();
  if (!mime || file.type !== mime || !(ext === 'jpg' ? extension === 'jpg' || extension === 'jpeg' : extension === ext)) throw new ConfigError('확장자·실제 형식·Content-Type이 일치하는 PNG, JPEG, WebP 파일을 사용하세요.');
  return ext;
}
export async function uploadAsset(file: File): Promise<UploadedAsset> {
  const ext = await validateImage(file);
  const bitmap = await createImageBitmap(file).catch(() => { throw new ConfigError('이미지 파일을 읽을 수 없습니다.'); });
  const valid = bitmap.width > 0 && bitmap.height > 0 && bitmap.width * bitmap.height <= 40000000; bitmap.close();
  if (!valid) throw new ConfigError('이미지는 4천만 화소 이하로 선택하세요.');
  const client = getSupabaseClient();
  const { data, error: authError } = await client.auth.getUser();
  const snapshot = await loadConfig();
  if (authError || !data.user || data.user.id !== snapshot.adminUserId) throw new ConfigError('지정 관리자 계정으로 다시 로그인하세요.');
  const path = `${data.user.id}/${crypto.randomUUID()}.${ext}`;
  const { error } = await client.storage.from(ASSET_BUCKET).upload(path, file, { upsert: false, contentType: file.type, cacheControl: '31536000' });
  if (error) throw new ConfigError('이미지 업로드 실패: Storage의 jdfilm-assets 버킷과 관리자 정책을 확인하세요. 기존 이미지와 설정은 유지됩니다.');
  const url = client.storage.from(ASSET_BUCKET).getPublicUrl(path).data.publicUrl;
  // getPublicUrl constructs a URL; it does not check bucket visibility. Verify
  // an unauthenticated read before offering this address for the config save.
  try {
    const response = await fetch(url, { credentials: 'omit', cache: 'no-store', signal: AbortSignal.timeout(15000) });
    await response.body?.cancel();
    if (!response.ok || !response.headers.get('content-type')?.startsWith('image/')) throw new Error('Public image unavailable');
  } catch {
    // This unique file has not been returned to any editor or saved to config.
    await client.storage.from(ASSET_BUCKET).remove([path]).catch(() => {});
    throw new ConfigError('이미지를 업로드했지만 공개 주소로 조회하지 못했습니다. jdfilm-assets의 Public 설정·연결을 확인하세요. 기존 이미지와 설정은 유지됩니다.');
  }
  return { path, url };
}
// Only newly uploaded files belonging to this editor can be removed. Read the
// current DB first; ambiguous saves / failed reads deliberately retain files.
export async function discardUploads(assets: UploadedAsset[]): Promise<void> {
  if (!assets.length) return;
  const latest = await loadConfig();
  if (latest.kind !== 'ready' || !latest.config) return;
  const json = JSON.stringify(latest.config);
  const paths = assets.filter(a => !json.includes(a.url)).map(a => a.path);
  if (!paths.length) return;
  const { error } = await getSupabaseClient().storage.from(ASSET_BUCKET).remove(paths);
  if (error) throw new Error('미사용 업로드 파일 정리가 지연되었습니다. 기존 공개 파일은 유지됩니다.');
}
