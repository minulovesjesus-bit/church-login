"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { AuthShell } from "@/components/layout/auth-shell";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { authIssue } from "@/lib/auth/error-message";

export default function StudentSignupPage() {
  const router = useRouter();
  const skipRestore = useRef(false);
  const [verification, setVerification] = useState<"pending" | "confirmed" | "expired">();
  const [statusUnavailable, setStatusUnavailable] = useState(false);
  const [message, setMessage] = useState<string>();
  const [hasError, setHasError] = useState(false);
  const [errorField, setErrorField] = useState<"email" | "password">();
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!verification && skipRestore.current) return;
    if (verification === "confirmed" || verification === "expired") return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    const controller = new AbortController();
    async function check() {
      try {
        const response = await fetch("/auth/signup/status", { cache: "no-store", signal: controller.signal });
        if (!response.ok) throw new Error("Status unavailable");
        const { status } = await response.json();
        if (!active) return;
        setStatusUnavailable(false);
        if (status === "confirmed" || status === "pending") {
          setVerification(status);
          if (status === "confirmed") return;
        } else if (status === "expired") {
          if (verification === "pending") setVerification("expired");
          return;
        }
      } catch {
        if (!active) return;
        if (verification === "pending") setStatusUnavailable(true);
        else return;
      }
      if (active) timer = setTimeout(check, 5000);
    }
    void check();
    return () => { active = false; controller.abort(); clearTimeout(timer); };
  }, [verification]);

  async function signup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setMessage(undefined);
    setHasError(false);
    setErrorField(undefined);
    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch("/auth/signup/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: String(form.get("email") ?? ""),
          password: String(form.get("password") ?? ""),
        }),
      });
      const { error, signedIn } = await response.json();
      if (!response.ok && !error) throw new Error("Signup unavailable");
      const issue = authIssue(error, "signup");
      setHasError(Boolean(issue));
      setErrorField(issue?.field);
      setMessage(issue?.message ?? "인증 이메일을 확인한 뒤 계속해 주세요.");
      if (!issue) {
        if (signedIn) router.replace("/auth/continue");
        else setVerification("pending");
      }
    } catch {
      const issue = authIssue({ message: "network" }, "signup");
      setHasError(true);
      setErrorField(issue?.field);
      setMessage(issue?.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (verification) {
    const confirmed = verification === "confirmed";
    return <AuthShell title={confirmed ? "이메일 인증이 완료되었습니다!" : "인증 메일을 확인해 주세요."}>
      <p role="status">{confirmed
        ? "이메일 인증을 마쳤습니다. 이 컴퓨터에서 계속하려면 로그인해 주세요."
        : verification === "expired"
          ? "자동 확인 시간이 종료되었습니다. 이메일 인증을 마쳤다면 로그인해 주세요. 메일이 오지 않았다면 다시 요청할 수 있습니다."
          : "인증 메일을 보냈습니다. 이메일의 인증 링크를 눌러 주세요. 휴대폰에서 인증해도 됩니다. 이 화면에서 완료 여부를 자동으로 확인합니다."}</p>
      {statusUnavailable && verification === "pending" ? <p role="alert">인증 상태를 확인하지 못해 다시 연결하고 있습니다. 이미 인증했다면 로그인해 주세요.</p> : null}
      <Button asChild><Link href="/login">{confirmed ? "로그인하고 계속하기" : "로그인하기"}</Link></Button>
      {!confirmed ? <Button variant="outline" onClick={() => { skipRestore.current = true; setVerification(undefined); setMessage(undefined); }}>인증 메일 다시 요청하기</Button> : null}
    </AuthShell>;
  }

  return (
    <AuthShell title="회원가입" description="학생과 교사가 하나의 계정을 사용합니다.">
      <FieldGroup>
        <form onSubmit={signup}>
          <FieldGroup>
            <Field data-invalid={hasError && (!errorField || errorField === "email")}>
              <FieldLabel htmlFor="student-signup-email">이메일</FieldLabel>
              <Input
                id="student-signup-email"
                name="email"
                type="email"
                autoComplete="email"
                aria-invalid={hasError && (!errorField || errorField === "email")}
                aria-describedby={hasError && (!errorField || errorField === "email") ? "student-signup-message" : undefined}
                disabled={submitting}
                required
              />
            </Field>
            <Field data-invalid={hasError && (!errorField || errorField === "password")}>
              <FieldLabel htmlFor="student-signup-password">비밀번호</FieldLabel>
              <Input
                id="student-signup-password"
                name="password"
                type="password"
                autoComplete="new-password"
                minLength={8}
                aria-invalid={hasError && (!errorField || errorField === "password")}
                aria-describedby={hasError && (!errorField || errorField === "password") ? "student-signup-message" : undefined}
                disabled={submitting}
                required
              />
              <FieldDescription>비밀번호는 8자 이상 입력해 주세요.</FieldDescription>
            </Field>
            {message ? (
              hasError ? (
                <Alert id="student-signup-message" variant="destructive">
                  <AlertDescription>{message}</AlertDescription>
                </Alert>
              ) : (
                <Alert id="student-signup-message" role="status">
                  <AlertDescription>{message}</AlertDescription>
                </Alert>
              )
            ) : null}
            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting ? (
                <>
                  <Spinner data-icon="inline-start" aria-hidden />
                  가입 중
                </>
              ) : "회원가입"}
            </Button>
          </FieldGroup>
        </form>
        <Button asChild variant="link" className="w-fit px-0">
          <Link href="/login">로그인으로 돌아가기</Link>
        </Button>
        <p className="m-0 text-sm leading-relaxed text-muted-foreground">
          모든 계정은 기본 정보를 먼저 등록합니다. 교사로 활동할 계정은 가입 후 관리자가 기존 계정에 교사 권한을 추가합니다.
        </p>
      </FieldGroup>
    </AuthShell>
  );
}
