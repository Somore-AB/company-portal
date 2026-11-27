import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  deactivateUser,
  reactivateUser,
  renameUser,
  resetTwoStepLogin,
  setTemporaryPassword,
  updateRoles,
} from "@/features/admin-users/actions";
import { AccountActions, RenameForm, RolesForm } from "@/features/admin-users/components/user-admin-forms";
import { userStatusLabels } from "@/features/admin-users/labels";
import { getAdminUser } from "@/features/admin-users/queries";
import { listCompanies } from "@/features/companies/queries";
import { requireHeadAdmin } from "@/lib/auth/session";
import { formatDateTime } from "@/lib/format";
import { uuidParam } from "@/lib/route-params";

export const metadata: Metadata = { title: "Användare – Företagsportal" };

export default async function UserPage({ params }: PageProps<"/admin/users/[userId]">) {
  const admin = await requireHeadAdmin();
  const userId = uuidParam((await params).userId);
  const [user, companies] = await Promise.all([getAdminUser(userId), listCompanies()]);
  if (!user) notFound();

  const isSelf = user.id === admin.userId;
  const name = user.fullName || user.email;

  return (
    <div className="grid max-w-2xl gap-8">
      <div className="grid gap-1">
        <h2 className="text-lg font-semibold">{name}</h2>
        <p className="text-sm text-muted-foreground">
          {user.email} · {userStatusLabels[user.status]} · Tvåstegsverifiering{" "}
          {user.mfaEnabled ? "aktiverad" : "inte aktiverad"} · Senast inloggad{" "}
          {user.lastSignInAt ? formatDateTime(user.lastSignInAt) : "aldrig"}
        </p>
      </div>

      {isSelf ? (
        <p className="rounded-lg border bg-muted/50 p-3 text-sm">
          Det här är ditt eget konto. Du kan inte ändra dina egna behörigheter eller avaktivera dig själv; be en
          annan huvudadministratör.
        </p>
      ) : (
        <>
          <section className="grid gap-3">
            <h3 className="font-medium">Behörigheter</h3>
            {user.status === "deactivated" && (
              <p className="text-sm text-muted-foreground">Återaktivera kontot innan du ger nya behörigheter.</p>
            )}
            <RolesForm
              action={updateRoles.bind(null, user.id)}
              isHeadAdmin={user.isHeadAdmin}
              companyIds={user.companyIds}
              companies={companies}
              disabled={user.status === "deactivated"}
            />
          </section>
          <section className="grid gap-3">
            <h3 className="font-medium">Uppgifter</h3>
            <RenameForm action={renameUser.bind(null, user.id)} fullName={user.fullName} />
          </section>
          <section className="grid gap-3">
            <h3 className="font-medium">Konto</h3>
            <AccountActions
              name={name}
              status={user.status}
              deactivateAction={deactivateUser.bind(null, user.id)}
              reactivateAction={reactivateUser.bind(null, user.id)}
              temporaryPasswordAction={setTemporaryPassword.bind(null, user.id)}
              resetTwoStepAction={resetTwoStepLogin.bind(null, user.id)}
            />
          </section>
        </>
      )}

      <Link href="/admin/users" className="text-sm underline-offset-4 hover:underline">
        ← Alla användare
      </Link>
    </div>
  );
}
