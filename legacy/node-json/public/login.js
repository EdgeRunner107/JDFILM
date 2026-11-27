import { request } from './config-client.js';
const form = document.querySelector('form'), status = document.querySelector('#login-status');
request('/api/auth').then(s => { if (s.authenticated) location.replace('/admin'); else if (!s.configured) status.textContent = '서버의 .env에 ADMIN_PASSWORD를 12자 이상으로 설정한 후 재시작하세요.'; }).catch(e => { status.textContent = e.message; });
form.addEventListener('submit', async e => {
  e.preventDefault(); const button = form.querySelector('button'); button.disabled = true; status.textContent = '로그인 중…';
  try { await request('/api/login', { method: 'POST', body: JSON.stringify({ password: form.password.value }) }); location.replace('/admin'); }
  catch (err) { status.textContent = err.message; button.disabled = false; }
});
