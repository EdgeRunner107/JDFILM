# JDFILM · FRAME 포트폴리오

기존 `FRAME-portfolio.html`을 React 컴포넌트로 옮긴 **Next.js App Router + React + TypeScript** 프로젝트입니다. 코발트 블루 배경, 대형 제목, 큰 대표 영상 1개와 작은 영상 4개, 하단 가로 목록 3개를 유지했습니다. 프로젝트 식별은 `JDFILM` / `jdfilm`, 초기 화면 브랜드는 편집 가능한 `FRAME`입니다.

별도 관리자 대시보드 대신 **실제 사이트 위에서 편집**합니다. 이번 단계의 저장 대상은 해당 브라우저의 localStorage입니다. 서버 파일이나 DB에 저장하지 않으며, 다른 사람에게 편집 내용이 자동 공유되지 않습니다.

## 로컬 실행

Node.js **24.x**를 사용하세요. `.nvmrc`와 `package.json`에 버전을 지정했습니다. DB, 환경변수, 외부 서비스 키가 필요하지 않습니다.

Windows PowerShell:

```powershell
npm.cmd ci
npm.cmd run dev
```

일반 터미널에서는 `npm ci`, `npm run dev`를 사용하면 됩니다. 접속 주소는 <http://localhost:3000>입니다.

프로덕션 빌드와 실행:

```powershell
npm.cmd run typecheck
npm.cmd run build
npm.cmd start
```

`typecheck`는 설치된 Next.js 버전에 맞춰 `next typegen && tsc --noEmit`을 실행합니다. TypeScript 검사를 비활성화하지 않았습니다. 프로덕션은 `next start`를 사용하며 별도 Express/Python 서버나 Docker가 필요하지 않습니다.

현재 lockfile에는 Next.js **16.4.6**, React **19.3.1**, TypeScript **7.0.2**를 고정했습니다. `npm ci`를 사용하면 검증한 의존성 조합을 설치합니다.

## 관리자 로그인과 화면 내 편집

페이지 하단의 작은 **관리자 로그인** 버튼을 누르고 비밀번호 **`1234`**를 입력하세요. 입력은 마스킹되며 잘못 입력하면 안내를 표시합니다. 로그인 뒤 상단 도구 모음과 텍스트·영상 옆 편집 버튼이 나타납니다. 로그인 상태는 현재 탭의 sessionStorage에 유지되고 새로고침 후 복원됩니다.

비밀번호를 변경할 위치는 **`src/lib/demo-auth.ts`의 `DEMO_ADMIN_PASSWORD`** 한 곳입니다. 이것은 요청한 고정 비밀번호를 사용하는 **시연용 클라이언트 편집 모드**입니다. 비밀번호가 브라우저 코드에 포함되며 서버 인증이나 접근 통제가 아닙니다. 콘텐츠 JSON에는 비밀번호와 로그인 상태가 포함되지 않습니다.

- 브랜드, 메뉴 이름, 메인 제목, 좌우 소개, 각 탭의 제목·설명, ABOUT 본문, 섹션 제목, 드래그 안내 옆의 **편집** 버튼으로 해당 문구만 수정합니다.
- 작은 창의 **저장**을 눌러야 공통 설정에 반영합니다. 입력 중인 초안은 원본과 분리되어 있습니다. 취소·닫기·ESC는 초안을 버립니다.
- 소개·설명·본문의 줄바꿈을 유지합니다. 메뉴 표시 이름과 `work/about/reel/contact` 내부 ID는 독립적입니다.
- **배경색**은 컬러 선택기와 HEX 입력을 제공합니다. 페이지에서 미리 본 후 저장하며 취소하면 원래 색상으로 돌아갑니다. 배경과 내비게이션에 같은 저장 색상을 적용합니다.
- ABOUT의 **프로필 이미지 편집**, REEL의 **쇼릴 연결 편집**, CONTACT의 **연락처 · 링크 편집**으로 추가 콘텐츠를 관리합니다. 입력하지 않은 연락처는 표시하지 않습니다.
- **로그아웃**은 관리자 도구만 숨깁니다. 저장한 콘텐츠는 그대로 남습니다.

