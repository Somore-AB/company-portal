import "server-only";
import type { User } from "@supabase/supabase-js";
import { mustChangePassword } from "@/lib/auth/routes";
import { requireHeadAdmin } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { AdminUserStatus } from "./labels";

// Roles and profiles are read with the caller's session (RLS). Login status lives
// only in Supabase Auth, so it is read with the secret key, after requireHeadAdmin().

export type AdminUser = {
  id: string;
  fullName: string;
  email: string;
  status: AdminUserStatus;
  isHeadAdmin: boolean;
  companyIds: string[];
  mfaEnabled: boolean;
  lastSignInAt: string | null;
};

type ProfileRow = { id: string; full_name: string; email: string; deactivated_at: string | null };

function toAdminUser(profile: ProfileRow, authUser: User | undefined, isHeadAdmin: boolean, companyIds: string[]): AdminUser {
  const status: AdminUserStatus = profile.deactivated_at
    ? "deactivated"
    : mustChangePassword(authUser)
      ? "temporary_password"
      : "active";
  return {
    id: profile.id,
    fullName: profile.full_name,
    email: profile.email,
    status,
    isHeadAdmin,
    companyIds,
    mfaEnabled: authUser?.factors?.some((f) => f.factor_type === "totp" && f.status === "verified") ?? false,
    lastSignInAt: authUser?.last_sign_in_at ?? null,
  };
}

const collator = new Intl.Collator("sv");

export async function listAdminUsers(): Promise<AdminUser[]> {
  await requireHeadAdmin();
  const supabase = await createClient();
  const adminClient = createAdminClient();

  const [profiles, heads, companyAdmins] = await Promise.all([
    supabase.from("profiles").select("id, full_name, email, deactivated_at"),
    supabase.from("head_admins").select("user_id"),
    supabase.from("company_admins").select("user_id, company_id"),
  ]);
  if (profiles.error) throw new Error(`Failed to list profiles: ${profiles.error.message}`);
  if (heads.error) throw new Error(`Failed to list head admins: ${heads.error.message}`);
  if (companyAdmins.error) throw new Error(`Failed to list company admins: ${companyAdmins.error.message}`);

  // listUsers() omits MFA factors, so each user is loaded individually. There are only a handful of admins.
  const authUsers = await Promise.all(
    profiles.data.map(async (profile) => {
      const { data, error } = await adminClient.auth.admin.getUserById(profile.id);
      if (error) throw new Error(`Failed to load auth user: ${error.message}`);
      return data.user;
    }),
  );

  const headIds = new Set(heads.data.map((row) => row.user_id));
  const authById = new Map(authUsers.map((user) => [user.id, user]));
  const companiesByUser = new Map<string, string[]>();
  for (const row of companyAdmins.data) {
    companiesByUser.set(row.user_id, [...(companiesByUser.get(row.user_id) ?? []), row.company_id]);
  }

  return profiles.data
    .map((profile) =>
      toAdminUser(profile, authById.get(profile.id), headIds.has(profile.id), companiesByUser.get(profile.id) ?? []),
    )
    .sort((a, b) => collator.compare(a.fullName || a.email, b.fullName || b.email));
}

export async function getAdminUser(userId: string): Promise<AdminUser | null> {
  await requireHeadAdmin();
  const supabase = await createClient();

  const [profile, head, companyAdmins] = await Promise.all([
    supabase.from("profiles").select("id, full_name, email, deactivated_at").eq("id", userId).maybeSingle(),
    supabase.from("head_admins").select("user_id").eq("user_id", userId).maybeSingle(),
    supabase.from("company_admins").select("company_id").eq("user_id", userId),
  ]);
  if (profile.error) throw new Error(`Failed to load profile: ${profile.error.message}`);
  if (head.error) throw new Error(`Failed to load head admin: ${head.error.message}`);
  if (companyAdmins.error) throw new Error(`Failed to load company admins: ${companyAdmins.error.message}`);
  if (!profile.data) return null;

  const { data: authUser, error } = await createAdminClient().auth.admin.getUserById(userId);
  if (error) throw new Error(`Failed to load auth user: ${error.message}`);

  return toAdminUser(
    profile.data,
    authUser.user,
    head.data !== null,
    companyAdmins.data.map((row) => row.company_id),
  );
}
