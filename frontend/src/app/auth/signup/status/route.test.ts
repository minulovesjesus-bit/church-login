import { NextRequest } from "next/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const getUserById = vi.hoisted(() => vi.fn());
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({ auth: { admin: { getUserById } } }) }));
import { signupReceipt } from "@/lib/auth/signup-status";
import { GET } from "./route";

beforeEach(() => {
  vi.stubEnv("SUPABASE_SECRET_KEY", "status-test-secret");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://project.supabase.co");
  getUserById.mockReset();
});
afterEach(() => vi.unstubAllEnvs());

it("does not query accounts without a valid signup receipt", async () => {
  const response = await GET(new NextRequest("https://church.test/auth/signup/status?email=victim@example.com&userId=victim"));
  expect(await response.json()).toEqual({ status: "expired" });
  expect(getUserById).not.toHaveBeenCalled();
});

it.each([null, "2026-11-13T00:00:00Z"])("returns only confirmation state for the receipt owner (%s)", async (confirmed) => {
  getUserById.mockResolvedValue({ data: { user: { id: "owner", email: "private@example.com", email_confirmed_at: confirmed } }, error: null });
  const response = await GET(new NextRequest("https://church.test/auth/signup/status?userId=victim", {
    headers: { cookie: `signup-status=${signupReceipt("owner")}` },
  }));
  expect(getUserById).toHaveBeenCalledWith("owner");
  expect(await response.json()).toEqual({ status: confirmed ? "confirmed" : "pending" });
  expect(response.headers.get("cache-control")).toContain("no-store");
  expect(response.headers.get("set-cookie")).toBeNull();
});

it("keeps upstream failure distinct from an unconfirmed account", async () => {
  getUserById.mockResolvedValue({ data: { user: null }, error: new Error("offline") });
  const response = await GET(new NextRequest("https://church.test/auth/signup/status", { headers: { cookie: `signup-status=${signupReceipt("owner")}` } }));
  expect(response.status).toBe(503);
  expect(await response.json()).toEqual({ status: "unavailable" });
});
