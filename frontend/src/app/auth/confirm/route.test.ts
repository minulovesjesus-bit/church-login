import { NextRequest } from "next/server";
import { beforeEach, expect, it, vi } from "vitest";

const verifyOtp = vi.hoisted(() => vi.fn());
const cookieStore = vi.hoisted(() => ({ current: undefined as undefined | {
  setAll: (cookies: Array<{ name: string; value: string }>, headers: Record<string, string>) => void;
} }));
vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: async (cookies: typeof cookieStore.current) => {
    cookieStore.current = cookies;
    return { auth: { verifyOtp } };
  },
}));
import { GET } from "./route";

beforeEach(() => { verifyOtp.mockReset(); });

it("creates a session on a different browser without PKCE cookies and ignores next", async () => {
  verifyOtp.mockImplementation(async () => {
    cookieStore.current?.setAll([{ name: "sb-auth-token", value: "phone-session" }], {});
    return { data: { session: { access_token: "phone-session" } }, error: null };
  });
  const response = await GET(new NextRequest("https://church.test/auth/confirm?token_hash=one-time-token&type=email&next=https://evil.test"));
  expect(verifyOtp).toHaveBeenCalledWith({ token_hash: "one-time-token", type: "email" });
  expect(response.cookies.get("sb-auth-token")?.value).toBe("phone-session");
  expect(response.headers.get("location")).toBe("https://church.test/auth/confirmed");
  expect(response.headers.get("cache-control")).toContain("no-store");
  expect(response.headers.get("referrer-policy")).toBe("no-referrer");
});

it.each(["", "?token_hash=token&type=recovery", "?type=email"])("rejects invalid confirmation parameters %s", async (query) => {
  const response = await GET(new NextRequest(`https://church.test/auth/confirm${query}`));
  expect(verifyOtp).not.toHaveBeenCalled();
  expect(response.headers.get("location")).toBe("https://church.test/auth/confirmation-error");
});

it("does not claim success for expired or reused links", async () => {
  verifyOtp.mockResolvedValue({ data: { session: null }, error: { code: "otp_expired" } });
  const response = await GET(new NextRequest("https://church.test/auth/confirm?token_hash=used&type=email"));
  expect(response.headers.get("location")).toBe("https://church.test/auth/confirmation-error");
});
