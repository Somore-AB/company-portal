# Company Management Portal

Internal multi-company admin portal. Full spec: `docs/PROJECT_SPEC.md`. Read it before starting any phase, and stop and ask if something conflicts with it.

## Commands
- `npm run dev` · `npm run build`
- `npm run typecheck` · `npm run lint` · `npm run test`
- `npm run db:test` (pgTAP via `supabase test db`) · `npm run db:types` (regenerate `src/types/database.ts`)
- `supabase start` / `supabase db reset` for the local database

## How to work
- Work one phase at a time (spec §8). Before coding a phase, list the tables, files and security considerations and wait for approval.
- Smallest change that solves the problem. Ask before refactors, new dependencies, or removing functionality.
- Schema changes only through new files in `supabase/migrations/`. Never edit an applied migration.
- When done: run typecheck, lint, test and db:test, and report results. Don't commit or push unless asked.

## Security rules
- Every `public` table: RLS enabled, policies using `private.can_access_company(company_id)`, the audit trigger, and pgTAP tests proving cross-company isolation.
- Company-owned child tables use composite FKs `(company_id, parent_id)` so records can't link across companies.
- `SUPABASE_SECRET_KEY` only in `server-only` modules, and only after the code has verified the caller's role. Never `NEXT_PUBLIC_`. Use the new publishable/secret keys, not legacy anon/service_role.
- Migrations must be backward compatible with the deployed code (add first, remove in a later release). See spec §9.
- Dashboard settings (Supabase Auth, Vercel env vars, GitHub secrets) are done manually by me. Give me a checklist; don't guess values.
- Validate all server action/route input with Zod. No string-built SQL. No `dangerouslySetInnerHTML`.
- Never rely on frontend checks for authorization.
- Don't store personnummer, access codes, alarm codes or PINs. Don't read or edit `.env*` files unless asked.
- Never point preview/dev at the production database.

## Code
- Code, DB names, enums and comments in English. **All UI text in Swedish** (incl. validation messages and auth emails). Enum labels via each feature's `labels.ts`; format with `sv-SE`. See spec §6 Language.
- Companies (De2, Tribau, Somore) are data. Never hard-code company names or IDs; use `company_modules`.
- TypeScript strict; avoid `any`. Follow existing patterns in `src/features/*`.
- Data access in Server Components / Server Actions using the user's session.
- Comments only for non-obvious logic.
