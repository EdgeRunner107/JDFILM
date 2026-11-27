// Requested demonstration only: this value is shipped to the browser and is not server authentication.
export const DEMO_ADMIN_PASSWORD = '1234';
export const ADMIN_SESSION_KEY = 'jdfilm.admin-session';
export function login(password: string): void {
  if (password !== DEMO_ADMIN_PASSWORD) throw new Error('비밀번호가 올바르지 않습니다.');
  try { window.sessionStorage.setItem(ADMIN_SESSION_KEY, 'active'); }
  catch { throw new Error('세션 저장을 사용할 수 없습니다. 브라우저의 저장소 설정을 확인하세요.'); }
}
export function isLoggedIn(): boolean {
  try { return window.sessionStorage.getItem(ADMIN_SESSION_KEY) === 'active'; } catch { return false; }
}
export function logout(): void {
  try { window.sessionStorage.removeItem(ADMIN_SESSION_KEY); }
  catch { throw new Error('로그인 상태를 지울 수 없습니다. 브라우저 저장소 설정을 확인하세요.'); }
}