WORK / ABOUT / REEL / CONTACT는 해시 탭으로 이동합니다. 새로고침과 브라우저 뒤로/앞으로 이동을 지원하고 이동 중 공통 설정과 관리자 상태를 유지합니다.

## 영상 등록과 목록 편집

상단 **대표 영상 편집**에서 큰 영상 1개와 작은 영상 4개를 선택합니다. 같은 영상 ID를 여러 슬롯에 연결할 수 있고 빈 슬롯은 생략합니다. 작은 영상은 위로·아래로 이동할 수 있습니다.

각 섹션의 **목록 편집**을 열면 데스크톱에서는 왼쪽에 현재 목록, 오른쪽에 영상 폼이 나타납니다. 모바일에서는 세로로 배치됩니다.

1. 오른쪽에서 제목, 설명, 분류, 연도, 표시용 시간, 영상 종류·주소, 썸네일 주소·대체 텍스트를 입력합니다.
2. **목록에 추가** 또는 **수정 적용**을 누르면 편집창 안의 초안에만 반영됩니다.
3. 왼쪽의 **위로/아래로**, **수정**, **삭제**로 목록을 관리합니다.
4. 마지막 **목록 저장**을 눌러야 전체 설정을 현재 브라우저에 저장합니다.
5. **취소**하면 추가·수정·연결 해제·정렬을 포함한 초안 전체가 취소됩니다.

오른쪽에 적용하지 않은 입력값이 남아 있으면 목록 저장 전에 적용하도록 안내합니다. 기존 영상을 사용하려면 아래의 **등록된 영상** 선택기와 **기존 영상 연결**을 사용하세요. 새로운 영상은 `crypto.randomUUID()` 기반의 고유 ID를 받고, 같은 ID를 참조하는 카드·모달은 함께 갱신됩니다.

목록 행의 **삭제**는 그 섹션의 연결만 해제합니다. 영상 원본은 남습니다. **영상 원본 삭제**는 별도 버튼이며 대표 슬롯·REEL·다른 섹션 등 사용 위치를 확인해 연결이 있으면 차단합니다. 연결되지 않은 원본 삭제도 최종 목록 저장 전까지는 초안입니다.

카드 위의 **편집**으로 영상 정보만 바로 수정할 수도 있습니다. 편집 버튼은 재생 클릭 이벤트를 실행하지 않습니다.

### 실제 영상과 썸네일 주소

- **YouTube:** 일반 watch, `youtu.be`, Shorts, embed 주소를 입력합니다. 허용 도메인과 11자리 영상 ID를 검증한 뒤 코드에서 `youtube-nocookie.com` iframe 주소를 만듭니다. iframe HTML은 입력하지 않습니다. 썸네일을 비우면 YouTube 기본 썸네일을 사용합니다.
- **직접 재생 영상:** 호스팅된 MP4 등 브라우저가 재생할 수 있는 HTTP(S) URL을 입력합니다. HTML `<video controls playsinline>`로 표시합니다. 실제 재생 여부는 호스팅 서버의 접근 권한, 파일 형식, MIME 및 코덱에 따라 달라집니다.
- **썸네일:** 텍스트가 없는 이미지의 HTTP(S) 주소 또는 `/assets/my-film.webp` 같은 프로젝트 내부 경로를 사용합니다. 내부 이미지는 `public/assets/`에 넣고 함께 커밋하세요. 파일명 대소문자를 정확히 맞춰야 합니다. 외부 이미지는 일반 `<img>`로 표시하여 배포 시 호스트 목록을 미리 등록하지 않아도 됩니다.
- 영상 업로드 서버나 임시 blob URL 저장은 구현하지 않았습니다.

영상 모달은 닫기·ESC·배경 클릭, 스크롤 잠금, 포커스 복원, 키보드 접근과 모바일 크기를 지원합니다. 닫거나 다른 영상으로 바뀌면 기존 video를 정지·해제하고 iframe을 제거합니다. 자동재생 기본값은 꺼져 있습니다. 재생이 불가능하거나 임베드가 차단되는 경우를 위한 안내와 원본 링크를 제공합니다. 외부 iframe 내부 오류를 직접 읽을 수 있다고 가정하지 않습니다.

