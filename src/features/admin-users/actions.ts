"use server";

import type { PostgrestError } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentAdmin, type CurrentAdmin } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { generateTemporaryPassword } from "@/lib/temp-password";
import { fullNameSchema, newAccountSchema, rolesSchema } from "./schemas";

// Every action verifies the caller itself; the secret key, which bypasses RLS,
// is only used after that check and only for Supabase Auth operations.
// Role and profile rows are written with the caller's session, so RLS and the
// database rules apply and the audit log records the caller as actor.

export type CreateAccountState = {
  status: "idle" | "success" | "error";
  message: string | null;
  values?: { email: string; fullName: string; role: string; companyIds: string[] };
  // Shown once to the Head Admin, who hands it over in person. Never logged or stored.
  temporaryPassword?: string;
};

export type ActionState = {
  status: "idle" | "success" | "error";
  message: string | null;
  temporaryPassword?: string;
};

const error = (message: string): ActionState => ({ status: "error", message });
const success = (message: string): ActionState => ({ status: "success", message });

async function headAdminOrNull(): Promise<CurrentAdmin | null> {
  const admin = await getCurrentAdmin();
  return admin.isHeadAdmin ? admin : null;
}

function writeErrorMessage(dbError: PostgrestError): string {
  if (dbError.code === "P0001" && dbError.message.includes("last Head Admin")) {
    return "Det måste finnas minst en huvudadministratör.";
  }
  if (dbError.code === "42501") return "Du saknar behörighet för den här ändringen.";
  if (dbError.code === "23503") return "Ett av de valda företagen finns inte.";
  console.error("Admin write failed", { code: dbError.code, message: dbError.message });
  return "Något gick fel. Försök igen.";
}

// Checks shared by actions that change another user's account.
async function authorizeTarget(userId: string): Promise<{ admin: CurrentAdmin } | { error: ActionState }> {
  const admin = await headAdminOrNull();
  if (!admin) return { error: error("Du saknar behörighet.") };
  if (!z.uuid().safeParse(userId).success) return { error: error("Ogiltig förfrågan.") };
  if (userId === admin.userId) return { error: error("Du kan inte ändra ditt eget konto.") };
  return { admin };
}

// Accounts are created with a temporary password instead of an emailed invite.
// must_change_password (server-only app_metadata) keeps all data from the account
// until the person has chosen their own password (see private.is_mfa_session).
export async function createAccount(_prev: CreateAccountState, formData: FormData): Promise<CreateAccountState> {
  const admin = await headAdminOrNull();
  if (!admin) return { status: "error", message: "Du saknar behörighet att skapa konton." };

  const values = {
    email: String(formData.get("email") ?? ""),
    fullName: String(formData.get("fullName") ?? ""),
    role: String(formData.get("role") ?? ""),
    companyIds: formData.getAll("companyIds").map(String),
  };
  const parsed = newAccountSchema.safeParse(values);
  if (!parsed.success) {
    return { status: "error", message: parsed.error.issues[0]?.message ?? "Ogiltiga uppgifter.", values };
  }
  const input = parsed.data;

  const temporaryPassword = generateTemporaryPassword();
  const adminClient = createAdminClient();
  const { data: created, error: createError } = await adminClient.auth.admin.createUser({
    email: input.email,
    password: temporaryPassword,
    email_confirm: true,
    user_metadata: { full_name: input.fullName },
    app_metadata: { must_change_password: true },
  });
  if (createError) {
    if (createError.code === "email_exists") {
      return { status: "error", message: "Det finns redan ett konto med den e-postadressen.", values };
    }
    console.error("createUser failed", { code: createError.code, status: createError.status });
    return { status: "error", message: "Kontot kunde inte skapas. Försök igen.", values };
  }
  const userId = created.user.id;

  const supabase = await createClient();
  const { error: roleError } =
    input.role === "head_admin"
      ? await supabase.from("head_admins").insert({ user_id: userId })
      : await supabase
          .from("company_admins")
          .insert(input.companyIds.map((companyId) => ({ user_id: userId, company_id: companyId })));

  if (roleError) {
    console.error("Granting role to new account failed", { code: roleError.code });
    // Don't leave an account without a role.
    const { error: deleteError } = await adminClient.auth.admin.deleteUser(userId);
    if (deleteError) {
      console.error("Removing new account after failed role grant failed", { userId, code: deleteError.code });
    }
    return { status: "error", message: "Rollen kunde inte tilldelas, så kontot togs bort igen. Försök igen.", values };
  }

  revalidatePath("/admin/users");
  return { status: "success", message: `Kontot för ${input.email} är skapat.`, temporaryPassword };
}

