# 다른 기기에서 이메일 인증하기

## 운영 적용 기록 — 2026-11-14

- 운영 주소: `https://church-login.vercel.app`
- Supabase 프로젝트: `nlqcxzwfmdgctidvoyvv`
- Vercel Production에 `SUPABASE_SECRET_KEY`를 Secret 형식으로 저장했다. 키 값은 이 문서나 소스에 기록하지 않는다.
- Redirect URLs에 `https://church-login.vercel.app/auth/confirm`을 추가했다.
- Confirm sign up 제목과 본문을 아래 템플릿으로 교체하고, 새로고침 후 저장된 내용을 확인했다.
- 배포: `dpl_GHgUR3YALURnGH3T44ENPj2TZ4BE` (`church-login-o1nvlm8yo-es-58cf.vercel.app`), 운영 도메인 승격 완료.
- 기존 운영 배포 `dpl_HNm87B4yZkhjzZKEmPiH61zLPTiS`의 소스 파일 해시를 기준으로 별도 배포 폴더를 구성하고 이메일 인증 변경을 추가했다. 작업 폴더의 다른 기능 변경은 이번 배포에 포함하지 않았다.
- 인증·배포 단위 테스트 41개 통과. 원격 빌드 Ready, 운영 인증 상태 조회와 잘못된 인증 링크 리다이렉트 확인. 실제 신규 메일 수신 및 두 기기 로그인은 별도 사용자 테스트가 필요하다.
- 기존 발송 메일은 변경되지 않는다. 적용 확인 시 새로 요청한 인증 메일을 사용한다.

## 배포 설정 (코드 배포와 함께 적용)

1. Next.js 서버 환경에 `SUPABASE_SECRET_KEY`를 설정한다. Supabase 프로젝트의 secret key이며 브라우저용 publishable key와 다르다. 로컬에서는 service_role 키도 사용할 수 있다. `NEXT_PUBLIC_` 접두사를 붙이지 않는다.
2. Supabase Authentication → URL Configuration의 Redirect URLs에 실제 서비스의 `https://서비스주소/auth/confirm`을 추가한다. 로컬 테스트 주소도 필요한 경우 추가한다.
3. Authentication → Email Templates → Confirm signup 본문을 `supabase/templates/confirmation.html` 내용으로 교체한다. 새 코드가 배포된 후 적용한다. `.RedirectTo`는 새 가입 API가 `/auth/confirm`으로 지정한다. 일반 `ConfirmationURL` 링크를 사용하면 기존 PKCE 기기 제한이 다시 발생한다.
4. Google SMTP 설정은 유지한다. 기존에 발송한 메일에는 새 템플릿이 소급 적용되지 않으므로 새로 메일을 요청해서 검증한다.

템플릿을 먼저 바꾸면 이전 코드가 지정한 callback 주소와 맞지 않는다. 전환 중 발송된 메일은 새 화면에서 다시 요청한다. 로컬 템플릿 변경은 Supabase 재시작이 필요하다.

## 동작

- `/auth/signup/request`는 같은 origin의 가입 요청만 받고 Supabase **공개 클라이언트**로 가입한다. 관리자 권한으로 계정을 만들거나 인증하지 않는다.
- 서버는 실제 미인증 가입 응답에만 1시간짜리 서명된 HttpOnly/SameSite 쿠키를 설정한다. 비밀번호나 세션 토큰은 이 쿠키에 저장하지 않는다. 중복 가입에 대한 가짜 사용자 응답에는 쿠키를 발급하지 않는다.
- `/auth/signup/status`는 그 쿠키에 연결된 사용자 하나의 인증 상태만 반환한다. 요청자가 이메일이나 사용자 ID를 지정할 수 없다. 관리자 키는 이 서버 조회와 쿠키 서명에만 사용한다. 인증 상태 조회는 로그인 권한을 부여하지 않는다.
- 대기 화면은 5초 간격으로 확인하고 완료/만료 시 중지한다. 새로고침하면 쿠키를 통해 복구한다. 네트워크 오류는 실패로 단정하지 않고 재시도한다.
- 메일 링크는 `/auth/confirm`에서 `verifyOtp({ token_hash, type: "email" })`를 호출하고 링크를 연 브라우저에 세션 쿠키를 설정한다. 성공 안내 후 `/auth/continue`로 이동한다. 목적지는 고정하며 URL의 `next`는 따르지 않는다.
- 사용/만료된 링크는 별도 안내와 로그인/메일 재요청 경로를 제공한다. Google OAuth는 기존 `/auth/callback`을 유지한다.

## 검증

컴퓨터 A에서 가입한 뒤 별도의 브라우저/휴대폰 B에서 새 메일 링크를 연다. B는 성공 안내 후 기본 정보 입력 화면으로, A는 5초 내 인증 완료 안내로 바뀌어야 한다. A에서는 비밀번호로 로그인해야 한다. 같은 링크 재사용, 인증 대기 중 새로고침, 만료, 일시적 네트워크 실패도 확인한다.

Supabase 공식 구현 참고: https://supabase.com/docs/guides/auth/passwords
