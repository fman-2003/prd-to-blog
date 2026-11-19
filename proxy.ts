import type { NextRequest } from "next/server";
import { redirectWithSession, updateSession } from "@/lib/supabase/proxy";

// Pages anyone can open without signing in.
const PUBLIC_PATHS = ["/login", "/auth/"];

export async function proxy(request: NextRequest) {
  const { response, isSignedIn } = await updateSession(request);
  const { pathname } = request.nextUrl;
  const isPublic = PUBLIC_PATHS.some((path) => pathname.startsWith(path));

  // A quick redirect for a nicer experience. Real checks happen in lib/auth.ts.
  if (!isSignedIn && !isPublic) {
    return redirectWithSession(new URL("/login", request.url), response);
  }
  if (isSignedIn && pathname === "/login") {
    return redirectWithSession(new URL("/", request.url), response);
  }
  return response;
}

export const config = {
  // Skip static files and images.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
