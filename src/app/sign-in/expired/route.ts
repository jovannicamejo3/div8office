import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/auth/cookie";

// requireSession() sends here when the cookie is validly signed but the session
// or key was revoked or expired in Supabase. Server Components can't change
// cookies, so this route clears it, then shows the sign-in screen.
export function GET(request: NextRequest) {
  const response = NextResponse.redirect(new URL("/sign-in", request.url));
  response.cookies.delete(SESSION_COOKIE);
  return response;
}
