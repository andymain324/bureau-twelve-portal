import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseKey, supabaseUrl } from "./env";

// /api/cron is protected by its own secret (CRON_SECRET), not a login.
// The web app manifest must load before sign-in so "Add to Home Screen" works from the login page.
const PUBLIC_PATHS = ["/login", "/auth", "/api/cron/", "/manifest.webmanifest"];

const SEEN_COOKIE = "b12_seen";

/** Refreshes the login session on every request and sends logged-out visitors to /login. */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(supabaseUrl(), supabaseKey(), {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers ?? {}).forEach(([k, v]) => response.headers.set(k, v));
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  const loggedIn = Boolean(data?.claims?.sub);
  const path = request.nextUrl.pathname;

  if (!loggedIn && !PUBLIC_PATHS.some((p) => path.startsWith(p))) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }

  // Two-step sign-in: someone who has it on but hasn't entered their code yet can only reach
  // the code page (the database refuses their requests anyway until they do).
  if (loggedIn && !path.startsWith("/auth/verify") && !path.startsWith("/api/cron/") && !path.startsWith("/manifest")) {
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal?.nextLevel === "aal2" && aal.currentLevel !== "aal2") {
      const url = request.nextUrl.clone();
      url.pathname = "/auth/verify";
      url.search = "";
      return NextResponse.redirect(url);
    }
  }

  // "Last seen" for Andy's client list: recorded at most every 10 minutes per browser
  // (a short-lived cookie skips the database call in between).
  if (loggedIn && !request.cookies.has(SEEN_COOKIE)) {
    await supabase.rpc("touch_last_seen");
    response.cookies.set(SEEN_COOKIE, "1", { maxAge: 600, httpOnly: true, sameSite: "lax", secure: request.nextUrl.protocol === "https:", path: "/" });
  }
  return response;
}
