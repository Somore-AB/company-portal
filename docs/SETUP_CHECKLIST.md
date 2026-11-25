# Manual setup checklist

One-time dashboard setup that can't be done from the repo (spec §9). Do it when the portal should go online; local development needs none of it.

Everything runs on **free plans**: GitHub Free, Supabase Free, Vercel Hobby. Data access is enforced by RLS, MFA and server-only secrets, which work the same on every plan. What the free plans lack is listed under each service.

Order: GitHub → Supabase (`portal-dev`, then `portal-prod`) → Vercel.

## GitHub (Free, private repository)

1. ✅ Private repository `AlbinKL1/company-portal` created and pushed.
2. ✅ Environment **`production`** created; deployment branches: **`main` only**.
   - Add environment secrets: `SUPABASE_DB_PASSWORD_PROD`, `SUPABASE_PROJECT_ID_PROD`.
3. Settings → Secrets and variables → Actions → **repository** secrets:
   `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD_DEV`, `SUPABASE_PROJECT_ID_DEV`.

Not available on GitHub Free for private repositories:
- **Required reviewers** on environments. Instead, `deploy-db.yml` only runs when started manually (Actions → Deploy database migrations → Run workflow). `portal-prod` additionally requires running from `main` and typing `deploy to production`.
- **Branch protection / rulesets.** Merge to `main` only through a pull request with green CI. This is a habit, not enforced.

> Deviations from spec §9: prod secrets live in the `production` environment, not repository secrets, so only jobs on `main` receive them. Migrations are deployed by a manual run instead of automatically on merge with an approval click.

## Supabase (Free; repeat for `portal-dev` and `portal-prod`)

Free plan limits that matter here: 2 active projects (exactly dev + prod), 500 MB database, projects **pause after 1 week without activity** (resume from the dashboard), **no backups** (see "Before real data" below), no leaked-password check.

1. Create the project in an **EU region** (Stockholm if offered, otherwise Frankfurt). Store the database password in a password manager.
2. Authentication → Sign In / Providers:
   - **Allow new users to sign up: off.**
   - Email provider on; all other providers off.
   - Minimum password length: **8** (matches `supabase/config.toml`).
3. Authentication → Multi-Factor: **TOTP** enabled (enroll + verify).
4. Authentication → URL Configuration:
   - Site URL: the app's URL (prod: the production domain; dev: the Vercel preview/dev URL).
   - Redirect URLs — prod: production domain only. Dev: also `http://localhost:3000/**` and the Vercel preview pattern.
5. Authentication → Emails: paste the Swedish templates and subjects from `supabase/templates/` and `supabase/config.toml`:
   - Templates: Invite, Reset password (recovery).
   - Security notifications: Password changed, MFA factor enrolled, MFA factor unenrolled (enable each).
   - **Prod:** configure custom SMTP (built-in sender is rate-limited and for testing only).
6. Settings → API Keys: create the **publishable** (`sb_publishable_…`) and **secret** (`sb_secret_…`) keys. Do not use the legacy `anon` / `service_role` keys.

Once (account level): Account → Access Tokens → create a scoped token for GitHub Actions with access to both projects. `supabase db push` needs: `database_write`, `database_pooling_config_read`, `projects_read`, `branching_production_read`. Save it as `SUPABASE_ACCESS_TOKEN`.

## Vercel (Hobby)

Vercel's Hobby terms describe it as for personal, non-commercial use. Running a company's internal tool on it is a deliberate choice made for v1.

1. Import the GitHub repository (framework: Next.js).
2. Settings → Environment Variables — set each separately for **Production** (values from `portal-prod`) and **Preview + Development** (values from `portal-dev`):

   | Variable | Value |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | Project URL |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `sb_publishable_…` |
   | `SUPABASE_SECRET_KEY` | `sb_secret_…` — mark **Sensitive** |
   | `NEXT_PUBLIC_SITE_URL` | The app's URL for that environment |

   A missing or legacy-format value fails the build (`src/lib/env.ts`).
3. Functions region: Stockholm (`arn1`) — also set in `vercel.json`.
4. Deployment Protection: Vercel Authentication on preview deployments.
5. Only your own account has access (Hobby has no team members).

## Before real data

- **Encrypted backups.** Supabase Free has no backups. Follow `docs/BACKUP.md`: create the key pair, put the private key in your password manager, set `BACKUP_CERT`, `BACKUP_ENABLED` and `SUPABASE_DB_URL_PROD`, run the workflow once and do a restore drill.
- Custom SMTP for `portal-prod` (step 5 above). The built-in sender allows 2 emails per hour.

## First production launch

1. Merge to `main`, then run **Deploy database migrations** with target `portal-prod` from `main` and type `deploy to production`. `seed.sql` is never applied to prod. Vercel deploys the code on merge; the migration runs when you start it, so migrations must stay backward compatible (spec §9).
2. SQL editor (prod): create the companies and their modules with the real org numbers. There is no screen for this in v1. Use `supabase/seed.sql` as the pattern, without the fixed ids, including `logo_path` (`/logos/de2.png`, `/logos/tribau.png`, `/logos/somore.png`). A new company's logo is added as a file in `public/logos/` plus its `logo_path`.
3. Supabase dashboard (prod) → Authentication → Users → **Invite user** → the first Head Admin. A profile row is created automatically.
4. SQL editor: `insert into public.head_admins (user_id) values ('<their user id>');` Do this **before** they open the invite link, or they'll see "Ingen behörighet" until you do.
5. The Head Admin opens the link, chooses a password (minimum 8 characters) and sets up two-step login.
6. That Head Admin invites the second Head Admin through the app (Bjud in administratör). Spec §3 requires at least two. The database refuses to remove the last one.
