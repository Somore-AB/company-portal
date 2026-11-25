import { AdminNav } from "@/features/admin-users/components/admin-nav";
import { requireHeadAdmin } from "@/lib/auth/session";

// UX only: every admin page and action checks for a Head Admin itself.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireHeadAdmin();

  return (
    <div className="grid gap-6">
      <div className="grid gap-3">
        <h1 className="text-xl font-semibold">Administration</h1>
        <AdminNav />
      </div>
      {children}
    </div>
  );
}
