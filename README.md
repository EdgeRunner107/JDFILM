# JDFILM · FRAME 포트폴리오

Next.js App Router + React + TypeScript 영상 포트폴리오입니다. 큰 대표 영상 1개와 작은 영상 4개, 기존 가로 목록과 화면 내 관리자 편집을 유지합니다. WORK의 영상 섹션은 동적으로 추가할 수 있습니다. 프로젝트 기본 콘텐츠는 사용자가 내보낸 `site-config (1).json`을 반영한 **재이디필름 / JD FILM / #031230**이며, 현재 화면은 항상 **DB 최신 설정을 우선**합니다.

사이트 공통 설정은 **Supabase `public.jdfilm_site_settings`의 `id = main` 행**에서 읽습니다. 관리자는 Supabase Auth의 이메일·비밀번호로 로그인하고, 로그인한 사용자 ID와 행의 `admin_user_id`가 일치할 때만 편집할 수 있습니다. 최종 DB 수정 권한은 기존 RLS가 판단합니다. 이전 고정 비밀번호와 임시 sessionStorage 플래그는 더 이상 사용하지 않습니다.

## ABOUT 콜라주·사이트 공유 정보

문서·브라우저·OG·Twitter 기본 제목은 **`JDFILM_Portfolio`**입니다. 기존 브랜드와 WORK 메인 제목은 별도 콘텐츠로 유지합니다. 확인된 운영 주소는 **https://jdfilm-ten.vercel.app**입니다.

ABOUT 제목·우측 소개·넓은 구분선과 공통 헤더/푸터는 기존 크기와 정렬을 유지합니다. 갤러리 표시 영역 `.about-collage`만 **콘텐츠 프레임 너비의 80%**로 중앙 정렬합니다. 화면 전체나 긴 트랙의 80%가 아닙니다. PC 최대 420px 제한을 제거했습니다. 소개 글은 스크롤 영역 밖의 아래쪽에 별도로 중앙 배치하고, 너비 80%/최대 640px 안에서 왼쪽 정렬합니다. 기본 제목 26px/본문 15px·줄 간격 1.6/보조 문구 12px이며 기존 개별 폰트·PC/모바일 크기가 우선합니다.

사진은 **항상 같은 크기의 정사각형, 2행, 6px 간격**입니다. 저장된 사진 배열의 순서대로 위·아래를 채우고 오른쪽 다음 열로 이어집니다. 5장 이상이면 처음 두 열이 완전히 보이고 세 번째 실제 열의 12%가 노출됩니다. 열 너비는 `(표시 영역 너비 - 간격 2개) / 2.12`로 계산합니다. 4장 이하는 노출 여유 없이 두 열에 배치하며, 1~2장은 한 열을 중앙에 배치합니다. 홀수 장의 마지막 빈칸을 복제 사진으로 채우지 않습니다. 기존 `featuredImageId`는 JSON 호환을 위해 보존하되 사진 크기나 표시 순서를 바꾸지 않습니다. 영상 16:9 규칙에는 영향을 주지 않습니다.

PC는 한 열씩 이동하는 좌우 버튼·마우스/펜 드래그·가로 휠·실제 가로 스크롤바, 모바일은 네이티브 좌우 스와이프를 지원합니다. 두 행이 함께 움직이고 세로 페이지 스크롤은 유지됩니다. 버튼 상태는 실제 스크롤 위치와 연동되며 4장 이하는 이동 UI를 표시하지 않습니다. 갤러리에 키보드 포커스를 두면 방향키·Home·End로 이동할 수 있습니다. 안내 문구 `pages.about.dragLabel`/`swipeLabel`은 각각 **DRAG TO EXPLORE ↔** / **SWIPE TO EXPLORE ↔**로 시작하며, 해당 문구의 편집 버튼으로 내용·폰트·PC/모바일 크기를 저장할 수 있습니다. 기존 WORK 안내 문구와 독립적입니다.

CONTACT는 설명·이메일·전화·외부 링크를 최대 640px의 `.contact-body` 한 그룹으로 묶습니다. 그룹은 가로 중앙, 각 문구는 같은 시작선에 왼쪽 정렬하며 긴 이메일과 URL은 줄바꿈합니다. 제목·헤더·다른 페이지 정렬과 기존 연락처/링크/개별 스타일은 유지합니다.