export async function updateRoles(userId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const target = await authorizeTarget(userId);
  if ("error" in target) return target.error;

  const parsed = rolesSchema.safeParse({
    headAdmin: formData.get("headAdmin") === "on",
    companyIds: formData.getAll("companyIds").map(String),
  });
  if (!parsed.success) return error(parsed.error.issues[0]?.message ?? "Ogiltiga uppgifter.");
  const wanted = parsed.data;

  const supabase = await createClient();
  const [profile, head, companies] = await Promise.all([
    supabase.from("profiles").select("deactivated_at").eq("id", userId).maybeSingle(),
    supabase.from("head_admins").select("user_id").eq("user_id", userId).maybeSingle(),
    supabase.from("company_admins").select("company_id").eq("user_id", userId),
  ]);
  if (profile.error) return error(writeErrorMessage(profile.error));
  if (head.error) return error(writeErrorMessage(head.error));
  if (companies.error) return error(writeErrorMessage(companies.error));
  if (!profile.data) return error("Användaren hittades inte.");

  const isHead = head.data !== null;
  const currentCompanies = new Set(companies.data.map((row) => row.company_id));
  const toAdd = wanted.companyIds.filter((id) => !currentCompanies.has(id));
  const toRemove = [...currentCompanies].filter((id) => !wanted.companyIds.includes(id));
  const granting = (wanted.headAdmin && !isHead) || toAdd.length > 0;
  if (granting && profile.data.deactivated_at) return error("Återaktivera kontot innan du ger behörigheter.");

  const steps: (() => PromiseLike<{ error: PostgrestError | null }>)[] = [];
  if (wanted.headAdmin && !isHead) steps.push(() => supabase.from("head_admins").insert({ user_id: userId }));
  if (toAdd.length > 0) {
    steps.push(() =>
      supabase.from("company_admins").insert(toAdd.map((companyId) => ({ user_id: userId, company_id: companyId }))),
    );
  }
  if (toRemove.length > 0) {
    steps.push(() => supabase.from("company_admins").delete().eq("user_id", userId).in("company_id", toRemove));
  }
  if (!wanted.headAdmin && isHead) steps.push(() => supabase.from("head_admins").delete().eq("user_id", userId));

  for (const step of steps) {
    const { error: stepError } = await step();
    if (stepError) {
      revalidatePath(`/admin/users/${userId}`);
      return error(writeErrorMessage(stepError));
    }
  }

  revalidatePath(`/admin/users/${userId}`);
  return success(steps.length === 0 ? "Inga ändringar." : "Behörigheterna har sparats.");
}

export async function renameUser(userId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const target = await authorizeTarget(userId);
  if ("error" in target) return target.error;

  const parsed = fullNameSchema.safeParse(String(formData.get("fullName") ?? ""));
  if (!parsed.success) return error(parsed.error.issues[0]?.message ?? "Ogiltigt namn.");

  const supabase = await createClient();
  const { data, error: updateError } = await supabase
    .from("profiles")
    .update({ full_name: parsed.data })
    .eq("id", userId)
    .select("id");
  if (updateError) return error(writeErrorMessage(updateError));
  if (data.length === 0) return error("Användaren hittades inte.");

  revalidatePath(`/admin/users/${userId}`);
  return success("Namnet har sparats.");
}

