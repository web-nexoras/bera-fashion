import { NextResponse } from "next/server";
import { AUTH_COOKIE, invalidateBackendCache, resolvedBackendUrl } from "@/lib/api/config";
import { toEnvelope } from "@/lib/api/server";
import { encodeSession } from "@/lib/api/session";
import { normalizeUserRole } from "@/lib/roles";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request) {
  const code = request.nextUrl.searchParams.get("code");
  const rawNext = request.nextUrl.searchParams.get("next") || "/account";
  const nextPath = rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/account";

  if (!code) {
    return NextResponse.redirect(new URL("/sign-in?oauth_error=missing_code", request.url));
  }

  let envelope;
  try {
    const exchangeUrl = await resolvedBackendUrl("auth/oauth/exchange");
    const response = await fetch(exchangeUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
      cache: "no-store",
    });
    envelope = await toEnvelope(response);
  } catch {
    invalidateBackendCache();
    return NextResponse.redirect(new URL("/sign-in?oauth_error=exchange_failed", request.url));
  }

  const data = envelope?.data;
  if (!envelope?.success || !data?.user || !data?.accessToken) {
    const message = encodeURIComponent(envelope?.message || "oauth_failed");
    return NextResponse.redirect(new URL(`/sign-in?oauth_error=${message}`, request.url));
  }

  const session = {
    user: normalizeUserRole(data.user),
    accessToken: data.accessToken,
    ...(data.refreshToken ? { refreshToken: data.refreshToken } : {}),
  };

  const destination =
    nextPath !== "/account"
      ? nextPath
      : session.user.role === "admin"
        ? "/admin"
        : "/account";

  const response = NextResponse.redirect(new URL(destination, request.url));
  response.cookies.set(AUTH_COOKIE, encodeSession(session), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return response;
}
