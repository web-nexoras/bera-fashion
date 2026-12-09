import { NextResponse } from "next/server";
import { invalidateBackendCache, resolvedBackendUrl } from "@/lib/api/config";
import { toEnvelope } from "@/lib/api/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request) {
  const rawNext = request.nextUrl.searchParams.get("next") || "/account";
  const nextPath = rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/account";

  try {
    const providersUrl = await resolvedBackendUrl("auth/oauth/providers");
    const providerCheck = await fetch(providersUrl, { cache: "no-store" });
    const envelope = await toEnvelope(providerCheck);
    if (!envelope.success || !envelope.data?.google) {
      return NextResponse.redirect(
        new URL("/sign-in?oauth_error=google_not_configured", request.url)
      );
    }
  } catch {
    invalidateBackendCache();
    return NextResponse.redirect(
      new URL("/sign-in?oauth_error=service_unavailable", request.url)
    );
  }

  const target = new URL(await resolvedBackendUrl("auth/google"));
  if (target.hostname === "127.0.0.1" && request.nextUrl.hostname === "localhost") {
    target.hostname = "localhost";
  }
  target.searchParams.set("next", nextPath);
  target.searchParams.set("origin", request.nextUrl.origin);
  return NextResponse.redirect(target.toString());
}
