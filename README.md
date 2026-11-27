# JDFILM · FRAME 포트폴리오

Next.js App Router + React + TypeScript 영상 포트폴리오입니다. 원본의 코발트 블루 기본 디자인, 큰 대표 영상 1개와 작은 영상 4개, 가로 목록 3개와 화면 내 관리자 편집을 유지합니다. 현재 배경색과 문구는 **DB에 저장된 설정을 우선**합니다.

사이트 공통 설정은 **Supabase `public.jdfilm_site_settings`의 `id = main` 행**에서 읽습니다. 관리자는 Supabase Auth의 이메일·비밀번호로 로그인하고, 로그인한 사용자 ID와 행의 `admin_user_id`가 일치할 때만 편집할 수 있습니다. 최종 DB 수정 권한은 기존 RLS가 판단합니다. 이전 고정 비밀번호와 임시 sessionStorage 플래그는 더 이상 사용하지 않습니다.

## 설치와 실행

Node.js **24.x**를 사용하세요.

```powershell
npm.cmd ci
Copy-Item .env.example .env.local
```

`.env.local`의 두 변수에 본인의 Supabase 프로젝트 URL과 브라우저용 Publishable key를 입력하세요. 이번 로컬 작업 폴더에는 요청에서 제공한 실제 두 값을 이미 적용했습니다. **`.env.local`은 Git에 포함되지 않습니다.** 저장소의 `.env.example`은 자리표시자만 포함합니다.

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_your_public_key
```

`service_role`, Secret key, DB 비밀번호는 사용하지 않습니다. 관리자 이메일·비밀번호는 로그인할 때 직접 입력하며 환경변수나 소스·설정 JSON에 저장하지 않습니다.

```powershell
npm.cmd run dev
```

<http://localhost:3000>에서 접속합니다. 프로덕션 실행:

```powershell
npm.cmd run typecheck
npm.cmd run build
npm.cmd start
```

일반 셸에서는 `npm.cmd` 대신 `npm`을 사용하면 됩니다. 별도 Express, 설정 저장 API Route, Edge Function, Python 서버를 추가하지 않았습니다. 프론트엔드의 Supabase JavaScript SDK로 Auth와 Data API에 직접 연결합니다.

## 설정 조회와 미등록 상태

접속 시 다음 컬럼을 조회하고 JSON 스키마를 검증합니다.

```text
table: jdfilm_site_settings
filter: id = main
select: id, config, admin_user_id, revision, updated_at
```

- 정상 JSON: DB 설정을 공통 상태에 적용합니다. 기존 localStorage 설정은 읽거나 자동 이전하지 않습니다.
- 조회 중: 로딩 안내와 기본 화면을 표시합니다. 아직 DB를 읽은 결과가 아니라는 점을 구분합니다.
- `config = NULL`: 기본 화면을 표시하고 관리자에게 초기 등록이 필요하다고 안내합니다.
- `main` 행 없음: 테이블·행 준비 오류로 안내합니다. 프론트엔드에서 INSERT/UPSERT하지 않습니다.
- 네트워크/권한/테이블 오류: 조회 실패로 표시하고 다시 조회할 수 있습니다. 설정 없음으로 취급하지 않습니다.
- JSON 구조 불일치: 오류 경로를 표시하고 DB 원본을 보존합니다. 기본값으로 덮지 않습니다.

프로젝트의 `src/data/site-config.json`은 초기 등록 후보와 오류 시 기본 화면 용도로 남아 있습니다. 일반 방문자 접속이나 조회 실패는 DB에 어떤 설정도 저장하지 않습니다. DB에 저장된 사용자 색상·문구가 기본 시안과 다르면 그 DB 값을 표시합니다.

## 관리자 로그인

1. 페이지 하단의 **관리자 로그인**을 누릅니다.
2. Supabase Auth에 이미 등록된 **관리자 이메일**과 **관리자 비밀번호**를 입력합니다.
3. `signInWithPassword`로 인증한 뒤 `getUser`로 사용자를 확인하고 `main` 행의 `admin_user_id`와 비교합니다.
4. 지정 관리자만 상단 도구와 각 영역의 편집 버튼을 봅니다. 다른 계정은 로그인되어도 편집 도구가 나타나지 않고 권한 안내를 표시합니다.

회원가입·비밀번호 재설정 화면은 추가하지 않았습니다. 관리자 계정이나 비밀번호를 자동 생성하지 않았습니다. 기존 `1234` 인증 모듈은 제거했습니다. Supabase SDK가 세션을 복원하며 인증 이벤트 구독은 정리 함수에서 해제합니다. Auth 토큰은 SDK의 세션 저장 영역에만 있고 사이트 JSON이나 내보내기에 포함되지 않습니다.

**로그아웃**은 `supabase.auth.signOut()`을 호출합니다. 관리자 도구와 편집창을 정리하고 DB에 저장된 콘텐츠는 유지합니다. 다른 탭의 로그아웃 등 인증 상태 변경에도 대응합니다. 저장하지 않은 편집 내용은 현재 탭의 메모리에 보관하여 다시 로그인한 뒤 **보관한 초안 다운로드**로 복구할 수 있습니다. 탭을 닫거나 새로고침하면 이 메모리 초안은 사라지므로 먼저 다운로드하세요.

## 기존 화면 내 편집

브랜드, 메뉴 문구, 메인 제목·좌우 소개, 페이지 제목·설명, ABOUT 본문, 섹션 제목과 드래그 안내 옆의 **편집**으로 해당 항목을 수정합니다. 긴 문구는 줄바꿈을 유지합니다. 표시 이름을 바꿔도 내부 페이지·영상 ID는 유지합니다.

**배경색**은 컬러 선택기·HEX 입력·미리보기·취소·저장을 지원합니다. **대표 영상 편집**은 큰 영상 1개와 작은 영상 4개를 연결하고 순서를 바꿉니다. ABOUT 프로필, REEL 쇼릴, CONTACT 이메일·연락처·외부 링크도 기존 버튼으로 편집합니다.

영상 목록 편집:

1. 섹션의 **목록 편집**을 엽니다.
2. 오른쪽 폼에서 영상을 추가하거나 수정하고 **목록에 추가 / 수정 적용**을 누릅니다. 이 단계는 창 안의 초안만 바꿉니다.
3. 왼쪽 목록의 위로·아래로·삭제로 연결 순서를 바꿉니다. 목록에서 삭제해도 영상 원본은 남습니다.
4. 마지막 **목록 저장**을 눌러야 DB에 반영됩니다. 취소하면 추가·수정·연결 해제·정렬을 모두 버립니다.

같은 영상은 하나의 ID로 메인·여러 섹션·REEL에서 참조합니다. 영상 원본 삭제는 별도 동작이며 사용 위치가 있으면 차단합니다. 기존 YouTube / 직접 영상 모달, 닫을 때 재생 중지, 캐러셀 화살표·마우스 드래그·모바일 스와이프와 반응형을 유지했습니다.

## DB 저장·버전 충돌·오류 복구

모든 저장은 전체 설정 객체를 검증한 후 다음 형태로 요청합니다.

```ts
supabase.from('jdfilm_site_settings')
  .update({ config: nextConfig })
  .eq('id', 'main')
  .eq('revision', loadedRevision)
  .select('config, revision, updated_at')
  .maybeSingle()
