import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { API_TIMEOUT_MS, AUTH_COOKIE, SESSION_ID_COOKIE, invalidateBackendCache, resolvedBackendUrl } from "@/lib/api/config";
import { decodeSession, encodeSession } from "@/lib/api/session";
import { toEnvelope } from "@/lib/api/server";
import { normalizeUserRole } from "@/lib/roles";
import {
  firstIssue,
  forgotPasswordSchema,
  loginSchema,
  otpSchema,
  registerSchema,
} from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isSecureRequest(request) {
  return (
    request.headers.get("x-forwarded-proto") === "https" ||
    request.nextUrl?.protocol === "https:"
  );
}

const cookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: false,
  path: "/",
  maxAge: 60 * 60 * 24 * 7,
};

function publicSession(payload) {
  return { user: payload.user, isAuthenticated: true };
}

async function callBackend(pathname, method, body, token, visitorId = "") {
  const fullPath = pathname.startsWith("auth/") ? pathname : `auth/${pathname}`;
  try {
    const targetUrl = await resolvedBackendUrl(fullPath);
    const response = await fetch(targetUrl, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(visitorId ? { "X-Visitor-Id": visitorId } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(API_TIMEOUT_MS),
      cache: "no-store",
    });
    return await toEnvelope(response);
  } catch {
    invalidateBackendCache();
    return {
      success: false,
      message: "Authentication service is temporarily unavailable.",
      data: null,
      status: 503,
    };
  }
}

export async function GET(request, context) {
  const { path } = await context.params;
  const pathname = path.join("/");

  if (pathname === "session") {
    const cookieStore = await cookies();
    const session = decodeSession(cookieStore.get(AUTH_COOKIE)?.value);
    if (!session) {
      return NextResponse.json({ success: true, data: { user: null, isAuthenticated: false } });
    }
    try {
      const targetUrl = await resolvedBackendUrl("users/profile");
      const profileRes = await fetch(targetUrl, {
        method: "GET",
        headers: { Authorization: `Bearer ${session.accessToken}` },
        signal: AbortSignal.timeout(API_TIMEOUT_MS),
        cache: "no-store",
      });
      const profileEnv = await toEnvelope(profileRes);
      const freshUser = profileEnv?.data?.user || profileEnv?.data;
      if (profileEnv.success && freshUser?._id) {
        if (freshUser.isBlocked) {
          const blockedRes = NextResponse.json({ success: true, data: { user: null, isAuthenticated: false } });
          blockedRes.cookies.delete(AUTH_COOKIE);
          return blockedRes;
        }
        const nextSession = {
          ...session,
          user: { ...session.user, ...freshUser },
        };
        const res = NextResponse.json({ success: true, data: publicSession(nextSession) });
        if (
          nextSession.user.role !== session.user?.role ||
          nextSession.user.name !== session.user?.name ||
          nextSession.user.avatar !== session.user?.avatar
        ) {
          res.cookies.set(AUTH_COOKIE, encodeSession(nextSession), {
            ...cookieOptions,
            secure: isSecureRequest(request),
          });
        }
        return res;
      }
    } catch {
      // Fall back to verified signed cookie when backend is briefly unreachable.
    }
    return NextResponse.json({ success: true, data: publicSession(session) });
  }

  if (pathname === "oauth/providers") {
    const envelope = await callBackend("oauth/providers", "GET");
    return NextResponse.json(
      envelope.success
        ? envelope
        : { success: true, data: { google: false } },
      { status: 200 },
    );
  }

  if (/^verify-email\/[^/]+$/.test(pathname)) {
    const envelope = await callBackend(pathname, "GET");
    return NextResponse.json(envelope, { status: envelope.status ?? (envelope.success ? 200 : 400) });
  }

  return NextResponse.json(
    { success: false, message: "Authentication endpoint not found.", data: null },
    { status: 404 },
  );
}

export async function POST(request, context) {
  const { path } = await context.params;
  const pathname = path.join("/");

  const allowedPath =
    ["login", "register", "verify-otp", "resend-otp", "resend-verification", "forgot-password", "logout"].includes(pathname) ||
    /^reset-password\/[^/]+$/.test(pathname) ||
    /^verify-email\/[^/]+$/.test(pathname);

  if (!allowedPath) {
    return NextResponse.json(
      { success: false, message: "Authentication endpoint not found.", data: null },
      { status: 404 },
    );
  }

  const body = await request.json().catch(() => ({}));
  const cookieStore = await cookies();
  const existingSession = decodeSession(cookieStore.get(AUTH_COOKIE)?.value);

  const invalid = (message) =>
    NextResponse.json({ success: false, message, data: null, status: 400 }, { status: 400 });

  let outgoing = body;
  let backendPath = pathname;
  let backendMethod = "POST";

  if (pathname === "login") {
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) return invalid(firstIssue(parsed.error));
    outgoing = { email: parsed.data.email, password: parsed.data.password };
  } else if (pathname === "register") {
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) return invalid(firstIssue(parsed.error));
    outgoing = {
      name: parsed.data.name,
      email: parsed.data.email,
      phone: parsed.data.phone,
      password: parsed.data.password,
    };
  } else if (pathname === "verify-otp") {
    const parsed = otpSchema.safeParse(body);
    if (!parsed.success) return invalid(firstIssue(parsed.error));
    outgoing = { email: parsed.data.email, otp: parsed.data.otp };
  } else if (pathname === "forgot-password" || pathname === "resend-otp" || pathname === "resend-verification") {
    const parsed = forgotPasswordSchema.safeParse(body);
    if (!parsed.success) return invalid(firstIssue(parsed.error));
    outgoing = { email: parsed.data.email };
    if (pathname === "resend-otp") backendPath = "resend-verification";
  } else if (/^verify-email\/[^/]+$/.test(pathname)) {
    backendMethod = "GET";
    outgoing = undefined;
  }

  if (pathname === "logout") {
    if (existingSession?.accessToken) {
      await callBackend(
        "logout",
        "POST",
        existingSession.refreshToken ? { refreshToken: existingSession.refreshToken } : {},
        existingSession.accessToken,
      ).catch(() => null);
    }
    const response = NextResponse.json({ success: true, message: "Logged out successfully" });
    response.cookies.delete(AUTH_COOKIE);
    response.cookies.delete(SESSION_ID_COOKIE);
    return response;
  }

  const envelope = await callBackend(
    backendPath,
    backendMethod,
    outgoing,
    existingSession?.accessToken,
    request.headers.get("x-visitor-id") || "",
  );
  if (!envelope.success) {
    return NextResponse.json(envelope, { status: envelope.status ?? 401 });
  }

  if ((pathname === "login" || pathname === "register") && envelope.data) {
    const data = envelope.data;
    if (data.user && data.accessToken) {
      const session = {
        user: normalizeUserRole(data.user),
        accessToken: data.accessToken,
        ...(data.refreshToken ? { refreshToken: data.refreshToken } : {}),
      };
      const response = NextResponse.json({
        success: true,
        message: envelope.message,
        data: publicSession(session),
      });
      try {
        response.cookies.set(AUTH_COOKIE, encodeSession(session), {
          ...cookieOptions,
          secure: isSecureRequest(request),
        });
      } catch {
        return NextResponse.json(
          { success: false, message: "Secure sign-in is temporarily unavailable.", data: null },
          { status: 503 },
        );
      }
      return response;
    }
  }

  return NextResponse.json(envelope, { status: envelope.status ?? 200 });
}
