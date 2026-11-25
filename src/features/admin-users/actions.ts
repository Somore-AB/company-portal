"use server";

import { getCurrentAdmin } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { inviteSchema } from "./schemas";

export type InviteState = {
  status: "idle" | "success" | "error";
  message: string | null;
  values?: { email: string; fullName: string; role: string; companyIds: string[] };
};

export async function inviteAdmin(_prev: InviteState, formData: FormData): Promise<InviteState> {
  // Verify the caller before touching the secret key, which bypasses RLS.
  const admin = await getCurrentAdmin();
  if (!admin.isHeadAdmin) {
    return { status: "error", message: "Du saknar behörighet att bjuda in användare." };
  }

  const values = {
    email: String(formData.get("email") ?? ""),
    fullName: String(formData.get("fullName") ?? ""),
    role: String(formData.get("role") ?? ""),
    companyIds: formData.getAll("companyIds").map(String),
  };
  const parsed = inviteSchema.safeParse(values);
  if (!parsed.success) {
    return { status: "error", message: parsed.error.issues[0]?.message ?? "Ogiltiga uppgifter.", values };
  }
  const input = parsed.data;

  const adminClient = createAdminClient();
  const { data: invite, error: inviteError } = await adminClient.auth.admin.inviteUserByEmail(input.email, {
    data: { full_name: input.fullName },
  });
  if (inviteError) {
    if (inviteError.code === "email_exists") {
      return { status: "error", message: "Det finns redan ett konto med den e-postadressen.", values };
    }
    if (inviteError.status === 429) {
      return { status: "error", message: "För många inbjudningar just nu. Försök igen senare.", values };
    }
    console.error("inviteUserByEmail failed", { code: inviteError.code, status: inviteError.status });
    return { status: "error", message: "Inbjudan kunde inte skickas. Försök igen.", values };
  }
  const userId = invite.user.id;

  // Role rows are written with the caller's own session, so RLS checks the
  // Head Admin again and the audit log records who granted the role.
  const supabase = await createClient();
  const { error: roleError } =
    input.role === "head_admin"
      ? await supabase.from("head_admins").insert({ user_id: userId })
      : await supabase
          .from("company_admins")
          .insert(input.companyIds.map((companyId) => ({ user_id: userId, company_id: companyId })));

  if (roleError) {
    console.error("Granting role to invited user failed", { code: roleError.code });
    // Don't leave an account without a role; this also invalidates the emailed link.
    const { error: deleteError } = await adminClient.auth.admin.deleteUser(userId);
    if (deleteError) {
      console.error("Removing invited user after failed role grant failed", { userId, code: deleteError.code });
    }
    return { status: "error", message: "Rollen kunde inte tilldelas, så inbjudan har dragits tillbaka. Försök igen.", values };
  }

  return { status: "success", message: `En inbjudan har skickats till ${input.email}.` };
}
