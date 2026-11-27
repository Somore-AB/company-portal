import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { isAal1Path, isPublicPath, mustChangePassword } from "@/lib/auth/routes";
import { buildCsp, createNonce } from "@/lib/csp";
import { getPublicEnv } from "@/lib/env";
import type { Database } from "@/types/database";

type CookieToSet = { name: string; value: string; options: CookieOptions };

// Refreshes the Supabase session, sets the per-request CSP, and redirects to the
// right auth step. Redirects are UX only: pages, actions and RLS check again.
export async function proxy(request: NextRequest) {
  const env = getPublicEnv();
  const cookiesToSet: CookieToSet[] = [];
  let cacheHeaders: Record<string, string> = {};

  const supabase = createServerClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookies, headers) {
          cookies.forEach(({ name, value }) => request.cookies.set(name, value));
          cookiesToSet.push(...cookies);
          cacheHeaders = { ...cacheHeaders, ...headers };
        },
      },
    },
  );

  const { data, error } = await supabase.auth.getClaims();
  if (error && isAuthRetryableFetchError(error)) {
    throw error;
  }
  const aal = data?.claims.aal;
  const { pathname } = request.nextUrl;

  let redirectTo: string | null = null;
  if (!data) {
    if (!isPublicPath(pathname)) redirectTo = "/login";
  } else if (aal !== "aal2") {
    if (!isPublicPath(pathname) && !isAal1Path(pathname)) redirectTo = "/mfa";
  } else if (mustChangePassword(data.claims)) {
    if (pathname !== "/set-password") redirectTo = "/set-password";
  } else if (pathname === "/login") {
    redirectTo = "/";
  }

  const nonce = createNonce();
  const csp = buildCsp({
    nonce,
    isDev: process.env.NODE_ENV === "development",
    supabaseUrl: env.NEXT_PUBLIC_SUPABASE_URL,
  });

  let response: NextResponse;
  if (redirectTo) {
    response = NextResponse.redirect(new URL(redirectTo, request.url));
  } else {
    // Built after getClaims so the forwarded cookie header includes refreshed tokens.
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set("x-nonce", nonce);
    requestHeaders.set("Content-Security-Policy", csp);
    response = NextResponse.next({ request: { headers: requestHeaders } });
  }

  cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
  // Responses that set auth cookies must never be cached, or a CDN could serve one user's session to another.
  Object.entries(cacheHeaders).forEach(([key, value]) => response.headers.set(key, value));
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