// Order matters: removing the roles is what ends data access (RLS checks them on
// every query), so it happens first. The ban then stops new logins and token
// refreshes. Each step is safe to repeat if a later one fails.
export async function deactivateUser(userId: string): Promise<ActionState> {
  const target = await authorizeTarget(userId);
  if ("error" in target) return target.error;

  const supabase = await createClient();
  const companies = await supabase.from("company_admins").delete().eq("user_id", userId);
  if (companies.error) return error(writeErrorMessage(companies.error));
  const head = await supabase.from("head_admins").delete().eq("user_id", userId);
  if (head.error) return error(writeErrorMessage(head.error));

  const { data, error: profileError } = await supabase
    .from("profiles")
    .update({ deactivated_at: new Date().toISOString() })
    .eq("id", userId)
    .select("id");
  if (profileError) return error(writeErrorMessage(profileError));
  if (data.length === 0) return error("Användaren hittades inte.");

  const { error: banError } = await createAdminClient().auth.admin.updateUserById(userId, {
    ban_duration: "876000h",
  });
  if (banError) {
    console.error("Banning deactivated user failed", { userId, code: banError.code });
    revalidatePath(`/admin/users/${userId}`);
    return error("Behörigheterna är borttagna, men inloggningen kunde inte spärras. Försök igen.");
  }

  revalidatePath(`/admin/users/${userId}`);
  return success("Kontot är avaktiverat.");
}

export async function reactivateUser(userId: string): Promise<ActionState> {
  const target = await authorizeTarget(userId);
  if ("error" in target) return target.error;

  const { error: unbanError } = await createAdminClient().auth.admin.updateUserById(userId, { ban_duration: "none" });
  if (unbanError) {
    console.error("Unbanning user failed", { userId, code: unbanError.code });
    return error("Kontot kunde inte återaktiveras. Försök igen.");
  }

  const supabase = await createClient();
  const { error: profileError } = await supabase.from("profiles").update({ deactivated_at: null }).eq("id", userId);
  if (profileError) return error(writeErrorMessage(profileError));

  revalidatePath(`/admin/users/${userId}`);
  return success("Kontot är återaktiverat. Ge behörigheter nedan.");
}

// A new temporary password for someone who forgot theirs. They must choose their own
// at the next login; until then the database gives their sessions no data.
export async function setTemporaryPassword(userId: string): Promise<ActionState> {
  const target = await authorizeTarget(userId);
  if ("error" in target) return target.error;

  const temporaryPassword = generateTemporaryPassword();
  const { error: updateError } = await createAdminClient().auth.admin.updateUserById(userId, {
    password: temporaryPassword,
    app_metadata: { must_change_password: true },
  });
  if (updateError) {
    console.error("Setting temporary password failed", { userId, code: updateError.code });
    return error("Lösenordet kunde inte ändras. Försök igen.");
  }

  revalidatePath(`/admin/users/${userId}`);
  return { status: "success", message: "Nytt tillfälligt lösenord:", temporaryPassword };
}

// For a lost phone: removes all two-step login methods and sets a new temporary
// password, so only the person who receives that password in person can set up
// two-step login again (not someone who only knows their old password).
export async function resetTwoStepLogin(userId: string): Promise<ActionState> {
  const target = await authorizeTarget(userId);
  if ("error" in target) return target.error;

  const adminClient = createAdminClient();
  const temporaryPassword = generateTemporaryPassword();
  const { error: passwordError } = await adminClient.auth.admin.updateUserById(userId, {
    password: temporaryPassword,
    app_metadata: { must_change_password: true },
  });
  if (passwordError) {
    console.error("Setting temporary password before MFA reset failed", { userId, code: passwordError.code });
    return error("Tvåstegsverifieringen kunde inte återställas. Försök igen.");
  }

  const { data, error: listError } = await adminClient.auth.admin.mfa.listFactors({ userId });
  if (listError) {
    console.error("Listing MFA factors failed", { userId, code: listError.code });
    return error("Tvåstegsverifieringen kunde inte återställas. Försök igen.");
  }
  for (const factor of data.factors) {
    const { error: deleteError } = await adminClient.auth.admin.mfa.deleteFactor({ id: factor.id, userId });
    if (deleteError) {
      console.error("Deleting MFA factor failed", { userId, code: deleteError.code });
      return error("Tvåstegsverifieringen kunde inte återställas helt. Försök igen.");
    }
  }

  revalidatePath(`/admin/users/${userId}`);
  return {
    status: "success",
    message: "Tvåstegsverifieringen är borttagen. Personen loggar in med det här tillfälliga lösenordet och ställer in den igen:",
    temporaryPassword,
  };
}
