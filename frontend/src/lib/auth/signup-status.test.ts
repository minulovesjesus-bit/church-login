import { afterEach, expect, it, vi } from "vitest";
import { readSignupReceipt, signupReceipt, SIGNUP_TTL } from "./signup-status";

afterEach(() => { vi.unstubAllEnvs(); vi.useRealTimers(); });

it("accepts only an unmodified, unexpired receipt signed by this server", () => {
  vi.stubEnv("SUPABASE_SECRET_KEY", "server-test-secret");
  vi.useFakeTimers();
  const receipt = signupReceipt("user-123");
  expect(readSignupReceipt(receipt)).toBe("user-123");
  expect(readSignupReceipt(`X${receipt}`)).toBeUndefined();
  expect(readSignupReceipt(`${receipt}.extra`)).toBeUndefined();
  expect(readSignupReceipt("user-123")).toBeUndefined();
  vi.advanceTimersByTime(SIGNUP_TTL * 1000);
  expect(readSignupReceipt(receipt)).toBeUndefined();
});

it("invalidates existing receipts after key rotation", () => {
  vi.stubEnv("SUPABASE_SECRET_KEY", "original-server-secret");
  const receipt = signupReceipt("user-123");
  vi.stubEnv("SUPABASE_SECRET_KEY", "rotated-server-secret");
  expect(readSignupReceipt(receipt)).toBeUndefined();
});
