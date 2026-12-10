# RIPPLE — Independent Requirements Starter Pack

This is a fresh product specification for an independently implemented RIPPLE platform. The previous hackathon repository is reference material only. Do not copy its source code, UI, components, architecture, database implementation or simulation implementation.

## Product
RIPPLE is a multi-tenant supply-chain intelligence platform for mapping dependencies, simulating disruptions, tracing downstream effects and comparing explainable recovery strategies. The first demonstration dataset may be a clearly labelled reconstructed Maharashtra dairy scenario; the product itself remains general-purpose.

## Stack
React + TypeScript + Vite; Tailwind CSS; shadcn/ui; Supabase Auth + PostgreSQL + Storage + Edge Functions; React Flow; Recharts; React Hook Form; Zod; Vitest; Playwright; Vercel.

## Contents
- `docs/01_PRODUCT_REQUIREMENTS.md` — PRD, users, scope, feature priorities and definition of done.
- `docs/02_USER_FLOWS.md` — authentication, onboarding, profile, import and simulation journeys.
- `docs/03_ARCHITECTURE.md` — frontend/backend boundaries and project layout.
- `docs/04_DATA_MODEL.md` — proposed data entities and tenancy rules.
- `docs/05_IMPORT_EXPORT.md` — dynamic dataset mapping, validation, import and export.
- `docs/06_SIMULATION_RECOVERY.md` — deterministic impact and recovery requirements.
- `docs/07_SECURITY_AUTH.md` — authentication, password reset, RLS and privacy.
- `docs/08_UI_UX.md` — interface and interaction requirements.
- `docs/09_TESTING.md` — tests and release gates.
- `docs/10_ROADMAP_GIT.md` — milestones and meaningful commit strategy.
- `docs/11_DEPLOYMENT.md` — setup and deployment checklist.
- `supabase/migrations/0001_initial_schema.sql` — schema draft, not a production-ready migration.
- `config/.env.example` — safe environment template.

## First steps
1. Create a new empty GitHub repository, suggested name `ripple-platform`.
2. Create a separate local folder; do not work inside the old project folder.
3. Extract this pack into the new folder.
4. Read the PRD and architecture.
5. Scaffold the new Vite React TypeScript app.
6. Create a new Supabase project and configure environment variables.
7. Review and test the SQL migration before applying it.
8. Implement one milestone at a time, test, then commit.

A requirements pack is not a finished application. Production readiness requires implementation, security review, tests, deployment configuration, backups, monitoring and user acceptance testing.