초기 샘플은 [Pexels 사진 6장과 출처·사용 조건](public/assets/about-samples/SOURCES.md)을 `public/assets/about-samples/`에 고정 WebP 파일로 포함했습니다. 초기 순서는 오퍼레이터/스튜디오 팀/카메라/해안/모니터/조명 현장입니다. 이미 저장된 사용자 사진과 순서는 바꾸지 않습니다. 랜덤 URL·외부 핫링크에 의존하지 않으며 실제 JDFILM 촬영 실적이 아닌 **샘플 이미지**로 표시합니다. 사이트/공유 이미지는 기존 JD STUDIO 로고를 유지합니다.

### 사진별 업로드·교체·크롭

1. 지정 관리자 로그인 → ABOUT의 **콜라주 편집** 또는 각 사진의 **사진 편집**을 엽니다. 상단 **사진 추가**는 독립 ID의 새 초안을 만듭니다.
2. 해당 항목에서 파일을 선택합니다. PNG/JPEG/WebP, 확장자·시그니처·Content-Type 일치, 파일당 5MB, 4천만 화소 이하를 검증하고 EXIF 회전을 반영합니다.
3. 크롭 창에서 실제 정사각형 영역을 보고 드래그(모바일 터치 포함), 가로·세로 위치, 100~400% 확대를 조절합니다. 작은 원본은 해상도 부족을 안내하며 삭제하지 않습니다.
4. **적용**하면 원본을 보존하고, 같은 원본 비율에서 cover로 계산한 영역을 1200×1200 WebP로 생성합니다. WebP 미지원 환경은 PNG로 저장합니다. 실제 MIME에 맞는 확장자와 Content-Type을 사용합니다. 로고와 공유 이미지에는 이 정사각형 크롭을 적용하지 않습니다.
5. 원본/표시용 파일은 기존 `jdfilm-assets`에 각각 고유 경로로 올립니다. 공개 GET 확인 후 이 사진의 초안만 갱신하며, 다른 사진은 유지합니다. 실패하면 해당 사진의 오류를 표시하고 기존 사진과 다른 초안은 보존합니다.
6. 대체 텍스트·설명, 위로/아래로 순서 변경, 목록 삭제를 편집하고 **저장**해야 공통 config에 반영됩니다. 목록의 첫 항목은 첫 열 위, 두 번째는 첫 열 아래, 세 번째는 둘째 열 위입니다. 업로드 완료와 DB 저장 완료는 구분합니다. 취소는 공개 설정을 바꾸지 않습니다.
7. 다시 **크롭 위치 조정**을 열면 원본 URL을 읽어 처리하므로 기존 표시용 사진을 반복해서 자르지 않습니다. 예전 URL 사진도 CSS cover로 표시하며 재업로드는 요구하지 않습니다. 외부 URL이 CORS 읽기를 허용하지 않으면 원본 파일을 선택해 교체하세요.

사진 삭제는 목록에서만 제거합니다. 기존 Storage 파일을 자동 영구 삭제하지 않으며, 이번 편집에서 새로 올린 미참조 파일만 기존 안전한 정리 흐름을 사용합니다. 초기 샘플도 각각 독립 ID의 정상 이미지 항목으로 편집합니다. 한 장 교체는 다른 다섯 장을 바꾸지 않습니다. 샘플 원본은 같은 사이트의 로컬 파일로 읽어 다시 크롭할 수 있고, 실제 업로드 원본/표시용 파일은 기존 Supabase Storage에 저장됩니다.

### 사이트·공유 설정과 서버 반영

관리자 상단 **사이트·공유 설정**에서 제목, 공유 설명, 운영 HTTPS 주소, 공유 이미지/대체 설명을 확인·수정합니다. 업로드한 공유 이미지는 배경 안에 원본 비율을 유지해 contain 배치한 1200×630 PNG입니다. 기본 로고 공유 이미지는 저장소의 `public/assets/jdfilm-share.png`입니다. [이미지 제작 기록](public/assets/SHARE-IMAGE.md).

