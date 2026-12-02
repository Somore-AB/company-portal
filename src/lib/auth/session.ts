import "server-only";
import { isAuthRetryableFetchError, type JwtPayload } from "@supabase/supabase-js";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { mustChangePassword } from "@/lib/auth/routes";
import { createClient } from "@/lib/supabase/server";

// Verified JWT claims for this request, or null when signed out. Never use
// user_metadata for permissions: users can edit it.
export const getClaims = cache(async (): Promise<JwtPayload | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  // An outage must surface as an error, not look like a signed-out user.
  if (error && isAuthRetryableFetchError(error)) throw error;
  return data?.claims ?? null;
});

export async function requireSession(): Promise<JwtPayload> {
  const claims = await getClaims();
  if (!claims) redirect("/login");
  return claims;
}

export async function requireMfaSession(): Promise<JwtPayload> {
  const claims = await requireSession();
  if (claims.aal !== "aal2") redirect("/mfa");
  if (mustChangePassword(claims)) redirect("/set-password");
  return claims;
}

export type CurrentAdmin = {
  userId: string;
  fullName: string;
  email: string;
  isHeadAdmin: boolean;
  companyIds: string[];
};

// Role rows are read through RLS with the user's own session. UI decisions only;
// the database decides what each query may return or change.
export const getCurrentAdmin = cache(async (): Promise<CurrentAdmin> => {
  const claims = await requireMfaSession();
  const supabase = await createClient();

  const [profile, headAdmin, companyAdmins] = await Promise.all([
    supabase.from("profiles").select("full_name, email").eq("id", claims.sub).maybeSingle(),
    supabase.from("head_admins").select("user_id").eq("user_id", claims.sub).maybeSingle(),
    supabase.from("company_admins").select("company_id").eq("user_id", claims.sub),
  ]);
  for (const result of [profile, headAdmin, companyAdmins]) {
    if (result.error) throw new Error(`Failed to load admin roles: ${result.error.message}`);
  }

  return {
    userId: claims.sub,
    fullName: profile.data?.full_name ?? "",
    email: profile.data?.email ?? "",
    isHeadAdmin: headAdmin.data !== null,
    companyIds: (companyAdmins.data ?? []).map((row) => row.company_id),
  };
});

export function hasAnyRole(admin: CurrentAdmin): boolean {
  return admin.isHeadAdmin || admin.companyIds.length > 0;
}

// A Company Admin with a single company goes straight to it; everyone else starts
// at the company chooser. Navigation only: RLS decides what each page can load.
export function homePath(admin: CurrentAdmin): string {
  const [only] = admin.companyIds;
  return !admin.isHeadAdmin && admin.companyIds.length === 1 && only ? `/${only}` : "/";
}

// For pages and queries. Server actions return an error message instead of a 404.
export async function requireHeadAdmin(): Promise<CurrentAdmin> {
  const admin = await getCurrentAdmin();
  if (!admin.isHeadAdmin) notFound();
  return admin;
}
