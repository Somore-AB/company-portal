"use server";

import { redirect } from "next/navigation";
import { mustChangePassword } from "@/lib/auth/routes";
import { getClaims } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { authErrorMessage } from "./errors";
import { setPasswordSchema } from "./schemas";

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut();
  if (error) {
    // The local session is cleared either way; log so failed revocations are visible.
    console.error("signOut failed", { code: error.code, status: error.status });
  }
  redirect("/login");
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
