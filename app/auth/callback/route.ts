import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

// The magic link lands here with a one-time ?code=. Swap it for a session cookie.
// Always redirects to fixed paths, never to a URL from the query (no open redirects).
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL("/", request.url));
    console.error("auth callback failed", error.message);
  }

  return NextResponse.redirect(new URL("/login?error=link", request.url));
}
