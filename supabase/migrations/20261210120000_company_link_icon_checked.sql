-- When the server last tried to fetch a link's icon. Links without an icon are
-- retried automatically from Översikt, at most once a day, so a site that blocks
-- the fetch isn't asked on every page view.

alter table public.company_links add column icon_checked_at timestamptz;