## JSON 저장 범위와 백업·복원

초기 기본 설정은 **`src/data/site-config.json` 하나**입니다. 브라우저에 유효한 저장본이 없다면 이 파일을 사용합니다. 페이지가 시작될 때 기본값을 자동 저장하지 않으므로 기존 브라우저 저장본을 덮지 않습니다.

저장 시에는 전체 설정 객체를 검증하고 하나의 JSON 문자열로 직렬화하여 **`jdfilm.site-config.v1`** 키 하나에 저장합니다. 텍스트마다 키를 나누지 않습니다. localStorage의 `setItem`이 성공한 뒤에만 화면의 공통 상태와 저장 표시를 갱신합니다. 저장 공간 부족이나 브라우저 제한으로 실패하면 기존 화면과 저장본을 유지합니다. 화면에도 **“이 브라우저에 저장됨”**으로 표시합니다.

이 저장은 **브라우저 프로필과 origin(프로토콜·호스트·포트)** 단위입니다. `localhost:3000`, `127.0.0.1:3000`, 다른 포트, Vercel 미리보기 주소, 운영 도메인은 서로 다른 저장 영역입니다. 다른 기기·브라우저·사용자에게 자동 반영되지 않습니다. 로그아웃해도 콘텐츠는 유지되지만 사이트 데이터 삭제, 시크릿 세션 종료 등으로 지워질 수 있으므로 JSON을 백업하세요.

로그인 상태는 별도의 sessionStorage 키 **`jdfilm.admin-session`**에 있으며 콘텐츠 JSON과 분리합니다.

### 내보내기와 불러오기

1. 관리자 도구의 **JSON 내보내기**로 현재 저장 설정을 `site-config.json` 파일로 다운로드합니다.
2. **JSON 불러오기**에서 파일을 선택합니다. JSON 구조, 버전, 필드, 색상, URL 및 영상 참조를 검증하고 오류 경로를 표시합니다.
3. 유효한 파일은 요약을 확인한 뒤 **페이지에서 미리보기**를 누릅니다. 실제 사이트 화면을 미리 보되 기존 저장본은 유지합니다.
4. **현재 브라우저에 적용**을 눌러야 localStorage에 저장됩니다. **미리보기 취소**는 기존 화면으로 돌아갑니다.

손상되었거나 지원하지 않는 버전의 브라우저 저장 데이터는 자동 삭제·덮어쓰지 않습니다. 기본 화면과 복구 안내를 표시하고 **보존된 저장 데이터 다운로드**로 원문을 백업할 수 있습니다. 정상 JSON을 불러와 적용하거나, 관리자 도구에서 **기본 설정 복원**을 선택하세요. 기본 설정 복원은 사용자 확인 후 실행하며 브라우저 저장에 실패하면 복원 완료로 표시하지 않습니다.

### 모든 방문자에게 보이는 기본 콘텐츠 변경

브라우저에서 저장하는 것만으로 GitHub 파일이나 Vercel 배포 파일이 바뀌지 않습니다. 공통 기본값을 갱신하려면:

1. 편집한 설정을 JSON으로 내보냅니다.
2. 기존 기본 JSON을 백업한 뒤 내보낸 파일로 **`src/data/site-config.json`**을 갱신합니다.
3. `npm run typecheck`, `npm test`, `npm run build`로 검증합니다.
4. 해당 JSON과 새 이미지 자산을 커밋·푸시하고 Vercel을 재배포합니다.
5. 브라우저에 예전 사용자 저장본이 남아 있으면 그 저장본이 우선합니다. 새 기본값을 보려면 관리자에서 **기본 설정 복원**을 확인하거나 브라우저 사이트 데이터를 지우세요.

현재 JSON에는 `schemaVersion`, 저장 메타데이터, `site`, `theme`, `navigation`, `pages`, `videos`, `sections`, `player`가 포함됩니다. 영상 데이터는 `videos`에 한 번만 두고 대표 슬롯과 섹션에는 ID만 저장합니다. 비밀번호·로그인 상태는 넣지 않습니다. `revision`은 브라우저 저장 횟수용 메타데이터이며 서버의 동시 수정 제어를 의미하지 않습니다.

