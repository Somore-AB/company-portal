import "server-only";
import { createClient as createPlainClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { z } from "zod";
import { getPublicEnv } from "@/lib/env";

// "Byt konto": a second, fully signed-in (aal2) session kept for at most 12 hours so
// an admin can switch accounts without signing in again. Only its refresh token is
// stored, in an HttpOnly cookie that page scripts can't read. Switching restores it
// through Supabase, so two-step login is never skipped: the session already has it.

const COOKIE = "portal-parked-account";
export const PARKED_TTL_MS = 12 * 60 * 60 * 1000;

const parkedSchema = z.object({
  refreshToken: z.string().min(1).max(4096),
  userId: z.uuid(),
  label: z.string().max(200),
  expiresAt: z.number().int(),
});
export type ParkedAccount = z.infer<typeof parkedSchema>;

// The cookie can be edited by the browser's owner, so it is validated like any input.
// A forged refresh token is simply rejected by Supabase.
export async function readParkedAccount(): Promise<ParkedAccount | null> {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return null;
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return null;
  }
  const parsed = parkedSchema.safeParse(json);
  return parsed.success && parsed.data.expiresAt > Date.now() ? parsed.data : null;
}

export async function writeParkedAccount(account: ParkedAccount): Promise<void> {
  (await cookies()).set(COOKIE, JSON.stringify(account), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: Math.max(0, Math.floor((account.expiresAt - Date.now()) / 1000)),
  });
}

export async function clearParkedAccount(): Promise<void> {
  (await cookies()).delete(COOKIE);
}

// Removes the active session's cookies without revoking the session, so its parked
// refresh token keeps working.
export async function clearAuthCookies(): Promise<void> {
  const store = await cookies();
  for (const { name } of store.getAll()) {
    if (/^sb-.+-auth-token(\.\d+)?$/.test(name)) store.delete(name);
  }
}

// Ends the parked session at Supabase (on sign-out), so its refresh token stops working.
export async function revokeParkedAccount(account: ParkedAccount): Promise<void> {
  const env = getPublicEnv();
  const client = createPlainClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { data, error } = await client.auth.refreshSession({ refresh_token: account.refreshToken });
  if (error || !data.session) {
    // Already expired or revoked: nothing left to end.
    return;
  }
  const { error: signOutError } = await client.auth.signOut({ scope: "local" });
  if (signOutError) console.error("Revoking parked session failed", { code: signOutError.code, status: signOutError.status });
}
