import "server-only";
import { createClient } from "@/lib/supabase/server";

// The company_id filter scopes the page to the company in the URL; RLS decides access.

export type CompanyLink = { id: string; groupName: string; name: string; url: string; host: string };
export type LinkGroup = { name: string; links: CompanyLink[] };

// Grouped by heading; headings and names in Swedish alphabetical order (column collation).
export async function listLinkGroups(companyId: string): Promise<LinkGroup[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("company_links")
    .select("id, group_name, name, url")
    .eq("company_id", companyId)
    .order("group_name")
    .order("name");
  if (error) throw new Error(`Failed to list links: ${error.message}`);

  // "hemsidor" and "Hemsidor" form one group, shown as first written.
  const groups = new Map<string, LinkGroup>();
  for (const row of data) {
    const key = row.group_name.toLocaleLowerCase("sv");
    const group = groups.get(key) ?? { name: row.group_name, links: [] };
    group.links.push({ id: row.id, groupName: row.group_name, name: row.name, url: row.url, host: new URL(row.url).host });
    groups.set(key, group);
  }
  return [...groups.values()];
}
