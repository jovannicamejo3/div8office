import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySessionCookie } from "@/lib/auth/cookie";

// Private portal: every page and API route needs a valid session cookie.
// Only the sign-in page and the files a browser or installed app fetches
// before sign-in are open (see the matcher). Server code re-checks the
// session in Supabase (requireSession), so this is the first gate, not the only one.
const PUBLIC_PATHS = ["/sign-in"];
// Sign-off links for GCs and clients: the unguessable token is the access,
// and each page and route checks it. The schedule route checks CRON_SECRET.
const PUBLIC_PREFIXES = ["/s/", "/v/", "/api/signoffs/open/", "/api/cron/"];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  // Clears a revoked or expired session's cookie (see src/app/sign-in/expired).
  if (pathname === "/sign-in/expired") return NextResponse.next();
  const signedIn = verifySessionCookie(request.cookies.get(SESSION_COOKIE)?.value) !== null;

  // The sign-in page itself sends people who are already signed in to the
  // dashboard (it checks the session in Supabase). Redirecting it here would
  // also redirect Next's background prefetch of the page, which breaks.
  if (PUBLIC_PATHS.includes(pathname)) return NextResponse.next();
  if (PUBLIC_PREFIXES.some((p) => pathname.startsWith(p))) return NextResponse.next();

  if (signedIn) return NextResponse.next();

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }
  const url = new URL("/sign-in", request.url);
  if (pathname !== "/") url.searchParams.set("next", pathname);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: [
    // Everything except Next internals and the public files a phone needs
    // before sign-in (manifest, service worker, offline page, icons, logos, robots).
    "/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|offline.html|robots.txt|icons/|brand/).*)",
  ],
};
