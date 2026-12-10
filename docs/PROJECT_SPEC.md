# Company Management Portal — Project Specification

Internal admin portal for managing employees and the assets assigned to them (vehicles, IT equipment, phones and subscriptions, software licences, keys, access cards, tools) across three companies, with strict per-company data isolation.

This document is the source of truth for scope, data model and security. If an implementation decision conflicts with it, stop and ask.

---

## 1. Context

| Company | Business | Notes | Modules enabled initially |
|---|---|---|---|
| **De2** | Electrical contractor (electricians) | Heavy on tools, measuring instruments, keys, access cards, certifications | all |
| **Tribau** | Property management | Building keys, access cards, maintenance equipment | all except `qualifications` |
| **Somore** | Administration | Standard modules only | `vehicles`, `it_equipment`, `phones`, `software` |

Company names are data (seeded rows in `companies`), never hard-coded in application logic. Company-specific behaviour is driven only by `company_modules`.

- Operates in Sweden: currency SEK, dates `YYYY-MM-DD`, GDPR applies.
- **Language: all UI text is Swedish; code is English.** See §6 Language.
- Internal system. No public pages, no self-registration.
- Employees are records, not users. Only administrators log in (v1).
- Desktop-first, usable on mobile.
- Must support adding a fourth company through configuration, not code changes.

## 2. Tech stack

- **Next.js** (App Router) + **React** + **TypeScript** (`strict: true`)
- **Tailwind CSS** + **shadcn/ui**
- **Supabase**: Postgres, Auth (with MFA), Row Level Security, Storage
- **@supabase/ssr** for cookie-based sessions in Next.js
- **Zod** for validating all input on the server
- **Vitest** for unit tests, **pgTAP** (`supabase test db`) for database and RLS tests
- **Supabase CLI** for local development and migrations
- **GitHub** (version control + Actions CI), **Vercel** (hosting)

Do not add other dependencies without asking.

## 3. Roles and permissions

There are exactly two roles in v1.

| Capability | Head Admin | Company Admin |
|---|---|---|
| Read/write data of all companies | ✅ | ❌ |
| Read/write data of own assigned company(ies) | ✅ | ✅ |
| Invite users, grant/revoke Company Admin | ✅ | ❌ |
| Grant/revoke Head Admin | ✅ | ❌ |
| Change own role or company assignment | ❌ | ❌ |
| Manage global software catalog | ✅ | Read only |
| Enable/disable modules per company | ✅ | ❌ |
| Transfer employees/assets between companies | ✅ | ❌ |
| Read audit log | ✅ | ❌ |

Rules:
- Head Admin is a **global** role, stored separately from company assignments.
- A Company Admin may be assigned to more than one company, explicitly, one row per company.
- At least two Head Admin accounts must exist in production (lock-out protection).
- A Head Admin cannot remove their own Head Admin role (prevents removing the last one by accident).

## 4. Security requirements (non-negotiable)

### Authentication
- Supabase Auth, email + password, **public sign-ups disabled** in project settings.
- Accounts are created only by a Head Admin through an invite (server action using the admin API).
  > **Deviation (2026-11-27, decided by the owner):** no email is sent. A Head Admin creates the account in the portal with a random temporary password and hands it over in person. The account is flagged `must_change_password` (server-only `app_metadata`), and until the person chooses their own password the database returns no data to their sessions (`private.is_mfa_session`). Forgotten passwords and lost phones are handled by a Head Admin (new temporary password; reset two-step login, which also sets a new temporary password). No self-service password reset and no security-notification emails.
- **MFA (TOTP) required** for all users. Enforced in the database: data access requires the JWT `aal` claim to equal `aal2`. Users who have only signed in (`aal1`) can reach only the MFA enrolment/verification screens.
- Deactivating a user immediately blocks access (remove role rows + ban/delete the auth user).

### Authorization
- **RLS enabled on every table in `public`.** No table without policies.
- Every company-owned table has a non-null `company_id`.
- All policies call one helper, `private.can_access_company(company_id)`. Role tables are only writable through server code that has verified the caller is a Head Admin.
- Never base permissions on `user_metadata` (users can edit it).
- Frontend checks (hiding menus, route guards) are for UX only. The database is the enforcement point.

Reference implementation:

