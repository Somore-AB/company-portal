import Link from "next/link";
import { listLinkGroups } from "../queries";
import { FillMissingIcons } from "./fill-missing-icons";
import { LinkIcon } from "./link-icon";

// The company's web tools on Översikt: a heading per group and a box per link.
// Links open in a new tab without giving the other site a handle back to the
// portal (noopener) or the portal address (noreferrer).
export async function CompanyLinks({ companyId }: { companyId: string }) {
  const groups = await listLinkGroups(companyId);
  const editHref = `/${companyId}/links`;
  const missingIcons = groups.some((group) => group.links.some((link) => link.iconVersion === null));

  return (
    <section className="grid gap-4">
      {missingIcons && <FillMissingIcons companyId={companyId} />}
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
        groups.map((group) => (
          <div key={group.name} className="grid gap-2">
            <h3 className="text-sm font-medium text-muted-foreground">{group.name}</h3>
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-3">
              {group.links.map((link) => (
                <li key={link.id}>
                  <a
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex h-full flex-col items-center gap-2 rounded-lg border p-4 text-center transition-colors hover:bg-muted"
                  >
                    <LinkIcon companyId={companyId} link={link} />
                    <span className="font-medium">{link.name}</span>
                    <span className="max-w-full truncate text-xs text-muted-foreground">{link.host}</span>
                    <span className="sr-only">(öppnas i en ny flik)</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))
      )}
    </section>
  );
}

