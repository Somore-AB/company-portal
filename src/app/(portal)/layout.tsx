import Link from "next/link";
import { roleLabels } from "@/features/admin-users/labels";
import { AccountSwitchButton } from "@/features/auth/components/account-switch";
import { SignOutButton } from "@/features/auth/components/sign-out-button";
import { getCurrentAdmin, hasAnyRole, homePath } from "@/lib/auth/session";

// Navigation is UX only; RLS decides what each page can load.
export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const admin = await getCurrentAdmin();

  if (!hasAnyRole(admin)) {
    return (
      <main className="flex min-h-svh flex-col items-center justify-center gap-4 p-4 text-center">
        <h1 className="text-xl font-semibold">Ingen behörighet</h1>
        <p className="max-w-sm text-sm text-muted-foreground">
          Ditt konto har inte tilldelats något företag. Kontakta en huvudadministratör.
        </p>
        <SignOutButton />
      </main>
    );
  }

  const home = homePath(admin);

  return (
    <div className="min-h-svh">
      <header className="border-b">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <Link href={home} className="font-semibold">
            Företagsportal
          </Link>
          <nav className="flex gap-4 text-sm">
            {/* With a single company there is nothing to choose between. */}
            {home === "/" && (
              <Link href="/" className="hover:underline">
                Företag
              </Link>
            )}
            {admin.isHeadAdmin && (
              <Link href="/admin/users" className="hover:underline">
                Administration
              </Link>
            )}
          </nav>
          <div className="ml-auto flex items-center gap-3 text-sm">
            <span className="text-muted-foreground">
              {admin.fullName || admin.email} ·{" "}
              {admin.isHeadAdmin ? roleLabels.head_admin : roleLabels.company_admin}
            </span>
            <Link href="/set-password" className="text-muted-foreground underline-offset-4 hover:underline">
              Byt lösenord
            </Link>
            <AccountSwitchButton currentUserId={admin.userId} />
            <SignOutButton />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
    </div>
  );
}