## GitHub 업로드

작업 시작 시 로컬 폴더에는 Git 저장소가 없었고, 원격 `https://github.com/EdgeRunner107/JDFILM.git`은 브랜치가 없는 빈 저장소였습니다. 로컬 **`main` 브랜치를 초기화**하고 **`origin`을 위 주소로 추가**했습니다. 원격 연결과 기존 이력을 덮어쓰지 않으며 force push를 사용하지 않습니다. 실제 업로드 상태는 `git rev-parse HEAD`와 `git ls-remote origin refs/heads/main`의 커밋 해시를 비교해 확인할 수 있습니다.

내용을 검토한 다음 현재 폴더에서 실행하세요:

```powershell
git status
git remote -v
git add .
git diff --cached --stat
git commit -m "Build JDFILM Next.js portfolio with inline editing"
git push -u origin main
```

GitHub 인증은 본인 계정으로 진행하세요. 작업 이후 원격에 다른 커밋이 생겼다면 푸시 전에 원격 이력을 확인하고 병합해야 합니다. 강제 푸시는 사용하지 마세요. 원본 HTML과 이전 구현은 보존되어 있으며, `legacy/node-json/`은 이번 Next.js 실행 대상이 아닙니다.

`.gitignore`는 `node_modules`, `.next`, `test-results`, `.vercel`, `.env*`, 빌드 캐시와 임시 파일을 제외합니다. Next.js가 생성하는 타입 파일은 `next typegen`/`next build`로 다시 만들어집니다. 원본 이미지가 추가되었다면 `public/assets/` 파일도 포함하세요.

## Vercel 배포

1. 소스를 위 GitHub 저장소에 푸시합니다.
2. Vercel에서 **Add New → Project**를 선택하고 GitHub의 **EdgeRunner107/JDFILM**을 Import합니다.
3. **Root Directory는 저장소 루트**, Framework Preset은 **Next.js**로 선택합니다.
4. Node.js는 **24.x**, Build Command는 기본 `npm run build`, Output Directory는 Next.js 기본값을 유지합니다. Install Command는 기본 npm 감지 또는 `npm ci`를 사용합니다.
5. 필수 환경변수·DB·외부 서비스 키를 추가하지 않고 Deploy합니다.
6. 배포가 성공하면 발급된 주소에서 초기 화면과 관리자 비밀번호 `1234`를 확인합니다.

