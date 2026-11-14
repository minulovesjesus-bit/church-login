import { NextRequest, NextResponse } from "next/server";
import { externalRequestUrl } from "@/lib/http/external-request-url";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  const type = request.nextUrl.searchParams.get("type");
  const response = NextResponse.redirect(externalRequestUrl(request, "/auth/confirmed"));
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  const fail = () => {
    response.headers.set("location", externalRequestUrl(request, "/auth/confirmation-error").toString());
    return response;
  };
  if (!tokenHash || tokenHash.length > 1024 || type !== "email") return fail();
  try {
    const supabase = await createServerSupabaseClient({
      getAll: () => request.cookies.getAll(),
      setAll: (cookies, headers) => {
        cookies.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers).forEach(([name, value]) => response.headers.set(name, value));
      },
    });
    const { data, error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: "email" });
    if (error || !data.session) return fail();
    return response;
  } catch {
    return fail();
  }
}
