-- The site's icon for a company link, fetched by the server when the link is saved
-- and stored here, so browsers never contact the linked sites just to show the
-- Översikt. Raster images only (no SVG), as a base64 data URL; null = show the
-- first letter instead.

alter table public.company_links
  add column icon text check (
    icon is null or (
      length(icon) <= 120000
      and icon ~ '^data:image/(png|x-icon|jpeg|gif|webp);base64,[A-Za-z0-9+/]+={0,2}$'
    )
  );
