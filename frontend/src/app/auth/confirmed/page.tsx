"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { AuthShell } from "@/components/layout/auth-shell";
import { Button } from "@/components/ui/button";

export default function ConfirmedPage() {
  const router = useRouter();
  useEffect(() => {
    const timer = window.setTimeout(() => router.replace("/auth/continue"), 1500);
    return () => window.clearTimeout(timer);
  }, [router]);
  return <AuthShell title="이메일 인증이 완료되었습니다!">
    <p role="status">이 기기에서 로그인되었습니다. 잠시 후 다음 화면으로 이동합니다.</p>
    <Button asChild><Link href="/auth/continue">계속하기</Link></Button>
  </AuthShell>;
}
