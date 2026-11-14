import { NextRequest, NextResponse } from "next/server";
import { readSignupReceipt, SIGNUP_COOKIE, signupAdmin } from "@/lib/auth/signup-status";

export async function GET(request: NextRequest) {
  const json = (status: string, code = 200) => NextResponse.json({ status }, {
    status: code, headers: { "Cache-Control": "private, no-store" },
  });
  const userId = readSignupReceipt(request.cookies.get(SIGNUP_COOKIE)?.value);
  if (!userId) return json("expired");
  try {
    const { data, error } = await signupAdmin().auth.admin.getUserById(userId);
    if (error) return json("unavailable", 503);
    return json(data.user.email_confirmed_at ? "confirmed" : "pending");
  } catch {
    return json("unavailable", 503);
  }
}
