// Creates a Head Admin and a Company Admin in the LOCAL Supabase stack.
// Usage: npm run db:seed-users (after `supabase db reset`). Prints fresh random passwords.
import { randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secretKey = process.env.SUPABASE_SECRET_KEY;
if (!url || !secretKey) {
  throw new Error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY must be set (see .env.example).");
}
if (!["127.0.0.1", "localhost"].includes(new URL(url).hostname)) {
  throw new Error(`Refusing to seed users into a non-local database: ${new URL(url).host}`);
}

const supabase = createClient(url, secretKey, { auth: { persistSession: false, autoRefreshToken: false } });

async function upsertUser(email, fullName) {
  const password = randomBytes(12).toString("base64url");
  const { data: list, error: listError } = await supabase.auth.admin.listUsers({ perPage: 1000 });
  if (listError) throw listError;
  const existing = list.users.find((user) => user.email === email);

  if (existing) {
    const { error } = await supabase.auth.admin.updateUserById(existing.id, { password });
    if (error) throw error;
    return { id: existing.id, email, password };
  }
  const { data, error } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName },
  });
  if (error) throw error;
  return { id: data.user.id, email, password };
}

const { data: companies, error: companiesError } = await supabase.from("companies").select("id, name").order("name");
if (companiesError) throw companiesError;
if (companies.length === 0) throw new Error("No companies found. Run `supabase db reset` first.");
const company = companies[0];

const head = await upsertUser("head-admin@example.test", "Hanna Huvudadmin");
const companyAdmin = await upsertUser("company-admin@example.test", "Carl Företagsadmin");

const { error: headError } = await supabase
  .from("head_admins")
  .upsert({ user_id: head.id }, { onConflict: "user_id", ignoreDuplicates: true });
if (headError) throw headError;

const { error: companyAdminError } = await supabase
  .from("company_admins")
  .upsert({ user_id: companyAdmin.id, company_id: company.id }, { onConflict: "user_id,company_id", ignoreDuplicates: true });
if (companyAdminError) throw companyAdminError;

console.log("Local dev users (two-step login is set up on first sign-in):");
console.log(`  Head Admin:    ${head.email} / ${head.password}`);
console.log(`  Company Admin: ${companyAdmin.email} / ${companyAdmin.password}  (${company.name})`);
