import Link from "next/link";
import { AuthShell } from "@/components/layout/auth-shell";
import { Button } from "@/components/ui/button";

export default function ConfirmationErrorPage() {
  return <AuthShell title="인증 링크를 확인해 주세요.">
    <p role="alert">이미 사용했거나 만료된 링크일 수 있습니다. 이미 인증했다면 가입한 이메일과 비밀번호로 로그인해 주세요.</p>
    <Button asChild><Link href="/login">로그인하기</Link></Button>
    <Button asChild variant="outline"><Link href="/auth/signup">인증 메일 다시 요청하기</Link></Button>
  </AuthShell>;
}
