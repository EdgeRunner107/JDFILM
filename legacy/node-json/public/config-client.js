export async function request(url, options = {}) {
  let response;
  try { response = await fetch(url, { cache: 'no-store', credentials: 'same-origin', ...options, headers: { 'Content-Type': 'application/json', 'X-Frame-Request': '1', ...options.headers } }); }
  catch { throw new Error('서버에 연결할 수 없습니다. 실행 상태를 확인하세요.'); }
  const result = await response.json();
  if (!response.ok) { const error = new Error(result.message || '요청에 실패했습니다.'); error.status = response.status; error.errors = result.errors || []; throw error; }
  return result;
}
export const loadConfig = () => request('/api/site-config');
export const saveConfig = (config, expectedRevision) => request('/api/site-config', { method: 'PUT', body: JSON.stringify({ config, expectedRevision }) });