```sql
create schema if not exists private;

create table public.head_admins (
  user_id uuid primary key references auth.users on delete cascade,
  created_at timestamptz not null default now()
);

create table public.company_admins (
  user_id    uuid not null references auth.users on delete cascade,
  company_id uuid not null references public.companies on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, company_id)
);

create function private.is_mfa_session() returns boolean
language sql stable set search_path = ''
as $$ select coalesce((auth.jwt() ->> 'aal') = 'aal2', false) $$;

create function private.is_head_admin() returns boolean
language sql stable security definer set search_path = ''
as $$
  select private.is_mfa_session()
     and exists (select 1 from public.head_admins where user_id = auth.uid())
$$;

create function private.can_access_company(cid uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select private.is_mfa_session() and (
    exists (select 1 from public.head_admins where user_id = auth.uid())
    or exists (select 1 from public.company_admins
               where user_id = auth.uid() and company_id = cid)
  )
$$;

grant usage on schema private to authenticated;
grant execute on all functions in schema private to authenticated;

-- Pattern for every company-owned table:
alter table public.employees enable row level security;
create policy employees_company_access on public.employees
  for all to authenticated
  using (private.can_access_company(company_id))
  with check (private.can_access_company(company_id));
```

The `private` schema is not exposed through the Supabase API, so these functions can't be called as RPC.

### Cross-company integrity
RLS checks the row being written, not the rows it references. Prevent cross-company links in the schema:
- Every company-owned parent table has `unique (company_id, id)`.
- Child and link tables reference parents with **composite foreign keys** `(company_id, <parent>_id) → parent(company_id, id)`.
- Result: an assignment, department or manager link can never point to a record in another company.

### Secrets and environments
- The secret key (`SUPABASE_SECRET_KEY`) used **only** in server-only modules (`import 'server-only'`), never in client components and never with a `NEXT_PUBLIC_` prefix.
- Any server code using the secret key must first verify the caller's role itself, because the key bypasses RLS.
- `.env.local` is git-ignored. `.env.example` lists variable names with no values.
- Separate Supabase projects for development/preview and production. **Vercel preview deployments never use the production database.**
- Supabase and Vercel function regions: EU.

