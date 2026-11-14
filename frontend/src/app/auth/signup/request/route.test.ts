import { NextRequest } from "next/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const signUp = vi.hoisted(() => vi.fn());
vi.mock("@/lib/supabase/server", () => ({ createServerSupabaseClient: async () => ({ auth: { signUp } }) }));
import { readSignupReceipt } from "@/lib/auth/signup-status";
import { POST } from "./route";

function request(origin = "https://church.test") {
  return new NextRequest("https://church.test/auth/signup/request", {
    method: "POST", headers: { origin, "content-type": "application/json" },
    body: JSON.stringify({ email: "student@example.com", password: "password123" }),
  });
}
beforeEach(() => {
  vi.stubEnv("SUPABASE_SECRET_KEY", "signup-test-secret");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://project.supabase.co");
  signUp.mockReset().mockResolvedValue({ data: { user: { id: "new-user", identities: [{ id: "identity" }], email_confirmed_at: null }, session: null }, error: null });
});
afterEach(() => vi.unstubAllEnvs());

it("issues an HttpOnly status receipt only after signup with a fixed email destination", async () => {
  const response = await POST(request());
  expect(signUp).toHaveBeenCalledWith({ email: "student@example.com", password: "password123", options: { emailRedirectTo: "https://church.test/auth/confirm" } });
  const cookie = response.cookies.get("signup-status");
  expect(readSignupReceipt(cookie?.value)).toBe("new-user");
  expect(cookie).toMatchObject({ httpOnly: true, secure: true, sameSite: "strict", path: "/auth/signup" });
  expect(await response.json()).toEqual({ error: null, signedIn: false });
});

it("rejects cross-origin signup without creating a user", async () => {
  expect((await POST(request("https://evil.test"))).status).toBe(403);
  expect(signUp).not.toHaveBeenCalled();
});

it("does not grant status lookup for Supabase's obfuscated duplicate signup response", async () => {
  signUp.mockResolvedValue({ data: { user: { id: "fake-user", identities: [] }, session: null }, error: null });
  const response = await POST(request());
  expect(response.cookies.get("signup-status")?.maxAge).toBe(0);
  expect(readSignupReceipt(response.cookies.get("signup-status")?.value)).toBeUndefined();
});

it("fails before sending mail if the status server key is missing", async () => {
  vi.stubEnv("SUPABASE_SECRET_KEY", "");
  expect((await POST(request())).status).toBe(503);
  expect(signUp).not.toHaveBeenCalled();
});
