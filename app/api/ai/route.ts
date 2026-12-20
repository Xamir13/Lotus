import { NextResponse } from "next/server";
import { hasLotusSession } from "@/lib/auth";
export const runtime = "nodejs";
export const maxDuration = 60;
type ChatMessage = { role: "system" | "user" | "assistant"; content: string };
export async function POST(request: Request) {
  if (!(await hasLotusSession())) return NextResponse.json({ error: "ابتدا وارد فضای Lotus شوید." }, { status: 401 });
  const apiKey = process.env.LOTUS_AI_API_KEY;
  const baseUrl = (process.env.LOTUS_AI_BASE_URL || "https://100milionseek.top/v1").replace(/\/+$/, "");
  const model = process.env.LOTUS_AI_MODEL || "deepseek-v4.1-flash-free";
  if (!apiKey) return NextResponse.json({ error: "متغیر LOTUS_AI_API_KEY تنظیم نشده است." }, { status: 503 });
  let body: { messages?: ChatMessage[]; temperature?: number };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "درخواست نامعتبر است." }, { status: 400 }); }
  if (!Array.isArray(body.messages) || body.messages.length < 1 || body.messages.length > 40) return NextResponse.json({ error: "تعداد پیام‌ها معتبر نیست." }, { status: 400 });
  const messages: ChatMessage[] = [];
  for (const message of body.messages) {
    if (!message || !["system", "user", "assistant"].includes(message.role) || typeof message.content !== "string") return NextResponse.json({ error: "ساختار پیام معتبر نیست." }, { status: 400 });
    messages.push({ role: message.role, content: message.content.slice(0, 12000) });
  }
  try {
    const upstream = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model, messages, temperature: Math.min(1, Math.max(0, body.temperature ?? 0.65)), stream: false }),
      cache: "no-store", signal: AbortSignal.timeout(50000),
    });
    const data = await upstream.json().catch(() => null) as { choices?: Array<{ message?: { content?: unknown } }>; error?: { message?: string } } | null;
    if (!upstream.ok) return NextResponse.json({ error: data?.error?.message || `سرویس پاسخ ${upstream.status} داد.` }, { status: upstream.status >= 500 ? 502 : 400 });
    const content = data?.choices?.[0]?.message?.content;
    const answer = typeof content === "string" ? content : Array.isArray(content) ? content.map((p) => typeof p === "object" && p !== null && "text" in p ? String((p as { text: unknown }).text) : "").join("\n") : "";
    if (!answer.trim()) return NextResponse.json({ error: "پاسخ مدل خالی بود." }, { status: 502 });
    return NextResponse.json({ answer });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error && error.name === "TimeoutError" ? "ارتباط با سرویس طول کشید." : "ارتباط با سرویس برقرار نشد." }, { status: 502 });
  }
}