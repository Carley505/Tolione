import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import {
  PORTAL_LAST_ACTIVITY_COOKIE,
  PORTAL_PUBLIC_PATHS,
  isIdleSessionExpired,
  parseActivityTimestamp,
  resolvePortalIdleTimeoutMinutes,
} from "@/lib/auth/session-rules";

function copyCookies(source: NextResponse, target: NextResponse): NextResponse {
  for (const cookie of source.cookies.getAll()) {
    target.cookies.set(cookie);
  }
  return target;
}

export async function updatePortalSession(request: NextRequest): Promise<NextResponse> {
  let supabaseResponse = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();

  if (
    !url ||
    !publishableKey ||
    url.includes("your-project-ref") ||
    publishableKey.includes("your-supabase")
  ) {
    return supabaseResponse;
  }

  const supabase = createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        supabaseResponse = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          supabaseResponse.cookies.set(name, value, options);
        }
      },
    },
  });

  // Always call getClaims() so SSR cookies refresh cleanly on every request.
  const { data } = await supabase.auth.getClaims();
  const hasAuthenticatedUser = Boolean(data?.claims?.sub);
  const pathname = request.nextUrl.pathname;

  if (pathname.startsWith("/portal") && !PORTAL_PUBLIC_PATHS.has(pathname)) {
    if (!hasAuthenticatedUser) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/portal/login";
      loginUrl.searchParams.set("next", pathname);
      return copyCookies(supabaseResponse, NextResponse.redirect(loginUrl));
    }

    const lastActivityMs = parseActivityTimestamp(
      request.cookies.get(PORTAL_LAST_ACTIVITY_COOKIE)?.value
    );
    const nowMs = Date.now();

    if (isIdleSessionExpired(lastActivityMs, nowMs, resolvePortalIdleTimeoutMinutes())) {
      await supabase.auth.signOut();
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/portal/login";
      loginUrl.searchParams.set("reason", "idle_timeout");
      const redirectResponse = copyCookies(supabaseResponse, NextResponse.redirect(loginUrl));
      redirectResponse.cookies.delete({ name: PORTAL_LAST_ACTIVITY_COOKIE, path: "/" });
      return redirectResponse;
    }

    supabaseResponse.cookies.set(PORTAL_LAST_ACTIVITY_COOKIE, String(nowMs), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24,
    });
  } else if (
    pathname.startsWith("/api/portal") &&
    pathname !== "/api/portal/signout" &&
    pathname !== "/api/portal/audit" &&
    hasAuthenticatedUser
  ) {
    const lastActivityMs = parseActivityTimestamp(
      request.cookies.get(PORTAL_LAST_ACTIVITY_COOKIE)?.value
    );
    const nowMs = Date.now();
    if (isIdleSessionExpired(lastActivityMs, nowMs, resolvePortalIdleTimeoutMinutes())) {
      await supabase.auth.signOut();
      const expiredResponse = copyCookies(
        supabaseResponse,
        NextResponse.json(
          { error: "Session timed out due to inactivity." },
          { status: 401 }
        )
      );
      expiredResponse.cookies.delete({ name: PORTAL_LAST_ACTIVITY_COOKIE, path: "/" });
      return expiredResponse;
    }

    supabaseResponse.cookies.set(PORTAL_LAST_ACTIVITY_COOKIE, String(nowMs), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24,
    });
  }

  return supabaseResponse;
}
