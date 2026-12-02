"use server";

import type { JwtPayload } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { mustChangePassword } from "@/lib/auth/routes";
import { getClaims } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { authErrorMessage } from "./errors";
import {
  clearAuthCookies,
  clearParkedAccount,
  PARKED_TTL_MS,
  type ParkedAccount,
  readParkedAccount,
  revokeParkedAccount,
  writeParkedAccount,
} from "./parked-account";
import { setPasswordSchema } from "./schemas";

export async function signOut(): Promise<void> {
  // Signing out ends a parked "Byt konto" session too, so nothing stays signed in.
  const parked = await readParkedAccount();
  if (parked) {
    await revokeParkedAccount(parked);
    await clearParkedAccount();
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signOut();
  if (error) {
    // The local session is cleared either way; log so failed revocations are visible.
    console.error("signOut failed", { code: error.code, status: error.status });
  }
  redirect("/login");
}

function accountLabel(claims: JwtPayload): string {
  const fullName = claims.user_metadata?.full_name;
  const name = typeof fullName === "string" && fullName.trim() ? fullName.trim() : (claims.email ?? "");
  return name.slice(0, 200);
}

// "Byt konto": keeps the current (two-step verified) session for 12 hours and opens
// the login page for a second account. Only one account is kept at a time.
export async function startAccountSwitch(): Promise<void> {
  const claims = await getClaims();
  if (!claims) redirect("/login");
  if (claims.aal !== "aal2") redirect("/mfa");
  if (await readParkedAccount()) redirect("/");

  const supabase = await createClient();
  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session) redirect("/login");

  await writeParkedAccount({
    refreshToken: data.session.refresh_token,
    userId: claims.sub,
    label: accountLabel(claims),
    expiresAt: Date.now() + PARKED_TTL_MS,
  });
  // Not signOut(): that would revoke the session we just kept.
  await clearAuthCookies();
  redirect("/login");
}

// Switches to the kept account and keeps the current one in its place, until the
// original 12 hours are up. Works from the login and two-step pages as well.
export async function switchAccount(): Promise<void> {
  const parked = await readParkedAccount();
  if (!parked) {
    await clearParkedAccount();
    redirect("/");
  }

  const supabase = await createClient();
  const claims = await getClaims();
  let keep: ParkedAccount | null = null;
  // Only a fully signed-in session is kept; one stopped at the two-step page is dropped.
  if (claims && claims.aal === "aal2" && claims.sub !== parked.userId) {
    const { data } = await supabase.auth.getSession();
    if (data.session) {
      keep = { refreshToken: data.session.refresh_token, userId: claims.sub, label: accountLabel(claims), expiresAt: parked.expiresAt };
    }
  }

  // Writes the restored session's cookies over the current ones.
  const { data, error } = await supabase.auth.refreshSession({ refresh_token: parked.refreshToken });
  if (error || !data.session || data.session.user.id !== parked.userId) {
    console.error("Switching account failed", { code: error?.code, status: error?.status });
    await clearParkedAccount();
    redirect("/login?switch=expired");
  }

  if (keep) await writeParkedAccount(keep);
  else await clearParkedAccount();
  redirect("/");
}

export type PasswordState = { status: "idle" | "error"; message: string | null };

// Changes the signed-in user's own password. After a temporary password (set by a
// Head Admin), this also clears the must_change_password flag, which until then
// keeps the database from returning any data to the session.
export async function changeOwnPassword(_prev: PasswordState, formData: FormData): Promise<PasswordState> {
  const claims = await getClaims();
  if (!claims) redirect("/login");
  // Two-step login must be verified in this session before the password can change.
  if (claims.aal !== "aal2") redirect("/mfa?next=/set-password");

  const parsed = setPasswordSchema.safeParse({
    password: String(formData.get("password") ?? ""),
    confirmPassword: String(formData.get("confirmPassword") ?? ""),
  });
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? null };

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { status: "error", message: authErrorMessage(error) };

  if (mustChangePassword(claims)) {
    // The secret key only touches the caller's own flag, after their session has just
    // proven who they are by changing the password.
    const { error: flagError } = await createAdminClient().auth.admin.updateUserById(claims.sub, {
      app_metadata: { must_change_password: false },
    });
    if (flagError) {
      console.error("Clearing must_change_password failed", { code: flagError.code });
      return { status: "error", message: "Lösenordet är bytt, men något gick fel. Logga ut och logga in igen." };
    }
    // A fresh token carries the cleared flag, so the database grants access again.
    const { error: refreshError } = await supabase.auth.refreshSession();
    if (refreshError) console.error("Refreshing session after password change failed", { code: refreshError.code });
  }

  redirect("/");
}
