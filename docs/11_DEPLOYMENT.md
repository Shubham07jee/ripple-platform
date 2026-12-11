# Deployment Runbook

## Local development setup

1. Install supported Node.js LTS and Git.
2. Clone the existing RIPPLE repository.
3. Install dependencies with `npm ci`.
4. Copy `config/.env.example` to `.env.local` at the repository root.
5. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. The client also accepts the legacy `VITE_SUPABASE_ANON_KEY` variable.
6. Keep using the existing Supabase project whose initial migration has already been applied. Do not rerun `0001_initial_schema.sql`.
7. Run the read-only check in `supabase/verification/0001_schema_health_check.sql` before relying on the schema.
8. Configure Supabase Auth Site URL and Redirect URLs for local development and every deployed environment.
9. Run `npm run lint` and `npm run build` before committing.

## Variables

`VITE_SUPABASE_URL` and the publishable/anon key are browser values intended for use with properly configured RLS. Never put a Supabase service-role key, database password or private API secret in a `VITE_` variable.

## Production

Use a separate production Supabase project when preparing a real production deployment. Apply only reviewed incremental migrations. Configure production Auth Site URL/redirect allowlist, Vercel environment variables, Storage policies and email sender. Deploy, then smoke-test using dedicated test accounts. Test RLS across multiple organizations. Enable monitoring and alerts. Confirm backup/restore and rollback procedures.

## Launch checklist

HTTPS; no secrets in repo or browser bundle; RLS and Storage tested; Auth/reset email verified; backups configured; error monitoring; safe logs; import limits; privacy/terms/support pages; rollback documented.
