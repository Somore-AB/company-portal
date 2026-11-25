# Manual setup checklist

One-time dashboard setup that can't be done from the repo (spec §9). Do it when the portal should go online; local development needs none of it.

Order: GitHub → Supabase (`portal-dev`, then `portal-prod`) → Vercel.

## GitHub

1. Create a **private** repository and push the code.
2. Settings → Environments → create **`production`**:
   - Required reviewers: yourself.
   - Deployment branches: **Selected branches → `main` only**.
   - Environment secrets: `SUPABASE_DB_PASSWORD_PROD`, `SUPABASE_PROJECT_ID_PROD`.
3. Settings → Secrets and variables → Actions → **repository** secrets:
   `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD_DEV`, `SUPABASE_PROJECT_ID_DEV`.
4. Settings → Branches → protect `main`: require a pull request and the `CI / checks` status check.

> Deviation from spec §9: the two **prod** secrets go in the `production` environment, not repository secrets. Repository secrets can be read by a workflow on any branch; environment secrets are only released to approved jobs on `main`.

## Supabase (repeat for `portal-dev` and `portal-prod`)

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
7. Prod only: confirm daily backups are included; consider point-in-time recovery.

Once (account level): Account → Access Tokens → create a scoped token for GitHub Actions with access to both projects. `supabase db push` needs: `database_write`, `database_pooling_config_read`, `projects_read`, `branching_production_read`. Save it as `SUPABASE_ACCESS_TOKEN`.

## Vercel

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
5. Limit team members to the people who need access (they can read env vars).

## First production launch

1. Merge to `main` and approve the `production` job in GitHub Actions (applies migrations). `seed.sql` is never applied to prod.
2. SQL editor (prod): create the companies and their modules with the real org numbers. There is no screen for this in v1. Use `supabase/seed.sql` as the pattern, without the fixed ids.
3. Supabase dashboard (prod) → Authentication → Users → **Invite user** → the first Head Admin. A profile row is created automatically.
4. SQL editor: `insert into public.head_admins (user_id) values ('<their user id>');` Do this **before** they open the invite link, or they'll see "Ingen behörighet" until you do.
5. The Head Admin opens the link, chooses a password (minimum 8 characters) and sets up two-step login.
6. That Head Admin invites the second Head Admin through the app (Bjud in administratör). Spec §3 requires at least two. The database refuses to remove the last one.
