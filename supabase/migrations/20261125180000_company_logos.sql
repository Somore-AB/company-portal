-- Company logos. The image files live in public/logos/; the company row says which
-- one is its own, so logos stay data rather than code. Only same-origin paths are
-- allowed (the CSP allows images from 'self' only).

alter table public.companies
  add column logo_path text
  check (logo_path is null or logo_path ~ '^/logos/[a-z0-9-]{1,50}\.(png|webp|svg)$');