### Input, output and files
- Validate every server action and route handler input with Zod. Never trust client-sent `company_id` without RLS backing it.
- Use the Supabase query builder or parameterized SQL. No string-built SQL.
- Rely on React escaping. No `dangerouslySetInnerHTML`.
- Storage (later phase): private buckets only, object paths `{company_id}/{entity}/{uuid}-{filename}`, storage policies check `private.can_access_company` on the path's first segment. Validate file type and size server-side.
- Security headers via `next.config`: CSP, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`.

### Audit log
- Written by **Postgres triggers** on all company-owned tables, so every write is logged whichever code path made it.
- Captures actor (`auth.uid()`), action, table, record id, company id, old/new row (JSON), timestamp.
- Insert-only: no update/delete grants or policies for anyone. Readable by Head Admin only.

### GDPR
- Store only what's needed. **No personal identity numbers (personnummer)**, no private addresses, no health data in v1.
- Do not store access codes, alarm codes or PINs anywhere.
- Archive (soft delete) by default. Hard deletion of employee personal data must be possible for retention compliance (Head Admin, later phase).

## 5. Data model

Conventions for all tables:
- `id uuid primary key default gen_random_uuid()`
- `created_at`, `updated_at timestamptz not null default now()` (trigger updates `updated_at`)
- `archived_at timestamptz` for soft deletion where noted; default lists exclude archived rows
- Postgres enums or `check` constraints for status fields
- Money as `numeric(12,2)` + `currency text not null default 'SEK'`
- Assignment history is never overwritten: ending an assignment sets `returned_at`, and a new assignment is a new row

### Core and access control
| Table | Key columns | Notes |
|---|---|---|
| `companies` | name, org_number (unique), archived_at | |
| `company_modules` | company_id, module | PK (company_id, module). Modules: `vehicles`, `it_equipment`, `phones`, `software`, `keys`, `access_cards`, `tools`, `qualifications`. Controls UI navigation only; RLS still applies |
| `profiles` | id (= auth.users.id), full_name, email | Admin users only |
| `head_admins` | user_id | See §4 |
| `company_admins` | user_id, company_id | See §4 |

### Employees
| Table | Key columns | Notes |
|---|---|---|
| `departments` | company_id, name | unique (company_id, name) |
| `employees` | company_id, employee_number, first_name, last_name, work_email, work_phone, job_title, department_id, responsible_user_id ("Ansvarig"), manager_id (no longer in the UI; to be dropped), employment_status (`active`, `on_leave`, `terminated`), start_date, end_date, notes, archived_at | unique (company_id, employee_number); department and manager use composite FKs (same company); `manager_id <> id`; responsible_user_id → profiles, must be an active Head Admin or a Company Admin of the company when set (trigger) |

### Assets (generic: IT, phones as devices, tools, keys, cards, workwear)
| Table | Key columns | Notes |
|---|---|---|
| `assets` | company_id, asset_tag, asset_type, name, brand, model, serial_number, status, ownership (`owned`, `leased`, `private`), purchase_date, purchase_cost, supplier, warranty_until, next_inspection_date, details (jsonb), notes, archived_at | unique (company_id, asset_tag) |
| `asset_assignments` | company_id, asset_id, employee_id, assigned_at, returned_at, assigned_by, returned_by, notes | composite FKs to assets and employees; **partial unique index on (asset_id) where returned_at is null** (one holder at a time) |

- `asset_type`: `computer`, `monitor`, `phone`, `tablet`, `accessory`, `tool`, `measuring_instrument`, `safety_equipment`, `key`, `access_card`, `workwear`, `other`
- `status`: `in_stock`, `assigned`, `in_repair`, `lost`, `retired`. Kept in sync with assignments in the same transaction (trigger or DB function).
- `details` holds type-specific fields, each validated with a Zod schema per `asset_type`. For example: computer → os, cpu, ram; phone → imei; key → key_system, property, copy_number; access_card → access_system, card_number; measuring_instrument → calibration_due.
- Each physical key or card copy is its own asset row.
- `next_inspection_date` covers inspection and calibration dates for tools and instruments.

### Vehicles
| Table | Key columns | Notes |
|---|---|---|
| `vehicles` | company_id, registration_number (unique, normalized uppercase without spaces), make, model, model_year, fuel_type, ownership, lease_end_date, insurer, insurance_renewal_date, next_inspection_date (besiktning), mileage, status, fuel_card_ref, notes, archived_at | |
| `vehicle_assignments` | company_id, vehicle_id, employee_id, assigned_at, returned_at | same rules as asset_assignments |

### Phone subscriptions
Subscriptions are separate from the physical phone (an asset), so a device can be replaced without losing subscription history.

| Table | Key columns | Notes |
|---|---|---|
| `phone_subscriptions` | company_id, phone_number, operator, plan_name, data_allowance, sim_type (`sim`, `esim`), monthly_cost, contract_start, contract_end, status, notes | |
| `phone_subscription_assignments` | company_id, subscription_id, employee_id, assigned_at, returned_at | one active holder per subscription |

### Software licences
| Table | Key columns | Notes |
|---|---|---|
| `software_catalog` | name, vendor, website | **Global**, no company_id. Read: any admin. Write: Head Admin |
| `software_subscriptions` | company_id, software_id, plan_name, licensing_model (`per_seat`, `company_wide`), total_seats (required if per_seat, null otherwise), cost, billing_period (`monthly`, `yearly`), renewal_date, owner_employee_id, status, notes | |
| `software_assignments` | company_id, subscription_id, employee_id, assigned_at, unassigned_at | only for per_seat; partial unique (subscription_id, employee_id) where unassigned_at is null; trigger rejects assignment when active seats = total_seats |

Available seats are **computed** (view or query), never stored.

### Audit
| Table | Key columns |
|---|---|
| `audit_log` | company_id, actor_id, action (`insert`, `update`, `delete`), table_name, record_id, old_data, new_data, created_at |

### Responsibilities (added after v1)
Who handles each area of a company, so a new manager knows whom to ask.

| Table | Key columns | Notes |
|---|---|---|
| `responsibilities` | company_id, area (`employees`, the module values, `other`), custom_name (required for and only for `other`, e.g. "Hemsida"), user_id → profiles, notes | One admin per area: unique (company_id, area, lower(custom_name)). The admin must be a Head Admin or a Company Admin of that company when set (trigger); losing access later is flagged in the UI, not deleted. Read: anyone with company access. Write: Head Admin |

Company Admins can't read other admins' profiles, so names and emails are read through `public.company_responsibilities(company_id)` (security definer). It checks `private.can_access_company` and returns only the responsible admins' name and email. Shown as "Hanteras av" on the company's section pages and in the Översikt list. Edited on Admin → Ansvariga: one table with a row per area and a column per company; a custom area (e.g. "Hemsida") is one row whose companies each have their own responsible admin. The "Visa" box on a module area is the company's `company_modules` row, so modules are enabled and disabled there (the separate Företag och moduler page was removed; `/admin/companies` redirects to Ansvariga).

| Table | Key columns | Notes |
|---|---|---|
| `area_positions` | area_key (PK: a fixed area, or `custom:<lower-cased name>`), position | The order of areas set with ▲/▼ in Ansvariga; used for the Ansvariga list, the Översikt list and the company tabs. Global. Read: any admin. Write: Head Admin. Areas without a row follow in the built-in order (the original tab order) |
| `area_labels` | area (PK, any area except `other`), label | Custom display name for a fixed area (e.g. "IT-utrustning" → "Datorer"), used everywhere the area or its tab is shown. Global, like `software_catalog`. Read: any admin. Write: Head Admin. No row = built-in name |

### Company links (added after v1)

| Table | Key columns | Notes |
|---|---|---|
| `company_links` | company_id, group_name (e.g. "Hemsidor", "Leverans"), name, url | The company's web tools, shown on Översikt one box per group and edited on `/[companyId]/links` by anyone with access to the company. unique (company_id, lower(group_name), lower(name)). `url`: https only, no `user:password@` (check constraint); the form also refuses links whose parameters look like a login (token, receipt, session…). Opened with `rel="noopener noreferrer"`. `icon`: the site's icon as a raster data URL (no SVG, ≤ 64 KB), fetched server-side on save (https, default port, resolved IP must be public, ≤ 3 redirects, 8 s budget, type checked by its first bytes), from the site or else from Google's favicon service (sent the host name only; failure = first letter shown). Links without an icon are retried automatically when Översikt loads, at most once a day per link (`icon_checked_at`). Served by `/[companyId]/links/[id]/icon` through RLS, so browsers never contact the linked sites |

### Later phases (do not build in v1)
`qualifications` (certificates with expiry), `documents` (+ Storage), `onboarding_checklists`, `vehicle_service_records`, `notifications`.

## 6. Application structure

```
src/
  app/
    (auth)/login, mfa
    (portal)/[companyId]/...   company-scoped pages
    (portal)/admin/...         head-admin-only pages
  features/<module>/           components, server actions, queries, zod schemas per module
  components/ui/               shadcn components
  lib/supabase/                server client, browser client, admin (server-only) client
  lib/auth/                    session + role helpers
  types/database.ts            generated: supabase gen types typescript
