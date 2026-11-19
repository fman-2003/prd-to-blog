import "server-only";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "./config";

// Uses the secret key, which bypasses Row Level Security.
// Only for pipeline writes. Never pass it ids from a user without checking ownership.
export function createAdminClient() {
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!secretKey)
    throw new Error("Missing environment variable SUPABASE_SECRET_KEY");

  return createClient(SUPABASE_URL, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
