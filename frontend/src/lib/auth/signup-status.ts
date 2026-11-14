import { createHmac, timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

export const SIGNUP_COOKIE = "signup-status";
export const SIGNUP_TTL = 60 * 60;

function secret() {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) throw new Error("SUPABASE_SECRET_KEY is required for signup status.");
  return key;
}

function signature(payload: string) {
  return createHmac("sha256", secret()).update(`signup-status:${payload}`).digest("base64url");
}

export function signupReceipt(userId: string) {
  const payload = Buffer.from(JSON.stringify({ userId, expires: Date.now() + SIGNUP_TTL * 1000 })).toString("base64url");
  return `${payload}.${signature(payload)}`;
}

export function readSignupReceipt(receipt?: string): string | undefined {
  if (!receipt || receipt.length > 1024) return;
  try {
    const [payload, mac, extra] = receipt.split(".");
    if (!payload || !mac || extra) return;
    const expected = Buffer.from(signature(payload));
    const actual = Buffer.from(mac);
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return;
    const value = JSON.parse(Buffer.from(payload, "base64url").toString());
    if (typeof value.userId !== "string" || typeof value.expires !== "number" || value.expires <= Date.now()) return;
    return value.userId;
  } catch {
    return;
  }
}

export function signupAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!url) throw new Error("Supabase URL is required.");
  return createClient(url, secret(), { auth: { persistSession: false, autoRefreshToken: false } });
}