```

`config`는 JSON 문자열이 아니라 **객체**입니다. UPDATE 본문에는 `config`만 포함합니다. `id`, `admin_user_id`, DB `revision`, `updated_at`은 클라이언트가 수정하지 않습니다. DB 트리거가 버전과 시각을 갱신합니다.

DB `revision`은 JSON 내부의 `revision`과 **별도**로 관리합니다. JSON의 저장 메타데이터는 요청 전에 임의 갱신하지 않으며 DB가 반환한 JSON을 그대로 검증해 적용합니다. 큰 DB 버전은 문자열로 보관하고 정밀도를 잃은 숫자는 거절합니다.

- 성공한 응답에 유효한 `config`, 증가한 DB `revision`, `updated_at`이 모두 있어야 **DB에 저장됨**으로 표시합니다.
- 저장 중에는 입력과 저장·닫기 버튼을 잠그고 중복 요청을 방지합니다. 다른 저장 요청을 자동 대기·재시도하지 않습니다.
- 오류가 있거나 응답 행이 없으면 저장 완료로 표시하지 않습니다. localStorage 저장으로 대체하지 않습니다.
- revision 충돌·권한 거절·결과 불확실 시 최신 DB 상태를 **조회만** 하고 초안과 편집 기준 버전을 유지합니다. 최신 JSON으로 자동 덮어쓰거나 UPDATE를 재시도하지 않습니다.
- 오류 창의 **초안 다운로드**, **최신 DB JSON 다운로드**로 내용을 비교할 수 있습니다. **DB 상태 다시 확인**은 조회만 수행합니다.
- **최신 DB 설정 불러오기**를 확인하면 초안을 메모리에 보관하고 최신 상태를 표시하며 편집창을 닫습니다. 변경할 항목을 검토해 다시 편집하세요. 이전 전체 JSON을 재적용하면 다른 사람의 변경을 되돌릴 수 있으므로 필요한 변경만 합치세요.

타임아웃은 서버에서 실제로 반영되었는지 불확실할 수 있습니다. 자동 재시도하지 말고 DB 상태를 다시 조회하고 최신 JSON과 초안을 비교하세요. 실제 저장 완료 응답을 받지 못한 경우 조회 확인과 저장 성공을 구분해 표시합니다.

## JSON 백업·가져오기·이전

**JSON 내보내기**는 현재 적용 중인 저장 설정을 `site-config.json`으로 다운로드합니다. 비밀번호·세션·토큰은 포함되지 않습니다.

**JSON 불러오기 → 파일 검증 → 페이지에서 미리보기 → DB에 적용** 순서로 반영합니다. 파일 선택이나 미리보기만으로 DB를 바꾸지 않습니다. 잘못된 JSON은 항목별 오류를 표시하고 현재 설정을 유지합니다.

이전 `jdfilm.site-config.v1` localStorage 값은 자동으로 읽거나 DB에 올리지 않습니다. 관리자 도구의 **기존 브라우저 설정 가져오기**로 명시적으로 선택한 경우에만 읽고 검증·미리보기·최종 DB 적용을 거칩니다. 원래 브라우저 값은 지우거나 바꾸지 않습니다.

**기본 설정 복원**은 프로젝트 기본 JSON을 DB에 저장하는 동작이므로 모든 방문자에게 적용됩니다. 반드시 사용자 확인을 거칩니다. `config = NULL`일 때는 **기본 설정 DB 등록**으로 표시합니다. 이때도 기존 `main` 행에 UPDATE만 하며, 행 추가·삭제는 하지 않습니다.

## DB와 권한 준비 범위

연결된 공개 Data API에서 기존 `main` 행, 정상 JSON, DB 버전·시각과 관리자 ID 존재를 확인했습니다. 테이블을 삭제·재생성하거나 정책을 바꾸지 않았습니다. 브라우저용 키로 RLS 정책 정의나 트리거 SQL을 확인할 관리 권한은 없으며, 실계정도 제공되지 않아 실제 관리자 UPDATE·트리거 실행은 검증하지 않았습니다.

기존 정책은 다음 조건을 충족해야 합니다.

- anon / authenticated가 `main`의 설정과 관리자 ID·버전·시각을 SELECT 가능.
- authenticated가 `config`만 UPDATE 가능.
- UPDATE RLS가 `auth.uid() = admin_user_id`인 계정만 허용.
- UPDATE 트리거가 `revision`을 증가시키고 `updated_at`을 갱신.
- 브라우저의 설정 행 INSERT/DELETE는 불허.

실제 조회 결과에서 요구한 컬럼과 행은 확인되었으므로 별도 구조 변경 SQL은 추가하지 않았습니다. 정책이나 트리거에 문제가 있다면 Supabase 대시보드에서 기존 정의를 점검하고 필요한 부분만 수정해야 합니다. 소스에 우회 권한이나 service_role 키를 넣지 마세요.

## Vercel 환경변수와 재배포

GitHub 푸시는 Vercel 환경변수를 등록하지 않습니다. 이번 작업에서는 Vercel 계정 연결이 확인되지 않아 **Vercel 환경변수를 직접 등록하지 않았고 실제 배포 상태도 확인하지 않았습니다**.

1. Vercel에서 GitHub `EdgeRunner107/JDFILM`과 연결된 프로젝트가 맞는지 확인합니다.
2. **Settings → Environment Variables**에서 다음 두 변수를 등록합니다. 실제 값은 로컬 `.env.local`에 적용한 값 또는 요청에서 제공한 값을 사용하세요.
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
3. **Production**을 선택하고, Preview에서도 테스트하려면 **Preview**에도 같은 프로젝트 값을 등록합니다.
4. 등록 후 **새 빌드로 재배포**합니다. `NEXT_PUBLIC_` 값은 빌드에 포함되므로 예전 배포에 자동 적용되지 않습니다. 기존 빌드 캐시를 재사용하지 않는 새 배포가 확실합니다.
5. 배포 주소에서 DB 설정이 보이는지 확인하고 실제 관리자 계정으로 로그인합니다.
6. 한 항목을 저장한 후 Supabase에서 `revision`·`updated_at`이 바뀌는지 확인하고 다른 브라우저에서 새로고침합니다.

Next.js 기본 배포 방식, Node.js 24.x, 저장소 루트와 빌드 명령은 유지했습니다. 추가 API Route나 Vercel 전용 설정은 필요하지 않습니다. [Vercel 환경변수](https://vercel.com/docs/environment-variables), [Next.js 환경변수](https://nextjs.org/docs/app/guides/environment-variables)

## 파일 구성

| 파일 | 역할 |
| --- | --- |
| `src/lib/supabase-client.ts` | 환경변수 기반 브라우저 SDK 싱글턴, 테이블 타입, 요청 제한 시간 |
| `src/lib/config-storage.ts` | Data API 조회와 config-only UPDATE, DB 버전 검증, JSON 도구, 명시적 이전 설정 읽기 |
| `src/components/site-provider.tsx` | 비동기 공통 상태, Auth 세션·관리자 판별, 중복 저장 방지, 충돌 검토·초안 보관 |
| `src/components/editors.tsx` | 기존 편집 UI의 비동기 저장, 이메일 로그인, JSON 최종 적용 |
| `src/components/editor-fields.tsx` | 저장 중 버튼 상태, 오류·최신 DB/초안 검토 도구 |
| `src/components/modal.tsx` | 저장 중 입력·닫기 잠금, 기존 포커스·스크롤 관리 |
| `src/components/portfolio.tsx` | 로딩·미등록·오류 안내, 기존 브라우저 설정 이전 버튼, 관리자 UI 정리 |
| `src/lib/config-schema.ts`, `src/data/site-config.json` | 기존 스키마와 프로젝트 기본 JSON. 원본 데이터 유지 |
| `.env.example` | 공개 변수 자리표시자만 포함. 실제 `.env.local`은 Git 제외 |
| `tests/config.test.ts` | 실제 SDK를 모의 fetch에 연결한 조회·저장·오류 단위 테스트 |
| `tests/browser.mjs` | Auth/Data API를 모의한 브라우저 편집·충돌·세션·화면 회귀 검증 |
| `tests/live-read.mjs` | 실제 Supabase에서 GET만 수행하는 공개 조회·별도 브라우저 확인 |

이전 `src/lib/demo-auth.ts`는 제거했습니다. 원본 HTML, 썸네일, 기존 디자인·캐러셀·영상 컴포넌트와 `legacy/node-json/` 보관본은 유지합니다. 저장소 교체 지점은 계속 `config-storage.ts`이며 편집창은 공통 Provider를 통해 저장합니다.

## 검증

```powershell
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
npm.cmd run test:browser
npm.cmd run test:live
```

브라우저 테스트는 설치된 Microsoft Edge를 기본으로 사용합니다. Chrome이면 `$env:BROWSER_CHANNEL='chrome'`을 설정하세요. 빌드 후 테스트가 임시 프로덕션 서버를 띄우고 종료합니다. 기존 서버는 `TEST_BASE_URL`로 지정할 수 있습니다.

- 단위 테스트는 실제 Supabase SDK와 **모의 HTTP 응답**을 사용합니다.
- 브라우저 테스트의 로그인·저장·RLS 거절·트리거 버전 증가는 **모의 Auth/Data API**로 검증합니다. 실제 계정을 생성하거나 실제 DB에 쓰지 않습니다.
- `test:live`는 실제 Supabase와 서로 다른 브라우저 컨텍스트 2개에서 **공개 GET만** 수행합니다. 실제 관리자 로그인을 시험하지 않습니다.
- 실제 관리자 로그인, 실제 UPDATE, 실제 RLS 차단·트리거 갱신은 운영 계정으로 추가 확인해야 합니다. 이를 완료했다고 보고하지 않습니다.

현재 검증 결과는 단위 테스트 **18개**, 모의 API 브라우저 시나리오 **17개** 통과와 실제 공개 조회입니다.

자세한 결과는 `VERIFICATION.md`를 확인하세요. 원본 영상 주소가 비어 있던 샘플과 글자 없는 영역을 잘라 만든 13개 썸네일은 계속 교체할 수 있습니다. 새로 등록하는 영상은 YouTube 또는 직접 재생 HTTP(S) 주소를 사용하고, 텍스트 없는 원본 썸네일을 권장합니다.
