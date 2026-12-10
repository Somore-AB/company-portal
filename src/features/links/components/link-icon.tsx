// The site's icon or uploaded logo, or the link's first letter when it has none.
// iconVersion changes when the link is saved, so browsers load the new image.
export function LinkIcon({
  companyId,
  link,
}: {
  companyId: string;
  link: { id: string; name: string; iconVersion: string | null };
}) {
  return link.iconVersion ? (
    // A plain img: next/image adds an inline style attribute, which the CSP blocks.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/${companyId}/links/${link.id}/icon?v=${link.iconVersion}`}
      alt=""
      width={32}
      height={32}
      className="size-8 shrink-0 rounded object-contain"
    />
  ) : (
    <span
      aria-hidden
      className="flex size-8 shrink-0 items-center justify-center rounded bg-muted font-semibold text-muted-foreground"
    >
      {link.name.slice(0, 1).toUpperCase()}
    </span>
  );
}
