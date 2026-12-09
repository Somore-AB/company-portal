import Link from "next/link";
import { listLinkGroups } from "../queries";

// The company's web tools on Översikt, one box per group. Links open in a new tab
// without giving the other site a handle back to the portal (noopener) or the
// portal address (noreferrer).
export async function CompanyLinks({ companyId }: { companyId: string }) {
  const groups = await listLinkGroups(companyId);
  const editHref = `/${companyId}/links`;

  return (
    <section className="grid gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-semibold">Länkar</h2>
        <Link href={editHref} className="text-sm text-muted-foreground underline-offset-4 hover:underline">
          Redigera länkar
        </Link>
      </div>
      {groups.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Inga länkar ännu.{" "}
          <Link href={editHref} className="text-foreground underline-offset-4 hover:underline">
            Lägg till länkar
          </Link>{" "}
          till de webbsidor företaget använder.
        </p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-[repeat(auto-fit,minmax(14rem,1fr))]">
          {groups.map((group) => (
            <div key={group.name} className="grid content-start gap-2 rounded-lg border p-4">
              <h3 className="text-sm font-medium text-muted-foreground">{group.name}</h3>
              <ul className="grid gap-1.5">
                {group.links.map((link) => (
                  <li key={link.id} className="grid">
                    <a
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium underline-offset-4 hover:underline"
                    >
                      {link.name} <span aria-hidden="true">↗</span>
                      <span className="sr-only"> (öppnas i en ny flik)</span>
                    </a>
                    <span className="truncate text-xs text-muted-foreground">{link.host}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
