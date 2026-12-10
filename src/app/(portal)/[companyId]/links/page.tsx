import type { Metadata } from "next";
import Link from "next/link";
import { createLink, deleteLink, updateLink } from "@/features/links/actions";
import { LinkForm } from "@/features/links/components/link-form";
import { listLinkGroups } from "@/features/links/queries";
import { uuidParam } from "@/lib/route-params";

export const metadata: Metadata = { title: "Länkar – Företagsportal" };

const GROUP_LIST_ID = "link-groups";

export default async function LinksPage({ params }: PageProps<"/[companyId]/links">) {
  const companyId = uuidParam((await params).companyId);
  const groups = await listLinkGroups(companyId);

  return (
    <div className="grid gap-6">
      <div className="grid gap-2">
        <h2 className="text-lg font-semibold">Redigera länkar</h2>
        <ul className="max-w-3xl list-disc space-y-1 pl-5 text-sm text-muted-foreground">
          <li>Länkarna visas på Översikt, en ruta per grupp (t.ex. Hemsidor, Leverans, Ärenden).</li>
          <li>Endast https-adresser. Du kan skriva www.exempel.se så läggs https:// till.</li>
          <li>
            Sidans ikon hämtas när du sparar. Vissa sidor blockerar det, och då visas första bokstaven. Ladda
            i stället upp en egen logga: PNG, JPG, WebP, GIF eller ICO, högst 80 KB. En kvadratisk bild blir finast.
          </li>
          <li>
            <strong className="font-medium text-foreground">
              Klistra inte in länkar som innehåller inloggningskoder.
            </strong>{" "}
            Använd sidans startadress, t.ex. https://app.exempel.se/ i stället för en adress med ?token=… eller
            ?receipt=…. Alla som har åtkomst till företaget ser länkarna.
          </li>
        </ul>
      </div>

      <datalist id={GROUP_LIST_ID}>
        {groups.map((group) => (
          <option key={group.name} value={group.name} />
        ))}
      </datalist>

      <section className="grid max-w-6xl gap-2">
        <h3 className="font-medium">Ny länk</h3>
        <LinkForm
          action={createLink.bind(null, companyId)}
          companyId={companyId}
          groupListId={GROUP_LIST_ID}
          submitLabel="Lägg till"
        />
      </section>

      {groups.map((group) => (
        <section key={group.name} className="grid max-w-6xl gap-2">
          <h3 className="font-medium">{group.name}</h3>
          {group.links.map((link) => (
            <LinkForm
              key={link.id}
              link={link}
              companyId={companyId}
              action={updateLink.bind(null, companyId, link.id)}
              deleteAction={deleteLink.bind(null, companyId, link.id)}
              groupListId={GROUP_LIST_ID}
              submitLabel="Spara"
            />
          ))}
        </section>
      ))}

      <Link href={`/${companyId}`} className="text-sm underline-offset-4 hover:underline">
        ← Tillbaka till Översikt
      </Link>
    </div>
  );
}
