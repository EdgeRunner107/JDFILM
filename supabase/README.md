# 이미지 게시 설정

현재 ABOUT v4 작업은 기존 `jdfilm-assets`와 정책을 재사용합니다. 운영 ABOUT에 저장된 이미지의 인증 없는 공개 PNG 응답(200)을 확인했습니다. **추가 Supabase 설정 없음.** 아래 초기 설정 안내/SQL은 새 설치나 실제로 구성이 빠진 경우에만 사용하며, 이미 동작하는 버킷·정책을 다시 만들지 마세요.

코드는 브라우저 Supabase SDK와 기존 Auth 세션을 사용합니다. 버킷은 `jdfilm-assets` 하나입니다. 업로드 경로는 `<현재 관리자 UID>/<UUID>.png|jpg|webp`, config에는 `/storage/v1/object/public/jdfilm-assets/<경로>`의 영구 HTTP(S) URL이 들어갑니다. blob·로컬 경로·base64는 스키마가 거절합니다.

이번 확인에서는 실제 DB revision 77/schemaVersion 2/영상 49개를 조회했습니다. 공개 SDK의 getBucket은 `Bucket not found`를 반환했고, config에 Storage URL로 게시된 이미지가 없었습니다. 버킷 메타데이터 조회에도 권한이 필요하므로 이 응답만으로 실제 버킷 부재를 단정하지 않습니다. 관리 권한과 실제 관리자 세션이 없어 원격 버킷·정책을 수정하거나 실제 업로드/삭제/UPDATE를 하지 않았습니다.

1. Supabase Dashboard에서 현재 설정 DB가 있는 프로젝트를 엽니다. **Storage → Buckets**에서 `jdfilm-assets`가 이미 있는지 확인합니다. 있다면 그대로 사용합니다.
2. **SQL Editor → New query**에서 [storage-check.sql](storage-check.sql)을 실행합니다. 버킷 설정, 기존 Storage 정책, main 행의 `admin_user_id`를 확인합니다. 이미 올바른 구성이라면 재설정하지 마세요.
3. 이미지 공개 URL로 방문자가 읽어야 하므로 버킷은 **Public**, 허용 MIME은 `image/png`, `image/jpeg`, `image/webp`, 용량은 **5MB(5,242,880 bytes)**를 권장합니다. 코드도 이 한도와 이미지 실제 형식·디코딩·4천만 화소를 검증합니다.
4. 구성이 없거나 이 버킷 설정 보완이 필요하면 같은 SQL Editor에서 [storage.sql](storage.sql)의 전체 SQL을 실행합니다. 기존 버킷을 중복 생성하지 않고, 값이 다른 버킷 옵션만 보완합니다. 기존 동일 이름 정책은 보존하고 없는 정책만 추가합니다. 이미 같은 기능의 정책이 다른 이름으로 있다면 새 정책을 추가하기 전에 기존 정책이 아래 조건을 만족하는지 먼저 확인하고, 충족하면 기존 정책을 사용하세요.
5. `storage.objects` 정책은 이 버킷만 대상으로 합니다. SELECT는 anon/authenticated, INSERT는 main의 관리자 UID와 현재 Auth UID 일치 및 UID 폴더 사용, UPDATE/DELETE는 지정 관리자만 허용합니다. 기존 일반 쓰기 정책이 이 버킷에도 적용되면 제한 정책과 OR로 결합되므로 별도 점검이 필요합니다. 다른 버킷·정책을 임의로 삭제하지 마세요. 기존 동일 이름 정책 내용이 다르면 해당 버킷 전용 정책만 검토 후 수정하세요.
6. SQL에 직접 치환할 UID는 **없습니다**. 기존 `public.jdfilm_site_settings`의 `id='main'` 행 `admin_user_id`를 사용합니다. **Authentication → Users**에서 로그인 계정 UID가 이 값과 같은지만 확인하세요. 이 작업의 SQL은 관리자 ID와 설정 테이블을 수정하지 않습니다.
7. Vercel 환경변수는 기존 `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` 두 개 그대로 사용하며 추가 변수는 필요 없습니다. 값이 이미 같은 프로젝트이면 바꾸지 마세요. 이번 코드로 재배포만 확인합니다. 값을 변경했다면 새 빌드가 필요합니다. service_role/Secret key는 추가하지 않습니다.
8. 현재 이미지 표시에는 네이티브 `<img>`를 쓰므로 Next.js `images.remotePatterns`나 도메인 추가가 필요 없습니다. YouTube 자동 썸네일도 유지합니다.
9. 사이트에서 관리자 로그인 → 로고/ABOUT/직접 영상 썸네일 편집 → 업로드합니다. 업로드 후 인증 없이 공개 URL을 GET해 이미지 응답을 확인한 뒤 편집창 URL에 반영합니다. 공개 조회 실패 시 새 파일 정리를 시도하고 기존 이미지와 config를 유지합니다. 업로드 완료만으로 DB 저장 성공이라고 표시하지 않습니다.
10. **저장**(목록은 **목록 저장**)을 눌러 DB revision 증가와 저장 완료를 확인합니다. 새로고침 → 로그아웃 → 시크릿/다른 브라우저에서 접속해 이미지를 확인합니다. 이미지 URL 자체를 새 시크릿 탭에서 열어도 표시되어야 합니다. 교체 후 다른 위치의 기존 파일은 유지되고 취소한 이번 업로드만 미사용 확인 후 정리됩니다.

공식 문서: [Storage 접근 제어](https://supabase.com/docs/guides/storage/security/access-control), [버킷 생성](https://supabase.com/docs/guides/storage/buckets/creating-buckets), [getPublicUrl은 공개 여부를 검증하지 않음](https://supabase.com/docs/reference/javascript/storage-from-getpublicurl).
