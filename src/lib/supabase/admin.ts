import "server-only";
import { createClient } from "@supabase/supabase-js";
import { getPublicEnv, parseEnv, serverEnvSchema } from "@/lib/env";
import type { Database } from "@/types/database";

// Uses the secret key and bypasses RLS. Only call this after the server code
// has verified that the caller is a Head Admin.
export function createAdminClient() {
  const env = getPublicEnv();
  const { SUPABASE_SECRET_KEY } = parseEnv(serverEnvSchema, {
    SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY,
  });

  return createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
