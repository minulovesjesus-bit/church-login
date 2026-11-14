import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { SIGNUP_COOKIE, SIGNUP_TTL, signupAdmin, signupReceipt } from "@/lib/auth/signup-status";
import { externalRequestUrl } from "@/lib/http/external-request-url";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  const origin = externalRequestUrl(request, "/").origin;
  const json = (body: unknown, status = 200) => NextResponse.json(body, {
    status, headers: { "Cache-Control": "no-store" },
  });
  if (request.headers.get("origin") !== origin) return json({ error: { message: "허용되지 않은 요청입니다." } }, 403);
  const input = z.object({ email: z.email().max(254), password: z.string().min(8).max(1024) })
    .safeParse(await request.json().catch(() => null));
  if (!input.success) return json({ error: { message: "이메일과 8자 이상의 비밀번호를 확인해 주세요." } }, 400);

  try {
    // Validate server configuration before sending an email or creating an account.
    signupAdmin();
    const response = json({ error: null, signedIn: false });
    const supabase = await createServerSupabaseClient({
      getAll: () => request.cookies.getAll(),
      setAll: (cookies, headers) => {
        cookies.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers).forEach(([name, value]) => response.headers.set(name, value));
      },
    });
    const { data, error } = await supabase.auth.signUp({
      ...input.data,
      options: { emailRedirectTo: `${origin}/auth/confirm` },
    });
    if (error) return json({ error: { code: error.code, message: error.message } }, 400);
    // Supabase may return an obfuscated user for an already registered address.
    const user = data.user;
    const pendingUser = user && user.identities?.length && !user.email_confirmed_at ? user : undefined;
    response.cookies.set(SIGNUP_COOKIE, pendingUser ? signupReceipt(pendingUser.id) : "", {
      httpOnly: true,
      secure: origin.startsWith("https:"),
      sameSite: "strict",
      path: "/auth/signup",
      maxAge: pendingUser ? SIGNUP_TTL : 0,
    });
    if (data.session) {
      const signedIn = json({ error: null, signedIn: true });
      response.cookies.getAll().forEach((cookie) => signedIn.cookies.set(cookie));
      return signedIn;
    }
    return response;
  } catch {
    return json({ error: { message: "회원가입 연결에 문제가 있습니다. 잠시 후 다시 시도해 주세요." } }, 503);
  }
}
