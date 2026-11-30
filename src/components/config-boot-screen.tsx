'use client';

import { useEffect, useState } from 'react';
import { useSite } from './site-provider';
import { Editors, ImportConfirmation, type EditorState } from './editors';
import { Errors } from './editor-fields';

// SSR and the first client render contain only this neutral shell, never a fallback portfolio.
export function ConfigBootScreen() {
  const { source, loading, loadError, snapshot, reload, ready, admin, signedIn, logout, reset, saving, editorEpoch } = useSite();
  const [editor, setEditor] = useState<EditorState | null>(null), [error, setError] = useState<unknown>();
  useEffect(() => { setEditor(current => current?.type === 'login' ? current : null); }, [admin, editorEpoch]);
  const pending = source === 'loading' || loading;
  const message = source === 'empty' ? 'DB의 config가 NULL입니다. 지정된 관리자가 초기 설정을 등록해야 합니다.' : source === 'invalid' ? 'DB 설정이 현재 JSON 스키마와 맞지 않습니다. 원본은 변경하지 않았습니다.' : loadError?.message || '사이트 설정을 불러오지 못했습니다.';
  return <div className="config-boot" data-testid={pending ? 'config-loading' : 'config-error'}>
    <main className="config-boot-content" aria-busy={pending}>
      {pending ? <p role="status">사이트 설정을 불러오는 중입니다.</p> : <><div className="recovery-banner" role="alert"><p>{message}</p>{source === 'invalid' && <ul>{snapshot?.issues.map((i, n) => <li key={n}>{i.path}: {i.message}</li>)}</ul>}</div><button className="toolbar-button" disabled={saving} onClick={() => void reload()}>DB 설정 다시 조회</button></>}
      <noscript>사이트 설정을 불러오려면 JavaScript를 켜 주세요.</noscript>
      {!pending && <div className="config-boot-actions">{admin ? <><button className="toolbar-button" onClick={() => setEditor({ type: 'import' })}>JSON 불러오기</button><button className="toolbar-button" disabled={saving} onClick={async () => { if (!confirm('프로젝트 기본 설정을 기존 main 행에 등록할까요? 모든 방문자에게 적용됩니다.')) return; try { await reset(); } catch (e) { setError(e); } }}>{source === 'empty' ? '기본 설정 DB 등록' : '기본 설정 복원'}</button></> : <button className="login-trigger" disabled={!ready} onClick={() => setEditor({ type: 'login' })}>관리자 로그인</button>}{signedIn && <button className="toolbar-button" disabled={saving} onClick={async () => { try { await logout(); setEditor(null); } catch (e) { setError(e); } }}>로그아웃</button>}</div>}
      <Errors error={error} />
    </main>
    {editor && <Editors editor={editor} onClose={() => setEditor(null)} />}
    <ImportConfirmation />
  </div>;
}
