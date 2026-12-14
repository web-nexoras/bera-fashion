import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { API_TIMEOUT_MS, AUTH_COOKIE, invalidateBackendCache, resolvedBackendUrl } from "@/lib/api/config";
import { toEnvelope } from "@/lib/api/server";
import { decodeSession, encodeSession, isStaffOrAdmin } from "@/lib/api/session";

export async function forwardAdminOrderBadgeRequest(request, method, backendSubPath) {
  const cookieStore = await cookies();
  const session = decodeSession(cookieStore.get(AUTH_COOKIE)?.value);

  if (!session || session.user?.isBlocked) {
    return NextResponse.json(
      { success: false, message: "Please sign in to continue.", data: null },
      { status: 401 },
    );
  }
  if (!isStaffOrAdmin(session.user)) {
    return NextResponse.json(
      { success: false, message: "Administrator access required.", data: null },
      { status: 403 },
    );
  }

  let envelope;
  let refreshedSession = null;

  const send = async (bearerToken) => {
    const targetUrl = await resolvedBackendUrl(backendSubPath);
    const res = await fetch(targetUrl, {
      method,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${bearerToken}`,
      },
      signal: AbortSignal.timeout(API_TIMEOUT_MS),
      cache: "no-store",
    });
    return await toEnvelope(res);
  };

  try {
    envelope = await send(session.accessToken);
    if (envelope.status === 401 && session.refreshToken) {
      const refreshUrl = await resolvedBackendUrl("auth/refresh-token");
      const refreshRes = await fetch(refreshUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken: session.refreshToken }),
        signal: AbortSignal.timeout(API_TIMEOUT_MS),
        cache: "no-store",
      });
      const refreshEnvelope = await toEnvelope(refreshRes);
      if (refreshEnvelope.success && refreshEnvelope.data?.accessToken) {
        refreshedSession = {
          ...session,
          accessToken: refreshEnvelope.data.accessToken,
          refreshToken: refreshEnvelope.data.refreshToken ?? session.refreshToken,
        };
        envelope = await send(refreshedSession.accessToken);
      }
    }
  } catch {
    invalidateBackendCache();
    envelope = {
      success: false,
      message: "Service is temporarily unavailable.",
      data: null,
      status: 503,
    };
  }

  const response = NextResponse.json(envelope, { status: envelope.status ?? 200 });
  if (refreshedSession) {
    try {
      const isSecure =
        request.headers.get("x-forwarded-proto") === "https" ||
        request.nextUrl?.protocol === "https:";
      response.cookies.set(AUTH_COOKIE, encodeSession(refreshedSession), {
        httpOnly: true,
        sameSite: "lax",
        secure: isSecure,
        path: "/",
        maxAge: 60 * 60 * 24 * 7,
      });
    } catch {
      // Keep response intact if re-encoding fails.
    }
  }
  return response;
}