supabase/
  migrations/
  tests/                       pgTAP tests
  seed.sql                     De2, Tribau, Somore + their modules, test admins, sample data (dev only)
```

- Server Components and Server Actions for data access, using the user's session (RLS applies).
- Business logic in `features/*`, not in page components.
- The active company comes from the URL (`[companyId]`). It is a UX choice only; RLS decides access.

### Language
- **Code in English:** identifiers, file/route segment names, database tables, columns and enum values, comments, commit messages, log messages.
- **UI in Swedish:** all visible text, including labels, buttons, page titles, empty states, toasts, confirmation dialogs, validation messages and auth/MFA screens. `<html lang="sv">`.
- Swedish only, so no i18n library. Keep strings in the component, except:
  - Enum display labels live in one map per feature (e.g. `features/assets/labels.ts`: `in_stock → "I lager"`, `assigned → "Utlämnad"`), so the UI never shows raw enum values.
  - Zod error messages are written in Swedish in the shared schemas.
- Format with `Intl` and the `sv-SE` locale: dates `2026-11-25`, currency `12 345,00 kr`, numbers with space as thousands separator.
- Sort and search names with Swedish collation (å, ä, ö after z): `Intl.Collator('sv')` in the client, `collate "sv-SE-x-icu"` (or equivalent available ICU collation) in SQL where ordering matters.
- Supabase Auth emails (invite, password reset, MFA) use Swedish templates.
- Suggested terminology: Anställda, Fordon, IT-utrustning, Telefoni, Programvara och licenser, Nycklar, Passerkort, Verktyg, Behörigheter och certifikat, Utlämning/Återlämning, Besiktning, Huvudadministratör, Företagsadministratör.

## 7. Key screens (v1)

- Login → MFA enrolment/verification
- Company switcher (Head Admin sees all; Company Admin sees only assigned companies)
- Company dashboard: company links (replaced the employee and asset-status counts after v1), responsibilities, items needing return, upcoming expirations (vehicle inspection/insurance, software renewals, warranties, inspection dates) in the next 60 days
- Employees: list (search, filter by status/department, pagination), detail page showing **everything currently assigned** plus assignment history
- Assets, Vehicles, Phone subscriptions, Software: list + detail + assign/return actions
- Admin (Head Admin): users and roles, invites, company modules, software catalog, audit log

## 8. Delivery phases

Each phase must pass its acceptance criteria before starting the next.

**Phase 0 — Project setup**
- Next.js + TS strict + Tailwind + shadcn/ui + ESLint + Vitest
- Supabase CLI local stack, `.env.example`, Supabase client helpers
- npm scripts: `dev`, `build`, `typecheck`, `lint`, `test`, `db:test` (`supabase test db`), `db:types`
- Everything under "What Claude Code creates" in §9
- ✅ CI green on an empty app; manual setup checklist from §9 handed over

**Phase 1 — Auth, roles, RLS foundation**
- companies, company_modules, profiles, head_admins, company_admins, helper functions, audit trigger + audit_log
- Login, MFA enrolment/verification, logout, invite flow (Head Admin only), protected route layout
- ✅ pgTAP tests prove: anonymous → no rows; aal1 session → no rows; Company Admin A cannot read or write Company B; Company Admin cannot write role tables; Head Admin can access all; audit rows are written and cannot be modified

**Phase 2 — Employees**
- departments, employees (composite FKs), CRUD, list/search/filter, detail page
- ✅ cross-company tests for both tables; manager/department cannot reference another company

**Phase 3 — Assets and assignments**
- assets, asset_assignments, assign/return flow, status sync, per-type Zod `details` schemas, module gating in navigation
- ✅ one active assignment per asset enforced; employee detail shows current + historical assets

**Phase 4 — Software licences**
- software_catalog, subscriptions, assignments, seat-limit trigger, available-seats view
- ✅ cannot exceed total_seats; company_wide subscriptions have no seat assignments

**Phase 5 — Vehicles and phone subscriptions**
- vehicles, vehicle_assignments, phone_subscriptions, phone_subscription_assignments
- Dashboard expirations
- ✅ same isolation and assignment tests as Phase 3

**After v1 (prioritise with real usage):** qualifications with expiry alerts, documents/Storage, onboarding/offboarding checklists, email reminders, cost overview per company, CSV/Excel export, QR asset labels, global search, transfers between companies (Head Admin only; requires no active assignments).

## 9. Environments and deployment

### Environments
| Environment | App | Database | Used for |
|---|---|---|---|
| Local | `npm run dev` | Supabase CLI local stack (`supabase start`, Docker) | All development and tests |
| Preview | Vercel preview deployments (every PR/branch) | Supabase project **`portal-dev`** | Testing before merge |
| Production | Vercel production (`main` branch) | Supabase project **`portal-prod`** | Real data only |

Real employee data never goes into local or `portal-dev`. Seed data is fake.

### Environment variables
| Variable | Exposed to browser | Where it's set |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | yes | `.env.local`, Vercel (Preview → dev, Production → prod) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | yes (safe, RLS applies) | same |
| `SUPABASE_SECRET_KEY` | **no**, server-only | same, marked Sensitive in Vercel |
| `NEXT_PUBLIC_SITE_URL` | yes | used to build invite/reset redirect URLs |

Use Supabase's new `sb_publishable_…` / `sb_secret_…` keys, not the legacy `anon` / `service_role` keys, which are being deprecated. Validate all env vars with a Zod schema at startup (`src/lib/env.ts`) so a missing variable fails the build, not a request.

### What Claude Code creates (in the repo)
- `supabase/config.toml` for local: sign-ups disabled (`enable_signup = false`), TOTP MFA enrol/verify enabled, Swedish email templates in `supabase/templates/`.
- `vercel.json` with `"regions": ["arn1"]` (Stockholm) so functions run close to the database.
- `.github/workflows/ci.yml` on every PR and push: install, typecheck, lint, unit tests, `supabase start` + `supabase db reset` + `supabase test db`.
- `.github/workflows/deploy-db.yml`: on push to `main` (when `supabase/migrations/**` changes) runs `supabase link --project-ref $SUPABASE_PROJECT_ID` then `supabase db push` against **production**. The job uses a GitHub Environment named `production` with a required reviewer, so production migrations need a manual approval click.
- Same workflow with `workflow_dispatch` input to push migrations to `portal-dev`.
- `.env.example`, `src/lib/env.ts`, `src/lib/supabase/{server,client,admin}.ts`.

### What you do manually (dashboards, one time)
Claude Code can't do these. It should give you this checklist at the end of Phase 0 rather than guess.

**Supabase (both `portal-dev` and `portal-prod`)**
1. Create the project in an **EU region** (Stockholm if offered, otherwise Frankfurt). Save the database password in a password manager.
2. Authentication → Sign In / Providers: turn **off** "Allow new users to sign up". Keep only email.
3. Authentication → Multi-Factor: TOTP enabled.
4. Authentication → URL Configuration: Site URL = the app's URL. Redirect URLs: prod domain only for prod; for dev also `http://localhost:3000/**` and the Vercel preview pattern.
5. Authentication → Emails: paste the Swedish templates. For **prod**, configure custom SMTP (the built-in sender is rate-limited and for testing only).
6. Settings → API Keys: create the publishable and secret keys and copy them into Vercel (never into git).
7. Prod only: check that the plan includes daily backups; consider point-in-time recovery.
8. Create a scoped access token (Account → Access Tokens) for GitHub Actions.

**GitHub**
1. Repository secrets: `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD_PROD`, `SUPABASE_PROJECT_ID_PROD`, `SUPABASE_DB_PASSWORD_DEV`, `SUPABASE_PROJECT_ID_DEV`.
2. Settings → Environments → create `production` with yourself as required reviewer.
3. Branch protection on `main`: require PR + passing CI.

**Vercel**
1. Import the GitHub repo (framework: Next.js).
2. Environment Variables: set the four variables separately for **Production** (→ `portal-prod`) and **Preview/Development** (→ `portal-dev`). Mark `SUPABASE_SECRET_KEY` as Sensitive.
3. Functions region: Stockholm (`arn1`) — also set by `vercel.json`.
4. Deployment Protection on preview deployments (Vercel Authentication). This is an extra layer only; the app's own login and RLS are the real protection.
5. Limit Vercel team members to the people who need access, since they can read env vars.

### Release flow
1. Branch → PR → CI green → Vercel preview against `portal-dev` (push migrations to dev with the manual workflow first).
2. Merge to `main` → approve the `production` migration job → Vercel deploys production.
3. Vercel and the migration job run in parallel, so **migrations must be backward compatible** with the currently deployed code: add columns/tables first, deploy code that uses them, remove old columns in a later release. Never rename or drop in the same release as the code change. Because the production migration waits for approval while Vercel deploys immediately, code that depends on a new table or column must ship in a later release than its migration, after that migration has been applied to production.
4. First production setup: after the first migration, create the first Head Admin by inviting them from the Supabase dashboard and inserting their `user_id` into `head_admins` via the SQL editor. That is the only manual data change; everything after goes through the app.

## 10. Definition of done (every phase)

- Migrations in `supabase/migrations/`. Never edit a migration that has been applied; add a new one.
- `npm run typecheck`, `lint`, `test` and `db:test` all pass.
- New tables have RLS enabled, policies, the audit trigger and cross-company pgTAP tests.
- Types regenerated (`npm run db:types`).
- Short summary of what changed, plus any deviations from this spec.

## 11. Open questions (defaults assumed until answered)

| Question | Default |
|---|---|
| Org numbers for De2, Tribau and Somore | Placeholders in seed data |
| Will employees ever log in (e.g. to view their own equipment)? | No (v1) |
| Track fixed/home broadband in addition to mobile data plans? | Mobile only; add `subscription_kind` later if needed |
| Should Company Admins read their own company's audit log? | No |
| Email provider for invites/reminders | Supabase built-in SMTP for dev; custom SMTP before production |
