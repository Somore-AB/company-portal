# Manual setup checklist

One-time dashboard setup that can't be done from the repo (spec §9). Local development needs none of it.

Everything runs on **free plans**: GitHub Free, Supabase Free, Vercel Hobby. Data access is enforced by RLS, MFA and server-only secrets, which work the same on every plan. What the free plans lack is listed under each service.

There is **one hosted database, `portal-prod`**, used only by the live site. Development and all tests use the local Supabase stack (`supabase start`). Never put `portal-prod` keys in `.env.local`.

> Deviation from spec §9: no separate `portal-dev` project and no Vercel preview deployments. Spec §9's rule still holds: preview/dev never use the production database, because neither exists online.

Order: GitHub → Supabase → Vercel → first launch.

## GitHub (Free, private repository)

1. ✅ Private repository `AlbinKL1/company-portal` created and pushed.
2. ✅ Environment **`production`** created; deployment branches: **`main` only**.
   - Environment secrets: `SUPABASE_PROJECT_ID_PROD` (the project ref), `SUPABASE_DB_PASSWORD_PROD`, and for backups `SUPABASE_DB_URL_PROD` (see `docs/BACKUP.md`).
3. Settings → Secrets and variables → Actions → **repository** secret: `SUPABASE_ACCESS_TOKEN`.

Not available on GitHub Free for private repositories:
- **Required reviewers** on environments. Instead, `deploy-db.yml` only runs when started manually from `main` (Actions → Deploy database migrations → Run workflow), and you must type `deploy to production`.
- **Branch protection / rulesets.** Merge to `main` only through a pull request with green CI. This is a habit, not enforced.

> Deviations from spec §9: prod secrets live in the `production` environment, not repository secrets, so only jobs on `main` receive them. Migrations are deployed by a manual run instead of automatically on merge with an approval click.

## Supabase (Free, project `portal-prod`)

Free plan limits that matter here: 2 active projects, 500 MB database, projects **pause after 1 week without activity** (resume from the dashboard), **no backups** (see "Before real data" below), no leaked-password check.

1. ✅ Project created in an **EU region**. Database password stored in a password manager.
   - Data API **on**; "Grant API access to new tables automatically" **off** (migrations grant explicitly); "Enable RLS on new tables automatically" **on**.
2. Authentication → Sign In / Providers:
   - **Allow new users to sign up: off.**
   - Email provider on; all other providers off.
   - Minimum password length: **8** (matches `supabase/config.toml`).
3. Authentication → Multi-Factor: **TOTP** enabled (enroll + verify).
4. Authentication → Emails → **SMTP Settings**: custom SMTP is required. Supabase only allows editing templates with it, the default links don't reach the portal's `/auth/confirm` page, and the built-in sender allows 2 emails per hour. For example Resend (EU region) with the sending domain verified via DNS (SPF/DKIM).
5. Authentication → Emails: paste the Swedish templates and subjects from `supabase/templates/` and `supabase/config.toml`:
   - Templates: Invite, Reset password (recovery).
   - Security notifications: Password changed, MFA factor enrolled, MFA factor unenrolled (enable each).
6. Authentication → URL Configuration (after Vercel gives you the address):
   - Site URL: the live site's URL. Invite and reset links are built from it, so set it before sending any invite.
   - Redirect URLs: the live site only.
7. Settings → API Keys: create the **publishable** (`sb_publishable_…`) and **secret** (`sb_secret_…`) keys. Do not use the legacy `anon` / `service_role` keys.

Once (account level): Account → Access Tokens → create a token for GitHub Actions. `supabase db push` needs: `database_write`, `database_pooling_config_read`, `projects_read`, `branching_production_read`. Save it as `SUPABASE_ACCESS_TOKEN`.

## Vercel (Hobby)

Vercel's Hobby terms describe it as for personal, non-commercial use. Running a company's internal tool on it is a deliberate choice made for v1.

1. Import the GitHub repository (framework: Next.js).
2. Settings → Environment Variables — set for **Production only**:

   | Variable | Value |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | Project URL |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `sb_publishable_…` |
   | `SUPABASE_SECRET_KEY` | `sb_secret_…` — mark **Sensitive** |
   | `NEXT_PUBLIC_SITE_URL` | The live site's URL |

   A missing or legacy-format value fails the build (`src/lib/env.ts`), so a preview build can never reach the database.
3. Settings → Git: turn off preview deployments for other branches (only `main` deploys).
4. Functions region: Stockholm (`arn1`) — also set in `vercel.json`.
5. Only your own account has access (Hobby has no team members).

## Before real data

- **Encrypted backups.** Supabase Free has no backups. Follow `docs/BACKUP.md`: create the key pair, put the private key in your password manager, set `BACKUP_CERT`, `BACKUP_ENABLED` and `SUPABASE_DB_URL_PROD`, run the workflow once and do a restore drill.

## First production launch

1. Run **Deploy database migrations** from `main` and type `deploy to production`. `seed.sql` is never applied to prod. Vercel deploys the code on merge; the migration runs when you start it, so migrations must stay backward compatible (spec §9).
2. SQL editor: create the companies and their modules with the real org numbers. There is no screen for this in v1. Use `supabase/seed.sql` as the pattern, without the fixed ids, including `logo_path` (`/logos/de2.png`, `/logos/tribau.png`, `/logos/somore.png`). A new company's logo is added as a file in `public/logos/` plus its `logo_path`.
3. Authentication → Users → **Invite user** → the first Head Admin. A profile row is created automatically.
4. SQL editor: `insert into public.head_admins (user_id) values ('<their user id>');` Do this **before** they open the invite link, or they'll see "Ingen behörighet" until you do.
5. The Head Admin opens the link, chooses a password (minimum 8 characters) and sets up two-step login.
6. That Head Admin invites the second Head Admin through the app (Bjud in administratör). Spec §3 requires at least two. The database refuses to remove the last one.
7. Enter the rest (employees, equipment, vehicles, numbers, licences) through the site.
