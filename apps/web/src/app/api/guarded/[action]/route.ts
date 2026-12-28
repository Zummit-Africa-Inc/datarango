import { NextResponse, type NextRequest } from "next/server";

import { TURNSTILE_FAILED, type TurnstileAction } from "@/lib/turnstile";
import { verifyTurnstile } from "@/lib/turnstile-server";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080";
const TUNNEL_HEADERS = { "ngrok-skip-browser-warning": "1" };

/**
 * Signed-out forms a bot would abuse. The browser posts here with its
 * Turnstile token; once Cloudflare accepts it the request goes on to the
 * gateway unchanged, with WEB_FORMS_KEY: the gateway refuses these forms without
 * it, so posting there directly does not get around the check. None of these
 * endpoints sets cookies, so proxying loses nothing.
 */
const UPSTREAM: Record<string, { path: string; action: TurnstileAction }> = {
  register: { path: "/auth/register", action: "signup" },
  "forgot-password": { path: "/auth/password/forgot", action: "forgot-password" },
  "creator-application": { path: "/creator-applications", action: "creator-application" },
};

/** Shared with the gateway only. Unset where the gateway has none either. */
const formsKey = (): Record<string, string> => {
  const key = process.env.WEB_FORMS_KEY?.trim();
  return key ? { "X-Web-Forms-Key": key } : {};
};

const clientIp = (request: NextRequest) =>
  request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip");

export const POST = async (
  request: NextRequest,
  { params }: { params: Promise<{ action: string }> },
) => {
  const target = UPSTREAM[(await params).action];
  if (!target) return NextResponse.json({ title: "Not found" }, { status: 404 });

  const payload = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!payload) return NextResponse.json({ title: "Bad request" }, { status: 400 });

  const { turnstileToken, ...body } = payload;
  const verdict = await verifyTurnstile(turnstileToken, target.action, clientIp(request));
  if (!verdict.ok) {
    return NextResponse.json(
      { type: TURNSTILE_FAILED, title: "Security check failed", errors: verdict.codes },
      { status: 403 },
    );
  }

  const upstream = await fetch(`${API_URL}${target.path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...TUNNEL_HEADERS, ...formsKey() },
    body: JSON.stringify(body),
    cache: "no-store",
  }).catch(() => null);
  if (!upstream) return NextResponse.json({ title: "Bad gateway" }, { status: 502 });

  return new NextResponse(upstream.status === 204 ? null : await upstream.text(), {
    status: upstream.status,
    headers: { "Content-Type": upstream.headers.get("Content-Type") ?? "application/json" },
  });
};