프로젝트 루트에 `package.json`, `package-lock.json`, `next.config.ts`, `src/app`이 있어 표준 Next.js 프로젝트로 인식됩니다. 불필요한 `vercel.json`은 추가하지 않았습니다. Vercel의 Next.js 기본 지원과 Node.js 24.x 지원을 공식 문서에서 확인했습니다. [Next.js on Vercel](https://vercel.com/docs/frameworks/full-stack/nextjs), [지원 Node.js 버전](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions)

로컬 개발·프로덕션 실행과 빌드를 검증했습니다. GitHub 업로드와 Vercel 배포는 별개이며, **실제 Vercel 배포는 진행하지 않았습니다.**

## 주요 파일과 DB 교체 위치

| 파일 | 역할 |
| --- | --- |
| `src/app/layout.tsx`, `page.tsx` | App Router 루트, 메타데이터, 공통 Provider, 방문자 페이지 |
| `src/app/globals.css` | 원본 디자인, 반응형 카드·가로 목록, 편집창과 도구 스타일 |
| `src/data/site-config.json` | 공통 배포 기본 콘텐츠 한 곳 |
| `src/lib/config-schema.ts` | TypeScript 타입과 구조·색상·URL·영상 참조 검증, YouTube ID 추출 |
| `src/lib/config-storage.ts` | `loadConfig`, `saveConfig`, `exportConfig`, `importConfig`, `resetConfig` 브라우저 저장소 구현 |
| `src/lib/default-config.ts` | 기본 JSON 로드와 검증, 초안 복제 |
| `src/lib/demo-auth.ts` | 고정 비밀번호 한 곳, 시연용 sessionStorage 로그인 |
| `src/components/site-provider.tsx` | 공통 설정·관리자 상태·저장 결과·미리보기 상태 |
| `src/components/portfolio.tsx` | 사이트 구성과 탭 이동, 영역별 편집 진입 |
| `src/components/editors.tsx` | 텍스트·배경색·대표 슬롯·목록·영상·JSON 편집창 |
| `src/components/editor-fields.tsx`, `editable.tsx` | 공통 폼, 오류 표시, 연필 편집 버튼 |
| `src/components/film-card.tsx`, `carousel.tsx` | HTML 메타데이터 카드, 독립 화살표·드래그·스와이프·진행선 |
| `src/components/modal.tsx`, `player-modal.tsx` | 모달 수명·포커스·스크롤 관리, 영상 유형별 플레이어 |
| `public/assets/*.webp` | 배포에 포함되는 13개 텍스트 없는 샘플 썸네일 |
| `tests/config.test.ts`, `tests/browser.mjs` | 저장·검증 단위 테스트와 실제 브라우저 시나리오 |
| `FRAME-portfolio.html` | 보존한 원본 HTML |
| `legacy/node-json/` | 이전 서버 저장·대시보드 구현 보관. 현재 앱에서 사용하지 않음 |

다음 단계에서 DB를 연결할 위치는 **`src/lib/config-storage.ts`**입니다. 외부 저장소 구현을 붙이고 **`site-provider.tsx`의 로드/저장 호출을 비동기 처리**하면 됩니다. 텍스트·영상 편집창과 방문자 컴포넌트는 이 Provider의 인터페이스를 유지하여 재사용할 수 있습니다. 이번에는 동기 브라우저 저장을 사용하므로 DB 도입 때 Provider의 `commit`을 Promise 기반으로 조정해야 한다는 점을 구분합니다. DB 인증·저장 충돌·공통 반영은 다음 단계이며, 사용하지 않는 DB SDK나 키는 추가하지 않았습니다.

## 검증과 남은 제한

```powershell
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
npm.cmd run test:browser
```

브라우저 테스트는 빌드 결과로 임시 프로덕션 서버(포트 3100)와 설치된 Microsoft Edge를 실행하고, 종료 시 정리합니다. Chrome을 사용하려면 `$env:BROWSER_CHANNEL='chrome'`을 설정하세요. 이미 띄운 서버를 검사하려면 `$env:TEST_BASE_URL='http://localhost:3000'`을 지정할 수 있습니다. 테스트용 브라우저 컨텍스트에서만 저장하며 사용자 브라우저 데이터와 기본 JSON을 변경하지 않습니다.

TypeScript, 프로덕션 빌드, **단위 테스트 12개**, **Edge 브라우저 시나리오 18개**가 통과했습니다. 검증 내용과 스크린샷 위치는 `VERIFICATION.md`에 정리했습니다.

원본 HTML에는 실제 영상 주소가 없었습니다. **13개 샘플 썸네일 모두** 시안 이미지의 글자 없는 상단 영역을 잘라 사용했으며 제목·분류·연도·시간·재생 아이콘은 HTML 요소입니다. 원래 구도와 달라질 수 있으므로 운영 시 텍스트 없는 원본 사진으로 교체하세요. `BLUE NIGHTS`, `PEAK FORM`, `THE CRAFTSMAN`은 시안에서 시간이 잘려 있어 임의로 만들지 않고 비워 두었습니다.

별도 첨부 디자인 이미지 파일은 이번 요청 폴더에 없어 원본 HTML을 시각 기준으로 사용했습니다. 실제 작품의 재생·소리·YouTube별 임베드 허용은 사용자 영상 주소가 제공되지 않아 검증하지 못했습니다. 브라우저 테스트는 생성된 iframe 주소와 video의 생성·중지·해제, 원본 링크를 확인합니다. 터치는 브라우저 에뮬레이션이며 물리 모바일 기기 검증은 수행하지 않았습니다.
