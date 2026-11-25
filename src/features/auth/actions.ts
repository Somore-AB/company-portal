"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut();
  if (error) {
    // The local session is cleared either way; log so failed revocations are visible.
    console.error("signOut failed", { code: error.code, status: error.status });
  }
  redirect("/login");
}
