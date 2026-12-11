# 교회 출결 시스템 Vercel 배포 작업 계획

> **에이전트 작업 지침:** 이 문서를 실행할 때는 `superpowers:executing-plans`를 사용해 체크박스를 순서대로 처리한다. 실제 운영 데이터베이스에는 E2E fixture나 `supabase db reset`을 실행하지 않는다.

**목표:** 현재 검증된 Next.js + FastAPI + Supabase 교회 출결 시스템을 Vercel Preview에서 검증한 뒤 Production으로 안전하게 배포한다.

**구성:** Next.js와 `api/index.py`의 FastAPI ASGI 앱은 하나의 Vercel 프로젝트에 배포한다. 인증과 PostgreSQL은 기존 Supabase 프로젝트 `nlqcxzwfmdgctidvoyvv`를 사용하고, FastAPI는 Supabase Transaction Pooler로 연결한다.

**기술 스택:** Next.js 16, React 19, Node.js 24, FastAPI, Python 3.12, Supabase Auth/PostgreSQL, Vercel Python Runtime, Fluid Compute

**기준 문서:** `README.md`, `docs/local-development.md`, `.env.example`, `vercel.json`

## 2026-10-12 배포 검증 재개

- 사용자가 최신 Preview의 교사 화면 및 관리자 메뉴가 모두 정상이라고 확인했다. 이후 운영 후보 `dpl_8k1GT4BCnaYpJ9W9TqXLcgJWTLVm`을 promote하여 `https://church-login.vercel.app`에 적용했다. 운영 도메인 직접 요청으로 `/`, `/login`, `/qr`, `/api/health` 200 및 health `{"status":"ok"}`, 인증 없는 `/api/me` 401 확인. 운영 Google 로그인/이메일 인증/실제 카메라 출결은 아직 사용자 실기기 검증이 필요하다. Staging 로그인 기록은 운영 DB로 복사하지 않는다.
- 운영 관리자 대상은 `codeyoma@gmail.com,minulovesjesus@gmail.com,eskim.bundang@gmail.com`이며 새 계정은 운영 도메인에서 Google 로그인 시 개별 bootstrap된다. 배포는 완료됐지만 문서 하단의 모든 인수 검증이 완료된 것은 아니다. 소스는 기존 HEAD에 미커밋 변경이 포함된 상태이며 최종 배포 commit 기록은 남아 있다.
- 최신 Preview: `https://church-login-lqo2ps3z3-es-58cf.vercel.app` (feature branch 별칭 연결 완료). 최신 운영 배포 후보: `https://church-login-bwcwk4tk5-es-58cf.vercel.app` (`dpl_8k1GT4BCnaYpJ9W9TqXLcgJWTLVm`, `--skip-domain`). 로그인 쿠키 수정과 역할별 안내 문구가 모두 포함된다. 양쪽 health 정상, 운영 후보 점검 시 최근 20분 error 로그 0건. 이전 Preview/운영 후보는 이 배포로 대체된다. 사용자에게 교사 화면 및 관리자 메뉴 실제 접근 결과를 요청했다.
- Staging `eskim.bundang@gmail.com`의 실제 `staff_memberships.role=admin` 및 bootstrap 감사 기록을 확인했다. Google 로그인 왕복과 관리자 자동 부여가 완료됐다. 사용자가 본 학생 홈의 권한 요청 안내는 모든 역할에 무조건 표시되던 문구였다. API의 capabilities를 계정 카드에 전달해 admin/teacher에는 각 역할에 맞는 안내를 표시하도록 수정했다. 학생 홈/계정 카드 기존 테스트 23개와 TypeScript 통과.
- `eskim.bundang@gmail.com` Google 로그인 후 `/auth/continue`에서 실패하는 문제를 조사했다. Staging Auth에는 인증된 사용자가 생성됐지만 관리자 bootstrap 요청은 도달하지 않았다. API 클라이언트의 `credentials: "omit"`가 Vercel Preview 접근 쿠키까지 제거했고, 보호된 `/api/me`가 302로 Vercel 인증 화면에 이동하는 것을 확인했다. 동일 출처 쿠키를 포함하는 `same-origin`으로 변경하되 Supabase Bearer 검증 및 수동 Cookie 헤더 제거는 유지한다. 실제 사용자 재접속 검증은 수정 배포 후 진행한다.
- 위 쿠키 수정의 API client/kiosk client/auth continue 테스트 15개, TypeScript, 변경 파일 ESLint 통과. 수정 Preview `https://church-login-ozgkst1if-es-58cf.vercel.app` (`dpl_2q7hGstpPD4FftTCFi7P32cB1u6F`) 배포 완료 및 feature branch 별칭 연결. 최신 Preview는 이 배포다. 운영 후보는 아직 이전 코드이므로 로그인 재검증 후 수정본으로 다시 생성해야 한다.
- 추가 요청으로 `eskim.bundang@gmail.com`도 관리자 대상에 등록했다. 현재 Preview/Production `INITIAL_ADMIN_EMAILS`는 `codeyoma@gmail.com,minulovesjesus@gmail.com,eskim.bundang@gmail.com`이다. 기존 운영 codeyoma의 admin 권한 유지 확인. 새 두 계정은 아직 Auth에 없으므로 Google 로그인 후 bootstrap 및 실제 역할 확인이 필요하다.
- 세 관리자 설정을 적용한 최신 배포: Preview `https://church-login-7hbvuep9a-es-58cf.vercel.app`, 운영 후보 `https://church-login-aw6jkzzw1-es-58cf.vercel.app` (`--skip-domain`). 두 배포가 완료되었고 health 응답 정상. Preview branch 별칭을 최신 Preview로 연결했다. 아래 두 관리자 배포를 대체하며 주 운영 도메인 승격은 아직 하지 않았다. 로그: `.vercel/three-admin-preview.log`, `.vercel/three-admin-production.log`.
- 사용자 요청으로 기존 `codeyoma@gmail.com`을 유지하며 `minulovesjesus@gmail.com`을 초기 관리자 대상에 추가했다. Preview/Production의 `INITIAL_ADMIN_EMAILS`를 두 이메일의 쉼표 구분 목록으로 갱신했다. 운영 DB에서 기존 codeyoma의 admin 권한을 확인했으며 새 계정은 아직 Auth에 없으므로 Google 로그인 후 최초 `/api/me` 호출에서 관리자 bootstrap이 실행되어야 한다. 기존 계정의 권한은 수정하지 않았다.
- 두 관리자 설정 적용 후 재배포 완료: Preview `https://church-login-i5gl0uou7-es-58cf.vercel.app` (`dpl_537N9BnPUcoDgFVrTrBjdbUS9FX2`), 운영 후보 `https://church-login-ox5bqy28j-es-58cf.vercel.app` (`dpl_CrjCPyRZv2ihG4xrqUmH4h9rhnBm`, `--skip-domain`). Preview branch 별칭도 새 Preview로 연결했고 양쪽 health 응답 정상. 새 관리자 계정의 Google 로그인 및 역할 확인은 미완료다. 이 배포들이 아래 이전 후보를 대체한다.
- 사용자가 별도 Staging Google OAuth 클라이언트 설정을 완료했다. Auth settings API에서 Google/Email 모두 enabled를 확인했고, `/auth/v1/authorize`가 Google accounts로 302 이동하며 `https://pcmgbxcaxtchshrahtaz.supabase.co/auth/v1/callback`을 사용하는 것을 확인했다. Client Secret 및 전체 OAuth 왕복은 아직 검증되지 않아 사용자가 Preview에서 실제 Google 로그인을 진행하도록 요청했다. 결과: `.vercel/staging-oauth-check.json`.
- 두 Supabase 프로젝트 모두 준비된 비밀번호로 Transaction pooler 연결에 성공했다. 각각 migration 9개와 app_backend 테이블 9개 조회를 확인했다. 이전 Staging 비밀번호 오류는 해결되었다.
- 10월 9일 Preview 실서비스 API 검증: 키오스크 세션 생성 201, QR 발급 200, 세션 갱신 200, 현재 세션 해제 204. 쿠키 2개 모두 Secure/HttpOnly/SameSite=Strict이며 QR 유효기간은 20초였다. 10월 12일 저장된 이전 쿠키로 QR 요청 시 401/KIOSK_SESSION_REVOKED를 확인했다(이 시점에는 토큰 유효기간도 지났으므로 해제 직후 검증과 구분한다).
- Staging Google provider 활성화는 완료됐다(상단 최신 기록 참고). 실제 이메일, Google OAuth 왕복, 카메라 출결 검증은 미완료다.
- Preview에서 새 세션으로 추가 검증 완료: 생성 201, QR 발급 200, 비허용 Origin의 갱신 요청 403, 세션 해제 204, 해제 직후 동일 쿠키의 QR 요청 401. 결과는 `.vercel/preview-session-report.json`에 기록했다.
- 운영 환경변수로 `--prod --skip-domain` 배포 후보를 생성했다: https://church-login-pywhzs3fb-es-58cf.vercel.app (`dpl_6PDFcP9Lh5K1cJkfSXyfxQS4Mwdx`, 2026-10-12 15:00 KST, Ready). Next.js/FastAPI 두 서비스 빌드 완료. 운영 도메인으로 promote 명령은 실행하지 않았다.
- 배포 후보의 `/`, `/login`, `/qr`, `/api/health` 모두 200. 운영 DB 연결을 거치는 `/api/kiosk/qr`는 쿠키 없는 요청에 401을 반환했다. 운영 데이터 생성·수정 테스트는 하지 않았다. 점검 직후 최근 15분 error 로그 조회 결과는 0건(실제 장기 운영 검증과 구분).
- 운영 Supabase의 Google/Email provider는 모두 활성화되어 있다. Staging Google OAuth 및 실제 로그인/카메라 검증은 여전히 미완료이므로 최종 완료 처리하지 않는다. 배포 로그는 `.vercel/production-candidate-deploy.log`에 보관했다.
- 별칭 조회 결과 `church-login.vercel.app`은 기존 deployment를 유지하고, `church-login-es-58cf.vercel.app` 팀 별칭은 새 운영 배포 후보를 가리킨다. feature branch 별칭은 검증한 Staging Preview를 가리킨다.
- 사용자가 Google Cloud 프로젝트 `church-login-506111`을 제공했다. Codex 브라우저에서 프로젝트를 열자 Google 로그인 화면으로 이동하여, 사용자 로그인 후 OAuth 클라이언트 설정을 이어가도록 요청했다.

