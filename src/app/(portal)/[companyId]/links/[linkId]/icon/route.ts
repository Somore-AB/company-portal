import { z } from "zod";
import { getLinkIcon } from "@/features/links/queries";

const ids = z.array(z.uuid());

// Serves a link's stored icon. Read with the user's session, so RLS decides access.
export async function GET(_request: Request, context: RouteContext<"/[companyId]/links/[linkId]/icon">) {
  const { companyId, linkId } = await context.params;
  if (!ids.safeParse([companyId, linkId]).success) return new Response(null, { status: 404 });

  const icon = await getLinkIcon(companyId, linkId);
  if (!icon) return new Response(null, { status: 404 });

  return new Response(new Uint8Array(icon.bytes), {
    headers: {
      "content-type": icon.type,
      // Private: only for signed-in admins. The URL changes when the link is saved.
      "cache-control": "private, max-age=604800, immutable",
      // Only ever an image: the type comes from the file's bytes when it was fetched.
      "x-content-type-options": "nosniff",
    },
  });
}
