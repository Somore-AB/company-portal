import "server-only";
import { requireHeadAdmin } from "@/lib/auth/session";
import { nextDay, stockholmDayStart } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { AuditQuery } from "./schemas";

export const AUDIT_PAGE_SIZE = 50;

export type AuditEntry = {
  id: string;
  createdAt: string;
  action: string;
  tableName: string;
  recordId: string | null;
  companyId: string | null;
  actorId: string | null;
  actorName: string | null;
  oldData: unknown;
  newData: unknown;
};

// RLS lets only Head Admins read audit_log; requireHeadAdmin gives non-admins a 404 instead of an empty page.
export async function listAuditEntries(
  query: AuditQuery,
): Promise<{ rows: AuditEntry[]; total: number; outOfRange: boolean }> {
  await requireHeadAdmin();
  const supabase = await createClient();

  let builder = supabase.from("audit_log").select("*", { count: "exact" });
  if (query.company) builder = builder.eq("company_id", query.company);
  if (query.table) builder = builder.eq("table_name", query.table);
  if (query.action) builder = builder.eq("action", query.action);
  if (query.from) builder = builder.gte("created_at", stockholmDayStart(query.from));
  if (query.to) builder = builder.lt("created_at", stockholmDayStart(nextDay(query.to)));

  const from = (query.page - 1) * AUDIT_PAGE_SIZE;
  const { data, count, error } = await builder
    .order("created_at", { ascending: false })
    .order("id")
    .range(from, from + AUDIT_PAGE_SIZE - 1);
  if (error?.code === "PGRST103") return { rows: [], total: 0, outOfRange: true };
  if (error) throw new Error(`Failed to list audit log: ${error.message}`);

  // actor_id has no foreign key (audit rows outlive users), so names are looked up separately.
  const actorIds = [...new Set(data.map((row) => row.actor_id).filter((id): id is string => id !== null))];
  const names = new Map<string, string>();
  if (actorIds.length > 0) {
    const { data: profiles, error: profileError } = await supabase
      .from("profiles")
      .select("id, full_name, email")
      .in("id", actorIds);
    if (profileError) throw new Error(`Failed to load actors: ${profileError.message}`);
    for (const profile of profiles) names.set(profile.id, profile.full_name || profile.email);
  }

  return {
    rows: data.map((row) => ({
      id: row.id,
      createdAt: row.created_at,
      action: row.action,
      tableName: row.table_name,
      recordId: row.record_id,
      companyId: row.company_id,
      actorId: row.actor_id,
      actorName: row.actor_id ? (names.get(row.actor_id) ?? null) : null,
      oldData: row.old_data,
      newData: row.new_data,
    })),
    total: count ?? 0,
    outOfRange: false,
  };
}
