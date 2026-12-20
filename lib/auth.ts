import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
export const LOTUS_SESSION_COOKIE = "lotus_session";
function sessionToken(): string | null {
  const secret = process.env.LOTUS_ACCESS_PASSWORD;
  if (!secret || secret.length < 12) return null;
  return createHmac("sha256", secret).update("lotus-private-workspace-v1").digest("hex");
}
export function passwordMatches(candidate: string): boolean {
  const secret = process.env.LOTUS_ACCESS_PASSWORD;
  if (!secret || secret.length < 12 || !candidate) return false;
  const a = Buffer.from(secret), b = Buffer.from(candidate);
  return a.length === b.length && timingSafeEqual(a, b);
}
export function verifySessionValue(value?: string): boolean {
  const expected = sessionToken();
  if (!expected || !value) return false;
  const a = Buffer.from(expected), b = Buffer.from(value);
  return a.length === b.length && timingSafeEqual(a, b);
}
export async function hasLotusSession(): Promise<boolean> {
  const store = await cookies();
  return verifySessionValue(store.get(LOTUS_SESSION_COOKIE)?.value);
}
export function sessionCookieValue(): string | null { return sessionToken(); }