Next.js App Router `generateMetadata`는 기존 공개 설정 저장소를 서버에서 읽습니다. `cache: no-store`, 동적 렌더링으로 **저장 후 다음 HTTP 요청부터** DB 값을 반영하며 재배포가 필요하지 않습니다. React `cache`는 같은 요청 안에서만 조회를 합칩니다. 서버 공개 조회는 3.5초 제한이며 실패 시 올바른 제목·운영 HTTPS 주소·기본 공유 이미지 메타데이터를 제공합니다. 실제 포트폴리오는 여전히 기존 Provider의 검증된 DB 설정을 기다립니다.

`htmlLimitedBots: /.*/`로 메타데이터를 초기 `<head>`에 완성해 일반 요청과 Facebook/Twitter/카카오처럼 JavaScript를 실행하지 않는 크롤러도 읽습니다. 이 때문에 첫 HTTP 응답은 메타데이터 조회를 기다릴 수 있습니다. hash 기반 WORK/ABOUT/CONTACT 구조는 유지하고 제목 템플릿이나 별도 OG 파일 우선순위 충돌은 만들지 않았습니다. 이 코드 배포는 필요하지만 이후 관리자 공유 설정 수정에는 새 배포가 필요 없습니다.

기존 공유 서비스의 캐시는 앱 DB 캐시와 다릅니다. 카카오 [OG 캐시 초기화 도구](https://developers.kakao.com/tool/clear/og)에 이미지 URL이 아닌 **공유한 페이지 URL**을 입력해 초기화한 후 다시 공유하세요. 이미지 변경은 새 UUID 파일 URL을 사용합니다. 기존 채팅에 생성된 카드가 소급 갱신되지는 않을 수 있습니다. 실제 카카오/X 앱의 계정별 공유 결과는 별도 확인이 필요합니다.

### v5 JSON과 기존 데이터

`pages.about.dragLabel`과 `pages.about.swipeLabel`은 정식 문자열 설정입니다. 공통 `configSchema`에서 명시적으로 검증하고 이 스키마에서 `SiteConfig` 타입을 추론합니다. 서버 메타데이터/클라이언트 로딩, 관리자 미리보기, 저장 전·저장 응답 검증, JSON 가져오기·내보내기가 모두 같은 경로를 사용합니다. 별도의 느슨한 로딩 스키마는 없습니다.

이전 v1~v5 JSON에서 필드가 없을 때만 `ABOUT_HINT_DEFAULTS`를 메모리에서 보충합니다. 사용자 지정 문자열과 공백·한글·기호·줄바꿈·빈 문자열은 유지하며 잘못된 자료형과 관계없는 unknown 키는 계속 거부합니다. 조회 시 DB 자동 저장이나 버전 증가는 없습니다. 기본 JSON에도 두 필드가 포함되며, 안내 문구 편집기는 여러 줄 입력을 지원합니다. `npm run test:about-hints`는 모의 관리자 편집·저장·다시 읽기·JSON 왕복·실패 복구를 검증합니다.

v1~v4를 메모리에서 v5로 읽고 초기 접속 시 DB에 쓰지 않습니다. **기존 버전의 ABOUT 이미지 배열이 비어 있고 legacy 단일 이미지도 없는 경우에만** 샘플 6장을 초기 구성으로 제공합니다. 기존 사용자 이미지가 있으면 샘플을 합치거나 덮어쓰지 않습니다. 다음 정상 관리자 저장/JSON 내보내기에는 v5와 해당 사진 목록이 포함됩니다. v5에서 사진을 교체·삭제하면 빈 배열도 그대로 보존하므로 재접속/저장 시 샘플이 재생성되지 않습니다. 의도적으로 사진을 비운 JSON도 v5로 보관하세요. 예전 빈 v1~v4 JSON을 새로 가져오면 초기화 규칙이 다시 적용됩니다.

v1~v3의 이전 사이트 제목 마이그레이션과 카드 기본 크기 정리 규칙을 유지합니다. v4 이후 사용자가 저장한 제목·폰트·개별 크기는 유지하며 브랜드·WORK 제목·ABOUT 소개/본문·사진 ID/URL/순서·영상·테마를 보존합니다.

```text
site: title, description, url, shareImage:{url,alt,width,height}
pages.about: subtitle, eyebrow, areas:[{id,label}], contactLabel,
             footerLeft, footerRight, featuredImageId, images:[
  { id, url, alt, caption,
    original:{url,path,width,height,mime}|null,
    display:{url,path,width,height,mime}|null,
    crop:{x:0..1,y:0..1,zoom:1..4} }
]
```

`images` 배열이 순서를 나타내며 대표 사진은 고유 ID로 연결합니다. legacy 단일 `image/imageAlt`도 기존처럼 첫 항목으로 읽습니다. JSON에 파일/Blob/base64를 저장하지 않습니다. 새 방문자 문구는 기존 항목별 내용·폰트·PC/모바일 크기 편집에 연결했습니다.

**추가 Supabase 설정 없음.** 기존 업로드가 사용하는 버킷·Auth·main 관리자·RLS·revision 저장 흐름을 그대로 사용합니다. 이번 작업은 버킷/정책/계정/설정 테이블을 초기화하거나 변경하지 않습니다. 실제 원격 관리자 업로드·UPDATE는 관리자 세션이 없어 수행하지 않았으며, 모의 API 브라우저 검증과 구분합니다.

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
- 최초 조회 중: `#031230` 배경의 단순 로딩 화면만 서버 렌더링합니다. 브랜드·제목·카드·푸터 등 실제 포트폴리오 DOM을 만들지 않습니다.
- `config = NULL`: 포트폴리오 대신 초기 등록 안내와 관리자 로그인·등록 도구를 표시합니다.
- `main` 행 없음: 테이블·행 준비 오류로 안내합니다. 프론트엔드에서 INSERT/UPSERT하지 않습니다.
- 네트워크/권한/테이블 오류: 조회 실패로 표시하고 다시 조회할 수 있습니다. 설정 없음으로 취급하지 않습니다.
- JSON 구조 불일치: 오류 경로와 재시도 방법을 표시하고 DB 원본을 보존합니다. 기본 포트폴리오로 대체하거나 DB를 덮지 않습니다.

프로젝트의 `src/data/site-config.json`은 초기 등록 후보와 초기 배경색의 기준입니다. 일반 방문자 접속이나 조회 실패는 DB에 어떤 설정도 저장하지 않습니다. 이미 한 번 정상 설정을 표시한 뒤 재조회에 실패하면 마지막으로 확인한 화면을 유지하고 오류를 안내합니다. DB에 저장된 사용자 색상·문구가 프로젝트 기본값과 다르면 그 DB 값을 표시합니다.

### 2026-11-30 첨부 설정과 첫 화면 수정

`site-config (1).json`의 전체 내용을 기본 JSON으로 복사했습니다. 영상 **48개**, YouTube **44개**, 섹션 연결 **9 / 23 / 10개**, 메인 슬롯 ID, 순서, 빈 문자열·null·false 및 미사용 데이터까지 유지합니다. 원본 영상 주소를 변경하지 않고 플레이어/썸네일 처리 시 YouTube ID를 추출합니다. 문서 제목은 `site.title`(`FRAME — Film Portfolio`), 화면 제목은 `pages.work.title`(`JD FILM`)로 서로 다릅니다.

실제 Supabase `main` 행을 비교한 결과 DB 버전 **67**의 JSON이 첨부 파일과 완전히 같았습니다. 따라서 DB UPDATE, 권한·관리자·RLS 변경은 하지 않았습니다. 이후 관리자가 저장하면 여전히 그 DB 최신 값이 우선합니다.

기존 깜박임은 `DEFAULT_CONFIG` 상태로 실제 포트폴리오를 먼저 SSR/렌더링하고 나중에 비동기 DB 응답으로 교체했기 때문입니다. 현재는 `resolved` 상태를 분리하여 공개 설정이 검증되기 전에는 `ConfigBootScreen`만 렌더링합니다. SSR은 유지하며 문서·메타데이터·로딩 셸을 제공합니다. 기존 브라우저 SDK 조회와 Auth 수명주기를 유지하기 위해 클라이언트 준비 분기를 사용했습니다. 가림막, 고정 지연, `suppressHydrationWarning`, SSR 비활성화는 사용하지 않습니다.

전역 CSS 변수와 실제 포트폴리오를 같은 상태 갱신에서 적용합니다. 공개 설정 준비는 Auth 확인과 독립적이므로 인증이 늦어져도 사이트는 표시됩니다. 탭 이동·편집창·로그인으로 처음 로딩 화면을 반복하지 않습니다. 썸네일은 예약된 카드 크기 안에서 중립 배경을 보여 주고 개별 이미지가 로드되면 표시합니다. 이미지 URL이 바뀌면 이전 이미지를 재사용하지 않으며, 실패한 이미지는 해당 카드만 대체합니다. 모든 이미지나 플레이어 로드를 기다리지 않습니다.

## 관리자 로그인

1. 페이지 하단의 **관리자 로그인**을 누릅니다.
2. Supabase Auth에 이미 등록된 **관리자 이메일**과 **관리자 비밀번호**를 입력합니다.
3. `signInWithPassword`로 인증한 뒤 `getUser`로 사용자를 확인하고 `main` 행의 `admin_user_id`와 비교합니다.
4. 지정 관리자만 상단 도구와 각 영역의 편집 버튼을 봅니다. 다른 계정은 로그인되어도 편집 도구가 나타나지 않고 권한 안내를 표시합니다.

회원가입·비밀번호 재설정 화면은 추가하지 않았습니다. 관리자 계정이나 비밀번호를 자동 생성하지 않았습니다. 기존 `1234` 인증 모듈은 제거했습니다. Supabase SDK가 세션을 복원하며 인증 이벤트 구독은 정리 함수에서 해제합니다. Auth 토큰은 SDK의 세션 저장 영역에만 있고 사이트 JSON이나 내보내기에 포함되지 않습니다.

**로그아웃**은 `supabase.auth.signOut()`을 호출합니다. 관리자 도구와 편집창을 정리하고 DB에 저장된 콘텐츠는 유지합니다. 다른 탭의 로그아웃 등 인증 상태 변경에도 대응합니다. 저장하지 않은 편집 내용은 현재 탭의 메모리에 보관하여 다시 로그인한 뒤 **보관한 초안 다운로드**로 복구할 수 있습니다. 탭을 닫거나 새로고침하면 이 메모리 초안은 사라지므로 먼저 다운로드하세요.

## 기존 화면 내 편집

브랜드, 메뉴 문구, 메인 제목·좌우 소개, 페이지 제목·설명, ABOUT 본문, 섹션 제목과 드래그 안내 옆의 **편집**으로 해당 항목을 수정합니다. 긴 문구는 줄바꿈을 유지합니다. 표시 이름을 바꿔도 내부 페이지·영상 ID는 유지합니다.

**배경색**은 컬러 선택기·HEX 입력·미리보기·취소·저장을 지원합니다. **대표 영상 편집**은 큰 영상 1개와 작은 영상 4개를 연결하고 순서를 바꿉니다. ABOUT 이미지, REEL 쇼릴, CONTACT 이메일·연락처·외부 링크도 화면 안에서 편집합니다.

## 영상·텍스트·이미지 편집 확장

상단 메뉴는 WORK / ABOUT / CONTACT입니다. 이전 JSON의 내부 REEL 메뉴도 가져오기·DB 조회 시 제거하고, `#reel` 주소는 `#work`로 바꿉니다. `pages.reel`과 영상 원본·연결 데이터는 보존합니다. 프로젝트 기본 JSON에서도 REEL 메뉴 항목만 제거했습니다.

모든 영상 카드 제목의 PC·모바일 기본 크기는 **15px**입니다. 기존 v1/v2 문서는 v3로 읽을 때 영상 제목 스타일의 크기만 15px로 한 번 정리하고 폰트와 다른 텍스트 스타일은 보존합니다. **v3 저장 이후 수정한 개별 크기는 재조회·저장·JSON 재가져오기에서도 유지**합니다. 개별 설정을 초기화하거나 새 영상을 만들면 15px를 사용하고 편집창에도 15가 표시됩니다. 크기를 잠그는 `!important`는 사용하지 않습니다.

카드 제목은 `Intl.Segmenter`의 grapheme 단위로 20글자까지 표시하고, 초과하면 앞 20글자 뒤에 점 3개 `...`를 붙입니다. 공백·문장부호도 포함합니다. 원본 제목은 변경하지 않아 DB·JSON·편집창·목록 관리·영상 모달·접근성 이름에는 전체 제목이 유지됩니다. 마우스 툴팁도 전체 제목입니다. 공통 함수는 `src/lib/card-title.ts`입니다.

- 대표 5개, 가로 목록, REEL, 플레이어는 모두 16:9입니다. 실제 동영상은 `object-fit: contain`으로 세로 영상도 자르지 않습니다. ABOUT만 정사각형 cover/크롭을 사용하고 로고는 원래 비율을 유지합니다.
- 각 문구의 **편집**에서 내용, 폰트, PC/모바일 px 크기를 정합니다. 미입력 크기는 기존 디자인을 유지합니다. PC 8–300px, 모바일 8–180px를 검증합니다. **전체 기본값으로 되돌리기**는 해당 문구의 폰트·크기 재정의를 지웁니다. **페이지에서 미리보기** 후 취소하면 내용과 스타일 모두 복원됩니다. 저장해야 DB에 적용됩니다.
- 상단 **기본 폰트**는 개별 폰트가 없는 문구에 적용합니다. Pretendard·Noto Sans KR·나눔고딕은 `public/fonts/`의 실제 로컬 폰트를 사용합니다. 선택한 폰트만 브라우저에서 요청하며 기본 고딕·명조는 OS 폰트를 사용합니다. [라이선스 및 출처](public/fonts/README.md).
- 영상 편집창에는 제목·설명·분류·연도·재생시간별 글자 스타일과 PC/모바일 미리보기가 있습니다. 플레이어 안내·원본 링크 문구도 WORK 관리자 버튼에서 편집합니다. URL·ID·대체 텍스트는 글자 스타일 대상이 아닙니다.
- WORK 마지막의 **+ 영상 섹션 추가**로 새 목록을 만듭니다. 제목 옆 편집은 글자 스타일, **목록 편집**은 영상 연결·추가·해제·정렬·표시 및 섹션 위/아래 이동·삭제를 담당합니다. 변경 후 **목록 저장**을 누르세요. 섹션 삭제만 명시적 확인 후 즉시 DB 저장합니다. 다른 섹션과 영상 원본은 보존합니다. 빈/숨긴 목록은 방문자에게 표시하지 않습니다.
- 브랜드 옆 **로고 편집**에서 업로드/URL 교체·대체 텍스트·표시·PC/모바일 높이(기본 40/30px)를 정합니다. **첨부 로고로 복원**은 투명 처리한 `public/assets/jd-studio.png`를 사용합니다. 원본은 `public/assets/originals/`에 별도 보존했습니다.
- ABOUT **콜라주 편집/사진 편집**에서 최대 100장까지 개별 업로드·크롭·원본/표시용 이미지·설명·대체 텍스트·순서를 정합니다. 대표 사진과 설명 스타일은 고유 ID로 연결합니다. 소개 글은 사진 아래이며, 사진이 없으면 텍스트 화면을 유지합니다.
- YouTube는 주소 입력 즉시 자동 썸네일을 계산합니다. watch/공유/Shorts/embed/live와 추가 파라미터를 지원합니다. 자동 모드에서는 과거 수동/샘플 썸네일을 무시합니다. maxres → sd → hq → mq 순서로 최대 4개만 시도하고 HTTP 200인 120px 대체 이미지도 건너뜁니다. 같은 영상의 확인된 해상도를 재사용하며 URL 변경은 별도 이미지 인스턴스로 처리합니다. 실패하면 단색/재생 아이콘/안내를 표시합니다. iframe이나 API 키는 필요 없습니다.
- 직접 재생 영상은 수동 썸네일 업로드/URL을 사용합니다. 비어 있으면 임의의 샘플을 넣지 않습니다. 과거 이미지 자산은 원본 HTML·보관본 및 기존 수동 설정에서 사용 가능하므로 삭제하지 않았습니다.

### JSON 호환

`config-schema.ts`의 순수 `migrateConfig` 함수가 v1/v2/v3 JSON을 메모리에서 v4로 읽습니다. 조회·마이그레이션은 DB에 쓰지 않습니다. REEL 메뉴 제거, v1/v2 영상 제목 크기 정리, v1~v3 문서 제목 변경 외에는 기존 문구·영상·순서·미사용 영상·빈 문자열·null·false를 보존합니다. 새 필드가 없을 때만 보완하고, 잘못된 명시 값은 오류로 안내합니다. 다음 정상 관리자 저장 시 최신 DB를 바탕으로 한 v4 config가 기존 revision 조건과 함께 저장됩니다.

```text
typography.defaultFont
typography.styles["site.brand" | "navigation.<id>.label" |
  "pages.<page>.<field>" | "sections.<id>.title" |
  "videos.<id>.<field>" | "pages.about.images.<id>.caption"]
  = { font?, desktop?, mobile? }
logo = { url, alt, visible, desktopHeight, mobileHeight }
pages.about.images = [{ id, url, alt, caption }, ...]  // 배열 순서가 표시 순서
pages.contact.links[].id  // 기존 링크에는 결정적 ID 부여
videos.<id>.thumbnailMode = "auto" | "manual"
```

v1 `pages.about.image/imageAlt`는 `legacy-about-image` 항목으로 이전합니다. 원래 필드도 JSON에 보존하고, 이후 화면 편집은 `images`를 사용합니다. 기존 YouTube는 auto, 직접 영상은 manual로 읽습니다. 새 설정은 JSON 가져오기/내보내기에 모두 포함됩니다. 저장은 여전히 `config` 컬럼만 UPDATE하며 DB revision 필터와 저장 응답 검증을 유지합니다.

### Supabase Storage 준비와 업로드

**Storage SQL은 제공했지만 원격 적용하지 않았습니다.** 현재 환경에는 Supabase 관리 연결·DB 관리자 권한·실제 관리자 로그인 세션이 없습니다. 공개 클라이언트의 버킷 조회는 `Bucket not found`를 반환했으며, 공개 키로는 버킷 존재/정책 구성을 확정할 수 없습니다.

1. 현재 설정 테이블이 있는 **같은 Supabase 프로젝트**의 SQL Editor에서 [supabase/storage.sql](supabase/storage.sql)을 실행합니다.
2. 먼저 [Storage 설정 절차](supabase/README.md)와 [읽기 전용 점검 SQL](supabase/storage-check.sql)로 기존 구성을 확인합니다. `jdfilm-assets`가 Public, 5MB, PNG/JPEG/WebP이며 관리자 정책이 이미 맞으면 재설정하지 않습니다. 준비 SQL은 버킷을 재사용하고 다른 설정값만 보완하며, 동일 이름 정책은 보존합니다.
3. SQL은 이 버킷에만 방문자 읽기와 `main.admin_user_id = auth.uid()` 관리자 쓰기 정책을 만듭니다. 다른 버킷·기존 설정 테이블·관리자 ID·RLS·트리거는 바꾸지 않습니다. 기존 Storage 정책 중 이 버킷에 광범위한 쓰기를 허용하는 정책이 있다면 별도 점검하세요.
4. 사이트의 기존 관리자 계정으로 로그인해 이미지 편집에서 파일을 선택합니다. PNG/JPEG/WebP 실제 시그니처·MIME·5MB·디코딩·4천만 화소 한도를 확인한 후 `<UID>/<UUID>.<확장자>`로 업로드합니다. 업로드 중에는 편집창이 잠기고 실패하면 기존 URL과 공개 설정을 유지합니다.
5. 업로드 후 인증 없는 공개 GET으로 이미지 응답을 확인해야 새 URL을 편집창에 반영합니다. `getPublicUrl`은 URL 생성만 하고 버킷 공개 여부는 검증하지 않기 때문입니다. 공개 조회 실패 시 새 파일 정리를 시도하고 기존 URL과 설정을 유지합니다. 이후 **저장**(영상 목록은 **목록 저장**)을 눌러야 Storage 공개 URL이 config에 적용됩니다. DB 응답의 revision 증가까지 확인해야 저장 완료로 표시합니다. URL 등록도 최종 저장은 동일합니다. blob·파일 경로·base64는 영구 JSON에서 거절합니다. 네이티브 `<img>`를 사용하므로 Next.js 이미지 도메인 추가는 필요 없습니다.

취소된 편집의 **이번에 새로 업로드한 파일만** 최신 DB JSON에서 미사용인지 확인 후 정리합니다. 저장 성공 뒤 사용하지 않은 이번 업로드도 같은 방식으로 정리합니다. 저장 실패/결과 불확실, 세션 상실, 정리 조회 실패 시에는 안전하게 파일을 남깁니다. 기존 이미지나 다른 곳의 파일은 자동 삭제하지 않습니다. 나중에 미사용 파일을 정리하려면 최신 DB 및 보관 초안의 참조를 대조한 후 Storage에서 삭제하세요. 새 파일 교체 방식으로 캐시 충돌을 피하며 Secret/service_role 키나 별도 메타데이터 테이블은 사용하지 않습니다. [Supabase Storage 접근 제어](https://supabase.com/docs/guides/storage/security/access-control).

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
| `src/components/config-boot-screen.tsx` | 실제 포트폴리오와 분리된 최초 로딩·오류·초기 등록 화면 |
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
npm.cmd run test:loading
npm.cmd run test:extensions
npm.cmd run test:cards
npm.cmd run test:about
npm.cmd run test:metadata
```

브라우저 테스트는 설치된 Microsoft Edge를 기본으로 사용합니다. Chrome이면 `$env:BROWSER_CHANNEL='chrome'`을 설정하세요. 빌드 후 테스트가 임시 프로덕션 서버를 띄우고 종료합니다. 기존 서버는 `TEST_BASE_URL`로 지정할 수 있습니다.

- 단위 테스트는 실제 Supabase SDK와 **모의 HTTP 응답**을 사용합니다.
- 브라우저 테스트의 로그인·저장·RLS 거절·트리거 버전 증가는 **모의 Auth/Data API**로 검증합니다. 실제 계정을 생성하거나 실제 DB에 쓰지 않습니다.
- `test:live`는 실제 Supabase와 서로 다른 브라우저 컨텍스트 2개에서 **공개 GET만** 수행합니다. 실제 관리자 로그인을 시험하지 않습니다.
- 실제 관리자 로그인, 실제 UPDATE, 실제 RLS 차단·트리거 갱신은 운영 계정으로 추가 확인해야 합니다. 이를 완료했다고 보고하지 않습니다.

ABOUT/CONTACT 검사는 1440·1920·390·320px에서 0·1·2·3·4·5·6·7·40장, 80% 중앙 뷰포트·2행·같은 정사각형·12% 다음 열 노출·6px 간격·가로 넘침 없음, 버튼·키보드·가로 휠·드래그·모바일 스와이프와 세로 스크롤, 마지막 사진 접근을 확인합니다. 개별 교체·원본 보존·재크롭·EXIF·해상도·실패 복구·정렬·새로고침·로그아웃·독립 브라우저·샘플 삭제 후 비복원, CONTACT 공통 시작선·긴 이메일/URL 줄바꿈·연락 링크도 포함합니다. 기존 Auth/영상/로고/최초 로딩/메타데이터 회귀 검사를 유지합니다. 쓰기 검증은 모의 Auth/Data API/Storage이며 운영 관리자 쓰기와는 다릅니다. 실제 공개 GET은 별도 확인하며 결과와 증거는 `VERIFICATION.md`, Git 제외 `test-results/`에 있습니다.

자세한 결과는 `VERIFICATION.md`를 확인하세요. 새 YouTube는 자동 썸네일, 직접 영상은 수동 업로드/URL을 사용합니다. 운영 DB에 자동 초기화·마이그레이션 쓰기를 하지 않습니다.
