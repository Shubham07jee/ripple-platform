# Deployment Runbook

## Local
Install supported Node.js LTS and Git. Create new GitHub repo and clone. Create a new Supabase project. Copy config/.env.example to .env.local and fill project URL and publishable/anon key. Review migrations. Configure local Auth redirect URLs. Install dependencies and run app.

## Variables
VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are browser values protected by RLS. Never put service-role or private API secrets in VITE_ variables.

## Production
Use separate production Supabase project. Apply reviewed migrations. Configure production Auth Site URL/redirect allowlist, Vercel variables, Storage policies and email sender. Deploy, then smoke-test using test accounts. Test RLS across multiple organizations. Enable monitoring and alerts. Confirm backup/restore and rollback.

## Launch checklist
HTTPS; no secrets in repo or browser bundle; RLS and Storage tested; Auth/reset email verified; backups configured; error monitoring; safe logs; import limits; privacy/terms/support pages; rollback documented.
