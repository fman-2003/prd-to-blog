import "server-only";
import { createServerClient } from "@supabase/ssr";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "./config";

// Acts as the signed-in user (RLS applies). Create one per request, never share it.
export async function createClient() {
  const cookieStore = await cookies();
  // Building the client starts a session check that reads Date.now(), so it
  // must happen at request time, never in a prerender.
  await io();

  return createServerClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Server Components can't set cookies. That's fine: proxy.ts refreshes the session.
        }
      },
    },
  });
}
