import { redirect } from "next/navigation";
import { requireHeadAdmin } from "@/lib/auth/session";

export default async function AdminPage() {
  await requireHeadAdmin();
  redirect("/admin/users");
}
