import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { LOTUS_SESSION_COOKIE, passwordMatches, sessionCookieValue, verifySessionValue } from "@/lib/auth";
export const runtime = "nodejs";
export async function GET() {
  const configured = Boolean(process.env.LOTUS_ACCESS_PASSWORD && process.env.LOTUS_ACCESS_PASSWORD.length >= 12);
  if (!configured) return NextResponse.json({ authenticated: false, configured: false }, { status: 503 });
  const store = await cookies();
  const authenticated = verifySessionValue(store.get(LOTUS_SESSION_COOKIE)?.value);
  return NextResponse.json({ authenticated, configured: true }, { status: authenticated ? 200 : 401 });
}
export async function POST(request: Request) {
  const token = sessionCookieValue();
  if (!token) return NextResponse.json({ error: "ابتدا LOTUS_ACCESS_PASSWORD را با رمز حداقل ۱۲ نویسه تنظیم کنید." }, { status: 503 });
  let body: { password?: string };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "درخواست نامعتبر است." }, { status: 400 }); }
  if (!passwordMatches(body.password ?? "")) return NextResponse.json({ error: "رمز ورود درست نیست." }, { status: 401 });
  const response = NextResponse.json({ authenticated: true });
  response.cookies.set(LOTUS_SESSION_COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: 60 * 60 * 24 * 14 });
  return response;
}
export async function DELETE() {
  const response = NextResponse.json({ authenticated: false });
  response.cookies.set(LOTUS_SESSION_COOKIE, "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: 0 });
  return response;
}