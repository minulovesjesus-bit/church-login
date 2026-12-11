# 학생 계정 영구 삭제

관리자 로그인 → 학생 관리 → 학생의 수정 → 학생 삭제 → 영구 삭제.

- 관리자만 삭제 버튼을 사용할 수 있으며 서버와 DB에서도 관리자 권한을 재검증한다.
- 확인 창에는 실제 저장된 학생 이름과 이메일, 계정·학생 정보·모든 출결 기록의 영구 삭제 범위를 표시한다.
- 교사/관리자 권한이 있는 계정 및 자신의 계정은 삭제할 수 없다. 예전 관리 업무의 연결 기록이 남은 계정도 보호한다.
- 삭제 중에는 수정, 중복 삭제, 창 닫기를 막는다. 실패 시 확인 창과 오류 안내를 유지하고 성공 시 목록을 새로 조회한다.
- 회원 계정 삭제에 따라 Supabase의 로그인 세션과 인증 연결도 FK cascade로 삭제된다. 이미 발급된 JWT 자체를 회수할 수는 없으며, 서버의 기존 Auth 사용자 조회 캐시는 최대 30초 유지될 수 있다. 학생 데이터는 트랜잭션 완료 즉시 사라진다.
- 관리자 감사 이력은 보존한다. 삭제 이력에는 대상 UUID와 삭제된 출결 수만 남기고 이메일·연락처는 기록하지 않는다.

## 데이터 처리

`DELETE /api/admin/students/{student_id}`는 검증된 호출자 ID를 트랜잭션의 `request.jwt.claim.sub`에 설정하고 `app.delete_student_account(uuid)`를 실행한다. 함수는 비공개 app 스키마에 두며 PUBLIC/anon/authenticated 실행 권한을 회수하고 app_backend에만 허용했다. auth 스키마에 대한 광범위한 삭제 권한 대신 이 제한된 SECURITY DEFINER 함수를 사용한다. 함수의 search_path는 비어 있으며 객체는 스키마를 명시한다.

기존 교사 권한 변경과 같은 advisory transaction lock을 사용한다. 계정과 학생 행을 잠근 뒤 출결, 교사 신청, 학생 프로필, Auth 계정을 한 트랜잭션에서 삭제한다. 다른 레코드의 외래키 때문에 실패하면 출결 삭제를 포함한 전체 작업을 되돌린다.

마이그레이션: `20261117023520_delete_student_account.sql` (2026-11-17 운영 적용). 함수 생성은 기존 학생을 삭제하지 않는다.

운영 배포: `dpl_EccAFwsXB4MABU9mb5TMpejM3cBS` (`church-login-6h1y6p2y9-es-58cf.vercel.app`). 기존 운영 소스를 기준으로 학생 삭제 관련 파일만 반영하고 `https://church-login.vercel.app`에 승격했다. 운영 HTTP 확인: health 200, 비로그인 삭제 요청 401.

## 검증

- 프론트엔드 26개 테스트: 관리자 확인/취소, 중복 제출 방지, 실패 시 재시도, 권한별 버튼 표시, 기존 수정·승격 동작.
- 백엔드 63개 테스트: 관리자 전용 API, 서버 권한 및 삭제 결과 처리, 기존 학생 관리.
- `node tests/database/student-deletion.mjs`: PGlite PostgreSQL 엔진과 실제 app 마이그레이션, 최소 Auth 외래키 모델을 사용해 전체 삭제, 다른 학생 보존, 실패 롤백, 실행 권한, 로그인 세션 연쇄 삭제, 감사 이력을 검증한다. 외부 DB에는 연결하지 않는다. 준비 명령은 해당 파일 상단에 있다.
- 운영 DB에서 함수 권한과 미인증 호출 거부를 확인했다. 운영 가입자를 테스트로 삭제하지 않았다.
- Supabase 보안 검사에서 새 함수 관련 경고는 없었다. 별개 기존 설정으로 [유출 비밀번호 차단](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection)이 꺼져 있다는 경고가 있었으며 이번 작업에서는 변경하지 않았다.
