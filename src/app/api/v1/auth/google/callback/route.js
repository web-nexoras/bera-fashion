import { NextResponse } from "next/server";
import { invalidateBackendCache, resolvedBackendUrl } from "@/lib/api/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request) {
  const search = request.nextUrl.search || "";
  try {
    const backendCallbackUrl = await resolvedBackendUrl(`auth/google/callback${search}`);
    const response = await fetch(backendCallbackUrl, {
      method: "GET",
      redirect: "manual",
      cache: "no-store",
    });

    const location = response.headers.get("location");
    if (location) {
      try {
        const parsed = new URL(location, request.url);
        const safeRelative = `${parsed.pathname}${parsed.search}`;
        return NextResponse.redirect(new URL(safeRelative, request.url));
      } catch {
        return NextResponse.redirect(new URL(location, request.url));
      }
    }

    if (!response.ok) {
      return NextResponse.redirect(new URL("/sign-in?oauth_error=oauth_failed", request.url));
    }
  } catch {
    invalidateBackendCache();
  }

  return NextResponse.redirect(new URL("/sign-in?oauth_error=service_unavailable", request.url));
}