## 2026-10-09 Preview 배포 진행 상황 (이전 기록)

- `minulovesjesus-bit's Org`에 Seoul 리전의 `church-login-staging` (`pcmgbxcaxtchshrahtaz`)을 생성했다. 아래 10월 8일의 대기 상태는 이 기록으로 대체한다.
- Staging migration 9개의 SQL이 저장소와 일치함을 확인하고 원본 migration version으로 기록을 정렬했다. 테이블 9개에 RLS가 활성화되어 있으며 security advisor 경고는 없다. Performance advisor에는 미사용 인덱스 및 FK 인덱스 관련 INFO 항목만 있다.
- Vercel Preview 환경변수 16개 등록 완료. Production 환경변수는 아직 수정하지 않았다.
- Preview 배포: https://church-login-lw3rxdyum-es-58cf.vercel.app (`dpl_5rysAxCf6kassaHb7zfYGLqGr7K7`). Next.js 16.3.8 및 FastAPI 서비스 빌드 완료. CLI의 인증된 protection bypass를 사용한 `/`, `/login`, `/qr`, `/api/health` 요청이 모두 200이며 health 응답은 `{"status":"ok"}`이다. 이 health endpoint는 DB 연결을 검증하지 않는다.
- 배포 소스는 기존 HEAD `7f585fec3087853a912e190373b10eb8043eefe3`에 미커밋 작업을 포함한다. 아직 확정 배포 commit은 없다.
- Staging Auth Site URL과 callback은 feature branch Preview 주소로 설정되어 있다. Google provider는 비활성 상태로 OAuth 설정과 기능 검증이 남아 있다.
- 사용자가 두 DB의 비밀번호 변경을 완료했다고 알린 뒤 확인한 결과, 운영 DB는 새 비밀번호로 Transaction pooler 접속 성공 및 migration 9개/app_backend 테이블 9개 조회를 확인했다. Vercel Production `DATABASE_URL`을 갱신했다. 기존 deployment에는 자동 적용되지 않으며 새 Production 배포가 필요하다.
- Staging은 준비한 동일 비밀번호로 `password authentication failed`가 반복되어 사용자가 재설정 성공 메시지까지 확인하도록 요청했다. Preview 키오스크 세션 생성 요청은 현재 500이며 DB 연결 해결 후 재검증해야 한다. 비밀번호를 문서나 채팅에 기록하지 않는다.
- Production 배포, 실제 이메일/OAuth 및 카메라 QR 출결 검증은 아직 완료하지 않았다.

## 2026-10-08 배포 준비 점검 (이전 기록)

- 실제 배포는 아직 진행하지 않았다. 사용자가 별도 Supabase Staging 프로젝트 정보를 다시 제공하기로 하여 해당 프로젝트의 URL/접속 설정을 기다리는 중이다.
- `nlqcxzwfmdgctidvoyvv`는 운영 프로젝트이므로 Preview에 복사하지 않았다.
- Vercel CLI 인증 및 `es-58cf/church-login` 연결 확인. Production 환경변수는 등록되어 있으나 Preview에는 Supabase, DB, 키오스크/QR 설정이 누락되어 있다.
- Supabase 플러그인 연결 후 운영 프로젝트의 migration 9개가 저장소와 일치함을 재확인했다. CLI 자체는 원격 인증과 프로젝트 연결이 없는 상태다.
- 기존 Production: `https://church-login-onubsbdv4-es-58cf.vercel.app` (`dpl_2PfUgeQ5c52aa23Y1rqai6nEMLm4`). 운영 도메인 `https://church-login.vercel.app`의 `/`, `/login`, `/qr`는 200, `/api/health`는 **404**. 따라서 이 deployment를 정상 롤백 대상으로 간주하지 않는다.
- 작업 시작 HEAD: `7f585fec3087853a912e190373b10eb8043eefe3`. 기존 미커밋 변경에 `frontend/` 분리와 Vercel Services 구성이 포함되어 있다. 배포할 소스는 이 HEAD와 다르므로 실제 배포 시 최종 소스/commit을 별도로 기록해야 한다.
- 현재 `vercel.json`은 `frontend/`의 Next.js 서비스와 루트의 `api.index:app` FastAPI 서비스를 함께 빌드하고 `/api/(.*)`를 backend로 보낸다. 아래 기존 단일 Python Function 설명보다 실제 설정을 우선한다.
- `.vercelignore`를 추가해 로컬 Supabase 임시 설정, `.env` 파일, 테스트 fixture 및 캐시가 업로드되지 않도록 했다. CLI dry run에서 민감 파일 제외 및 Services 감지를 확인했다.
- Next.js를 `16.3.6` → `16.3.8`, 루트 sharp를 `0.35.5`로 패치했다. frontend의 sharp도 `0.35.5`이다. 양쪽 `npm audit --omit=dev`는 취약점 0건이다.
- 프론트엔드 테스트 **353개 통과**, 백엔드 테스트 **471개 통과**. TypeScript, ESLint, Ruff, Python builder smoke 및 로컬 Supabase lint/advisors 통과.
- 패치 후 Next.js production build 통과. 전체 npm audit의 critical은 0건이며 개발 도구에 low 1, moderate 7, high 29건이 남아 있다. 운영 의존성 검사와 구분한다.
- Playwright 최초 전체 실행은 18개 통과/5개 실패였다. 이 중 전체 QR 여정의 10초 cooldown 검사 위치를 첫 스캔 직후로 옮기고 원래 요청 ID 재전송으로 화면을 복원하도록 수정한 뒤, `npm run test:e2e -- tests/e2e/full-system.spec.ts` 재실행에서 통과했다. 합계 19개 시나리오 통과 근거가 있으며 전체 23개 일괄 통과는 아니다.
- 남은 4개 실패는 Windows용 screenshot baseline 부재다. macOS 기준을 덮어쓰거나 자동 생성 이미지를 승인하지 않았다. 생성된 26개 이미지는 Git에서 제외되는 `.vercel/unreviewed-windows-snapshots/`로 옮겼다. 승인된 Windows 기준 또는 기존 macOS 환경에서 화면 비교 검증이 필요하다.
- Playwright의 frontend 서버 실행은 `--env-file-if-exists`가 Next.js 자식 프로세스의 `NODE_OPTIONS`로 전달되어 실패하지 않도록 Next.js CLI 직접 실행으로 수정했다. 테스트 환경은 기존 로컬 Supabase 검증을 거친 환경변수만 사용한다.
- 로그: `.vercel/frontend-tests.log`, `.vercel/e2e-tests.log`, `.vercel/full-system-retest.log`. 새 Preview/Production URL, 운영 OAuth/실제 카메라 점검 결과는 아직 없다.
- Windows에서 기본 pytest 실행은 Psycopg의 ProactorEventLoop 비호환으로 실패한다. 이번 검증은 로컬 DB를 명시한 뒤 아래 SelectorEventLoopPolicy 명령으로 통과했다. 운영 애플리케이션은 수정하지 않았다.

```powershell
$env:APP_ENV = 'test'
$env:SUPABASE_URL = 'http://127.0.0.1:54321'
$env:NEXT_PUBLIC_SUPABASE_URL = $env:SUPABASE_URL
$env:TEST_DATABASE_URL = 'postgresql://postgres:postgres@127.0.0.1:54322/postgres'
$env:DATABASE_URL = $env:TEST_DATABASE_URL
uv run python -c 'import asyncio, pytest; asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy()); raise SystemExit(pytest.main(["tests/backend", "-q", "--tb=short"]))'
```

배포 시 참고: [Vercel Services](https://vercel.com/docs/services), [Production 승격](https://vercel.com/docs/deployments/promoting-a-deployment). Staging과 Production 환경변수가 다르면 Preview 승격 시 Production 설정으로 재빌드해야 한다. Preview artifact에 들어간 Staging 공개 URL을 그대로 운영에 사용하면 안 된다.

## 현재 상태

- [x] 기능 기준 커밋: `c24123e feat: complete unified attendance and kiosk flows`
- [x] 프론트엔드 단위 테스트: 353개 통과 (2026-10-08)
- [x] 백엔드 테스트: 471개 통과 (2026-10-08, Windows SelectorEventLoopPolicy 사용)
- [ ] Playwright E2E 전체 통과: Windows 화면 비교 기준 4개 시나리오 미검증. 2026-10-08 상세 결과는 상단 점검 기록 참고.
- [x] TypeScript, ESLint, Ruff, Next.js production build 통과
- [x] 로컬 Supabase lint 및 advisor 이상 없음
- [x] 로컬과 원격 Supabase migration 9개 일치
- [x] 현재 셸의 Node.js를 `v23.11.0`에서 `v24.x`로 전환
- [x] 현재 `uv 0.9.17`을 `0.9.25` 이상으로 업그레이드
- [x] Vercel 프로젝트 생성 또는 연결
- [ ] Vercel Preview/Production 환경변수 등록
- [ ] Supabase Auth 운영 URL 등록
- [x] Preview 로그인·관리자 화면 검증 후 Production 배포 (운영 실기기 인수 검증은 별도 미완료)

## 1. 로컬 배포 도구 준비

- [x] Node.js 버전을 확인하고 반드시 24.x 셸에서 진행한다.

```bash
node --version
```

기대 결과: `v24.x.x`

- [x] `uv`를 업그레이드하고 버전을 확인한다.

```bash
uv self update
uv --version
```

기대 결과: `uv 0.9.25` 이상

- [x] 고정된 의존성을 깨끗하게 설치한다.

```bash
npm_config_engine_strict=true npm ci
uv sync
```

## 2. 배포 전 전체 검증

- [x] 로컬 Supabase와 Docker가 실행 중인지 확인한다.

```bash
npx supabase status
```

- [ ] 아래 검증 명령을 모두 통과시킨다.

```bash
local_db_url=$(npx supabase status -o env | sed -n 's/^DB_URL="\(.*\)"$/\1/p')
local_api_url=$(npx supabase status -o env | sed -n 's/^API_URL="\(.*\)"$/\1/p')
case "$local_db_url" in
  postgresql://postgres:postgres@127.0.0.1:*) ;;
  *) echo "로컬 테스트 DB가 아니므로 중단합니다." >&2; exit 1 ;;
esac
case "$local_api_url" in
  http://127.0.0.1:*) ;;
  *) echo "로컬 Supabase API가 아니므로 중단합니다." >&2; exit 1 ;;
esac

git diff --check
npm test
APP_ENV=test \
SUPABASE_URL="$local_api_url" \
NEXT_PUBLIC_SUPABASE_URL="$local_api_url" \
TEST_DATABASE_URL="$local_db_url" \
DATABASE_URL="$local_db_url" \
uv run pytest tests/backend -q
uv run ruff check backend api tests/backend
npm run typecheck
npm run lint
npm run build
APP_ENV=test npx playwright test
npm run verify:vercel-python
npx supabase db lint --local --schema app --level warning --fail-on warning
npx supabase db advisors --local --type all --level warn --fail-on warn
npm audit --omit=dev
npm audit --audit-level=critical
```

- [x] `npm run verify:vercel-python` 결과에서 FastAPI 출력, Python handler, `api/index.py`, `backend/main.py` 번들 포함을 확인한다.
- [x] 실제 운영 Supabase URL이나 `DATABASE_URL`을 E2E 테스트에 전달하지 않았는지 다시 확인한다.

## 3. Supabase 운영 상태 확인

- [ ] 원격 migration 상태를 확인한다.

```bash
npx supabase migration list --linked
```

현재는 아래 9개가 로컬/원격 모두 일치한다.

```text
20260821042256
20260821090703
20260821092122
20260821102113
20260821150727
20260821171326
20260821193853
20260822143631
20260824152000
```

- [ ] 새 migration이 생긴 경우에만 내용을 검토한 뒤 `npx supabase db push`를 실행한다.
- [ ] 운영 DB에서는 `npx supabase db reset`, fixture seed, 테스트 사용자 생성 스크립트를 절대 실행하지 않는다.

## 4. Vercel 프로젝트 연결

- [x] Vercel 프로젝트를 GitHub 저장소 `minulovesjesus-bit/church-login`에 연결한다.
- [x] Root Directory는 저장소 루트 `.`로 설정한다.
- [x] Framework Preset은 Next.js 자동 감지를 사용한다.
- [x] 별도의 Output Directory를 지정하지 않는다.
- [x] `vercel.json`의 Fluid Compute와 `api/index.py` Python Function 설정이 적용되는지 확인한다.
- [x] CLI를 사용할 경우 현재 디렉터리를 프로젝트에 연결한다.

```bash
npx vercel link
npx vercel project inspect
```

연결 후 `.vercel/project.json`은 로컬 설정으로 유지하며 Git에 추가하지 않는다.

## 5. Vercel 환경변수 등록

Vercel Dashboard의 Project → Settings → Environment Variables에서 등록한다. `.env.local` 파일 자체를 업로드하거나 커밋하지 않는다.

### 공개 가능한 브라우저 설정

- [x] `NEXT_PUBLIC_SUPABASE_URL=https://nlqcxzwfmdgctidvoyvv.supabase.co`
- [x] `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: Supabase Dashboard의 활성 publishable key

### FastAPI 및 Supabase 서버 설정

- [x] `APP_ENV=production`
- [x] `SUPABASE_URL=https://nlqcxzwfmdgctidvoyvv.supabase.co`
- [x] `SUPABASE_PUBLISHABLE_KEY`: 위 publishable key와 동일한 활성 키
- [x] `SUPABASE_JWT_AUDIENCE=authenticated`
- [x] `SUPABASE_JWKS_URL=https://nlqcxzwfmdgctidvoyvv.supabase.co/auth/v1/.well-known/jwks.json`
- [x] `DATABASE_URL`: Supabase Dashboard → Connect → Transaction pooler의 `:6543` URI
- [x] `DATABASE_CONNECT_TIMEOUT_SECONDS=2`
- [x] `DATABASE_STATEMENT_TIMEOUT_MS=5000`
- [x] `APP_TIMEZONE=Asia/Seoul`

`DATABASE_URL`에는 실제 비밀번호를 넣고 SSL이 활성화된 URI를 사용한다. 이 값은 `NEXT_PUBLIC_` 접두사를 사용하지 않는다.

### 관리자 및 키오스크 서버 전용 설정

- [x] `INITIAL_ADMIN_EMAILS=codeyoma@gmail.com,minulovesjesus@gmail.com,eskim.bundang@gmail.com`: 여러 명이면 쉼표로 구분
- [x] `KIOSK_PASSWORD_HASH`: 현재 운영에 사용할 고정 비밀번호의 Argon2id hash
- [x] `KIOSK_COOKIE_SECRET`: 최소 32바이트의 독립적인 랜덤 값
- [x] `QR_SIGNING_SECRET`: `KIOSK_COOKIE_SECRET`과 다른 최소 32바이트 랜덤 값

필요하면 아래 명령으로 새 값을 생성하고 결과는 Vercel Dashboard에만 입력한다.

```bash
uv run python -c 'from argon2 import PasswordHasher; from getpass import getpass; print(PasswordHasher().hash(getpass("Kiosk password: ")))'
openssl rand -base64 48
openssl rand -base64 48
```

### 운영 Origin 설정

- [x] Vercel의 실제 Production Domain `https://calvary-login.vercel.app`을 확인하고 `PRODUCTION_ORIGIN`으로 기록한다.

```bash
export PRODUCTION_ORIGIN="https://calvary-login.vercel.app"
```

- [x] Production 환경의 `ALLOWED_FRONTEND_ORIGINS`에 `$PRODUCTION_ORIGIN`을 설정한다. (2026-11-19 도메인 전환: 기존 운영 주소도 호환을 위해 유지)
- [x] Preview에는 Production과 분리된 Supabase Staging 프로젝트를 연결하고, 운영 DB 접속값을 복사하지 않는다. (Preview `pcmgbxcaxtchshrahtaz`, Production `nlqcxzwfmdgctidvoyvv`)
- [x] Preview 환경은 첫 GitHub 배포에서 생성된 고정 branch alias를 확인하고 그 정확한 origin을 `ALLOWED_FRONTEND_ORIGINS`로 설정한 뒤 재배포한다.
- [x] `FASTAPI_ORIGIN`은 운영 환경에 등록하지 않는다. 운영에서는 동일 Vercel 프로젝트의 `/api`가 FastAPI Function으로 라우팅된다. (2026-10-12 Production/Preview 환경변수 목록에서 미등록 확인)
- [x] `KIOSK_INSECURE_LOCAL_COOKIES`는 등록하지 않거나 `false`로 설정한다. (양쪽 미등록, 코드 기본값 false, Preview 쿠키 Secure 확인)

2026-10-12 실제 CORS 점검: Production은 `https://church-login.vercel.app`의 preflight에 200, Preview origin·localhost·외부 origin에는 400을 반환했다. Preview는 고정 branch origin에 200 및 정확한 Allow-Origin 헤더, Production origin에는 400을 반환했다. 운영 Origin 설정 항목은 모두 확인 완료다.

## 6. Supabase Auth와 Google OAuth 운영 URL 설정

- [x] Supabase Dashboard → Authentication → URL Configuration에서 Site URL을 `$PRODUCTION_ORIGIN`으로 변경한다.
- [x] Redirect URLs에 `$PRODUCTION_ORIGIN/auth/callback`을 등록한다.
- [x] Preview OAuth 검증을 위해 Vercel branch alias의 `/auth/callback`을 별도로 등록한다.
- [x] Google Auth Platform의 Authorized JavaScript origins에 `$PRODUCTION_ORIGIN`을 등록한다. (사용자가 기존 web app에서 누락 주소 추가·저장 확인)
- [x] Google Auth Platform의 Authorized redirect URIs에 아래 Supabase callback이 등록되어 있는지 확인한다. (사용자 저장 완료 확인)

```text
https://nlqcxzwfmdgctidvoyvv.supabase.co/auth/v1/callback
```

- [ ] Supabase Google Provider의 Client ID/Client Secret이 운영 Google OAuth Client와 일치하는지 확인한다.
- [ ] 학생 이메일 인증 메일이 운영 도메인의 `/auth/callback?next=/auth/continue`로 돌아오는지 확인한다.

### 2026-10-12 운영 인증 URL 점검

- 운영 Dashboard에서 Site URL `https://church-login.vercel.app` 및 Redirect URL `https://church-login.vercel.app/auth/callback`을 재확인했다. 기존 localhost/LAN 및 Preview callback 허용 항목도 남아 있으며 임의로 삭제하지 않았다.
- 운영 `/auth/v1/authorize` 요청은 Google로 302 이동하며 `redirect_uri=https://nlqcxzwfmdgctidvoyvv.supabase.co/auth/v1/callback`을 사용한다. Client ID는 `851367351815-gr3ucel6tlot9j27n4qgrosgu7dll1h8.apps.googleusercontent.com`이다. Google Cloud 기존 `web app`의 허용 origin/redirect URI 등록 여부는 사용자 크롬에서 확인하도록 요청했다. 생성된 인증 요청의 값만으로 Google Console 등록 완료를 단정하지 않는다.
- Client Secret 원문은 조회하거나 문서에 기록하지 않았다. 최신 운영 Google 로그인 왕복 성공으로 유효성을 확인해야 한다. 현재 운영 계정 조회에서는 codeyoma의 이전 로그인 기록만 있어 신규 운영 배포의 로그인 검증은 미완료다.
- 가입 코드의 `emailRedirectTo`는 현재 origin의 `/auth/callback?next=/auth/continue`로 설정되어 있다. 다만 운영 SMTP 화면에서 `Enable custom SMTP`가 꺼져 있음을 확인했다. Supabase 기본 발송은 조직 팀원 주소로 제한되므로 일반 학생 이메일 인증을 위해 사용자 지정 SMTP 설정이 선행되어야 한다. 사용자에게 기존 발송 서비스와 발신 주소를 요청했다.
- SMTP 연결 → 사용자가 수신할 수 있는 이메일로 운영 가입 → 수신 메일 확인 → 운영 callback 복귀 순서로 최종 검증한다. 이 검증 전에는 이메일 항목을 완료로 체크하지 않는다. 참고: https://supabase.com/docs/guides/auth/auth-smtp
- 사용자는 무료 Gmail SMTP 사용을 희망했다. 발신 Gmail 주소를 정한 뒤 해당 계정의 2단계 인증 및 앱 비밀번호로 사용자 지정 SMTP를 연결한다(`smtp.gmail.com`, SSL 포트 465). Gmail 주소로 발신하면 별도 도메인 구매/DNS 설정은 필요하지 않다. 아직 SMTP 연결 및 실제 인증 메일 왕복 검증은 미완료이며, 앱 비밀번호는 채팅이나 문서에 기록하지 않는다.

## 7. Preview 배포

- [x] Git 연동 Preview가 자동 생성되지 않으면 CLI로 Preview를 생성한다.

```bash
PREVIEW_URL=$(npx vercel)
export PREVIEW_URL
```

- [x] Preview 상태와 로그를 확인한다.

```bash
npx vercel ls
npx vercel inspect "$PREVIEW_URL"
npx vercel logs "$PREVIEW_URL"
```

- [x] Preview에서 다음 HTTP 상태를 확인한다.

```bash
curl -fsS -o /dev/null -w '%{http_code}\n' "$PREVIEW_URL/"
curl -fsS -o /dev/null -w '%{http_code}\n' "$PREVIEW_URL/api/health"
curl -fsS -o /dev/null -w '%{http_code}\n' "$PREVIEW_URL/qr"
```

기대 결과: 모두 `200`

## 8. Preview 수동 기능 검증

- [ ] 학생 이메일 회원가입 → 이메일 확인 → 로그인 → 온보딩 완료
- [x] Google OAuth 로그인 후 올바른 Preview 도메인으로 복귀 (eskim 계정의 실제 로그인 및 사용자 화면 확인; 운영 로그인 검증은 9절에서 별도 확인)
- [ ] `codeyoma@gmail.com` 계정이 교사이면서 admin 권한을 유지
- [ ] `minulovesjesus@gmail.com`으로 Google 로그인 후 teacher/admin 권한이 부여됨
- [x] `eskim.bundang@gmail.com`으로 Google 로그인 후 teacher/admin 권한이 부여됨 (Staging DB admin 및 bootstrap 감사 기록 확인)
- [ ] 학생 홈, 출결 통계, 주간 반복 이벤트 표시
- [ ] 학생 개인정보 수정 및 로그아웃 후 뒤로 가기로 보호 화면이 복구되지 않음
- [ ] 관리자 학생 목록에서 학생 수정, 통계 포함/제외, 교사 승격
- [x] 교사 대시보드와 학생 화면 전환 (사용자가 학생 화면 및 교사 모드·관리자 메뉴 정상 접근 확인)
- [ ] `/qr`에서 기기 이름과 관리자 비밀번호로 키오스크 세션 생성
- [ ] 실제 휴대폰 카메라 권한을 허용하고 QR 스캔
- [ ] QR 스캔이 `입실 → 퇴실 → 입실 → 퇴실`로 반복
- [ ] QR이 60초마다 갱신되고 만료된 QR이 거부됨 (2026-11-03 변경; 운영 실기기 재확인 필요)
- [ ] 관리자 키오스크 목록에 기기 이름이 표시됨
- [ ] 키오스크 세션 삭제 후 해당 기기가 `/qr` 잠금 화면으로 복귀
- [ ] 모바일, 태블릿, 데스크톱에서 하단 navigation과 주요 dialog 확인

### 수동 검증 근거와 남은 범위 (2026-10-12)

- 완료: eskim 계정의 Google OAuth 왕복, 학생 프로필 생성, admin bootstrap, 학생 화면에서 교사 모드·관리자 메뉴 접근. Google 계정의 온보딩 성공은 이메일 회원가입·인증 메일 검증을 대체하지 않는다.
- API만 통과: 이름 있는 키오스크 세션 생성/갱신/해제, QR 발급 및 20초 유효기간, 해제 직후 QR 요청 401, 비허용 Origin 차단. `/qr` 화면 입력, 자동 갱신, 관리자 목록 표시, 삭제 후 화면 복귀는 아직 수동 완료로 표시하지 않는다.
- 계정별 미완료: Staging에는 현재 eskim 계정만 확인됐다. codeyoma의 운영 admin 유지 근거는 있으나 Preview 로그인 검증과 구분한다. minulovesjesus도 Preview 첫 로그인 검증이 남아 있다.
- 우선 진행: (1) Preview 이메일 회원가입/인증 및 프로필 수정·로그아웃 보호, (2) 관리자 학생 수정·통계 제외/포함·교사 승격, (3) 키오스크와 실제 휴대폰 QR 출결 4회·만료 QR·세션 삭제, (4) 화면 크기별 navigation/dialog 확인.
- 실제 휴대폰 카메라와 이메일 수신은 사용자의 직접 확인이 필요하다. 로컬 E2E 통과나 API 응답만으로 해당 수동 항목을 체크하지 않는다.

## 9. Production 배포

- [ ] Preview 검증 결과와 배포 commit을 기록한다.
- [x] 검증한 소스를 Production 환경변수로 재빌드한 운영 후보를 Production으로 승격한다.

```bash
npx vercel promote "$PREVIEW_URL"
```

Git production branch 배포 정책을 사용할 경우에는 검증된 feature branch를 production branch에 병합해 배포한다. Preview에서 검증한 것과 다른 commit을 직접 Production으로 배포하지 않는다.

- [x] Production URL에서 `/`, `/api/health`, `/login`, `/qr`를 다시 확인한다.
- [ ] Google OAuth, 학생 이메일 인증, 실제 QR 출결을 Production에서 한 번씩 확인한다.
- [ ] Vercel Runtime Logs에서 5xx, Python import 오류, DB timeout, CORS 오류가 없는지 확인한다.

```bash
npx vercel logs "$PRODUCTION_ORIGIN"
```

## 10. 장애 대응과 롤백

- [ ] 직전 정상 deployment URL과 commit hash를 기록한다.
- [ ] 심각한 오류가 있으면 새 코드를 덧대기 전에 정상 deployment로 롤백한다.

```bash
npx vercel rollback
```

- [ ] OAuth 오류는 Supabase Site URL, Redirect URLs, Google JavaScript origin, Supabase callback URI를 순서대로 확인한다.
- [ ] DB 연결 오류는 `DATABASE_URL`이 Transaction pooler `:6543`인지, 비밀번호와 SSL 설정이 맞는지 확인한다.
- [ ] 키오스크 쿠키 오류는 HTTPS, `ALLOWED_FRONTEND_ORIGINS`, `KIOSK_COOKIE_SECRET`을 확인한다.
- [ ] 롤백은 Vercel application artifact만 되돌린다. 이미 적용된 Supabase migration은 임의로 삭제하거나 되돌리지 않는다.

## 11. 운영 전 최종 확인

- [ ] `.env.local`, DB 비밀번호, Google Client Secret, kiosk/QR secret이 Git에 포함되지 않음
- [ ] Vercel Production 환경변수 변경 후 새 deployment를 생성함
- [ ] Supabase migration 9개가 계속 일치함
- [ ] Production health check와 핵심 기능 smoke test 통과
- [ ] Vercel Hobby 사용 조건이 실제 교회 운영 용도에 적합한지 확인함
- [ ] 무료 플랜 한도 초과, Supabase 일시 중지, 이메일 발송 한도에 대한 운영 담당자 대응 방법을 기록함

## 공식 참고 문서

- Vercel Python Runtime: https://vercel.com/docs/functions/runtimes/python
- Vercel FastAPI: https://vercel.com/docs/frameworks/backend/fastapi
- Vercel Environment Variables: https://vercel.com/docs/environment-variables
- Vercel Deployments: https://vercel.com/docs/deployments/overview
- Vercel Hobby Plan: https://vercel.com/docs/plans/hobby
- Supabase Redirect URLs: https://supabase.com/docs/guides/auth/redirect-urls
- Supabase Google Login: https://supabase.com/docs/guides/auth/social-login/auth-google
- Supabase Database Connections: https://supabase.com/docs/guides/database/connecting-to-postgres
- Supabase Database Migrations: https://supabase.com/docs/guides/deployment/database-migrations

## 완료 기준

다음 조건을 모두 만족하면 배포 완료로 판단한다.

1. Production의 `/api/health`가 `200`을 반환한다.
2. 학생 이메일 가입과 Google OAuth가 운영 도메인으로 정상 복귀한다.
3. 실제 카메라 QR 출결이 DB와 교사 대시보드에 반영된다.
4. 키오스크 세션 삭제와 학생/교사/admin 권한 흐름이 정상 동작한다.
5. Vercel Runtime Logs에 반복되는 5xx 또는 DB/CORS/Auth 오류가 없다.
6. 배포 commit, Production URL, 환경변수 등록 담당자, 롤백 대상 deployment가 기록되어 있다.

### 2026-10-15 Gmail SMTP 준비
- 사용자가 발신 주소로 minulovesjesus@gmail.com을 지정했다. 운영 Supabase SMTP 화면에 발신 주소/Username, 발신 이름 교회 출결, smtp.gmail.com, 포트 465를 준비했다. 앱 비밀번호 미입력으로 아직 저장하지 않았다. 사용자 앱 비밀번호 입력·저장 후 메일 수신과 callback 왕복 검증이 필요하다.


### 2026-11-03 운영 키오스크 비밀번호 재설정
- 사용자가 로컬 마스킹 입력창에 입력한 비밀번호로 Argon2id 해시를 생성·검증했다. 원문을 파일이나 채팅에 저장하지 않았다.
- Production KIOSK_PASSWORD_HASH 갱신 후 기존 운영 배포를 재배포했다: https://church-login-ci6ss9duh-es-58cf.vercel.app (dpl_67Aia4BitPDhKUBudA5Z2nh51GB1). 운영 별칭 church-login.vercel.app 적용 완료.
- 운영 /api/health 200 및 status ok, /qr 200, 비로그인 /api/kiosk/qr 401 확인. 사용자의 새 비밀번호로 실제 잠금 해제 및 QR 표시 확인은 대기 중.

### 2026-11-03 QR 유효시간 1분 변경
- 사용자가 새 운영 키오스크 비밀번호로 QR 표시 성공을 확인했다.
- QR 서명 토큰의 유효시간과 브라우저 검증·진행 표시를 20초에서 60초로 변경했다. 자동 갱신은 서버 만료시각을 따른다.
- 서버 QR/키오스크 관련 테스트 73개, 화면 테스트 23개 및 TypeScript 검사 통과. E2E QR 대기 제한도 60초 주기에 맞춰 조정했으나 E2E는 이번 변경에서 실행하지 않았다.
- 운영 배포 dpl_A7owxgT4SLv6Umjcwy9Kb6jtacBt 완료, church-login.vercel.app 적용. /api/health 및 /qr 200 확인. 새로고침 후 실제 60초 갱신 확인은 사용자 검증 대기.

### 2026-11-03 일정 월간 보기 전환 수정
- 일정 페이지가 useSearchParams로 현재 URL의 view/month/week를 구독하도록 변경하고 Suspense 경계를 적용했다.
- 일정 테스트 18개 및 타입 검사 통과. 출결·일정 데이터 없는 월간 표시와 페이지 유지 상태에서 달 이동 회귀 검증 포함.
- 운영 배포 dpl_AJGS3wKfgkArhHDnsvmbC38tX42X 완료. 실제 운영 브라우저에서 주간→월간 달력, 11월→12월→11월, 주간 복귀 정상 확인. 화면 증거: .vercel/month-view-fixed.png.


### 2026-11-05 관리자 QR 바로가기
- 관리자 키오스크(기기 세션 관리) 화면 상단에 출결 QR 화면 열기 링크 버튼을 추가했다. /qr로 이동한다.
- TypeScript 및 해당 파일 ESLint 통과. 운영 배포 dpl_HNm87B4yZkhjzZKEmPiH61zLPTiS 완료. 운영 브라우저에서 버튼 표시와 실제 /qr 잠금 화면 이동을 확인했다.


### 2026-11-19 운영 도메인 변경
- [x] 새 운영 주소 https://calvary-login.vercel.app 연결. 기존 church-login.vercel.app도 호환을 위해 유지한다.
- [x] Production ALLOWED_FRONTEND_ORIGINS에 새 주소와 기존 주소를 등록하고 기존 최신 운영 배포를 재배포했다. 배포 ID: dpl_Gu9CqrczhCjwprS8JGMJGNuWq4KX. 이전 배포: dpl_7Qt7mfiJmV3gbfd1XeorJ2DNEGEM.
- [x] Supabase 운영 Site URL을 새 주소로 변경하고 /auth/callback 및 /auth/confirm Redirect URL을 추가했다.
- [x] Google 기존 web app 클라이언트의 JavaScript origin에 새 주소 추가 및 저장 완료. Supabase callback URI 유지.
- [x] 새 도메인 /, /login, /qr, /api/health 모두 200. 새 주소와 기존 주소 CORS preflight 200, 외부 origin 400 확인.
- [x] 새 도메인에서 Google 로그인 후 /teacher 복귀 및 관리자 메뉴 표시 확인.
- 이메일 인증 메일 왕복과 새 도메인의 실제 QR 촬영 출결은 이번 도메인 변경에서 실행하지 않았다. 기존 사용자 및 출결 DB는 변경하지 않았다.
