# RIPPLE

**Intelligent Supply Chain Disruption & Recovery Platform**

RIPPLE is a multi-tenant decision-support platform for mapping supply-chain dependencies, assessing disruptions, tracing downstream impact and comparing explainable recovery strategies. It is designed for manufacturing and supply-chain teams, especially small and medium-sized businesses.

> **Current status:** active application prototype with Supabase authentication, workspace onboarding, workspace switching, workspace and profile settings, and workspace-scoped Supply Network CRUD. The dashboard and several other modules still use illustrative sample data. Not all workflows have been fully verified in production. Do not treat sample metrics as live operational measurements.

## Technology

- React 19, TypeScript and Vite
- Tailwind CSS
- Supabase Auth and PostgreSQL with Row Level Security
- Recharts
- React Router
- React Hook Form and Zod

## Run locally

### Requirements

- Node.js LTS
- npm
- A Supabase project with the RIPPLE initial schema already applied

### Setup

1. Clone the repository.
2. Install dependencies:

   ```bash
   npm ci
   ```

3. Copy `config/.env.example` to `.env.local` in the repository root.
4. Set your Supabase project URL and publishable/anon key in `.env.local`.
5. Start the development server:

   ```bash
   npm run dev
   ```

6. Check the application before creating a production deployment:

   ```bash
   npm run lint
   npm run build
   ```

## Environment variables

| Variable | Purpose |
|---|---|
| `VITE_SUPABASE_URL` | Supabase project URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable key; legacy anon key is also accepted by the client |
| `VITE_SUPABASE_ANON_KEY` | Legacy-compatible alternative to the publishable-key variable |

Only browser-safe publishable/anon keys belong in `VITE_` variables. **Never put a Supabase service-role key, database password or private API secret in a browser environment variable.** Keep `.env.local` out of Git and out of shared ZIP files.

## Database

The existing baseline is `supabase/migrations/0001_initial_schema.sql`. If it has already been applied to your Supabase project, do not run it again. Use new, reviewed migration files for future schema changes.

To check the existing baseline without changing it, run:

`supabase/verification/0001_schema_health_check.sql`

The verification script checks expected tables, Row Level Security, policy counts and required functions. Review the results before building workflows on top of the database.

## Product principles

- Distinguish real organization data, user estimates and simulated assumptions.
- Keep impact and recovery calculations deterministic, traceable and testable.
- Do not present sample metrics as live facts.
- Validate recovery feasibility against known inventory, capacity, compatibility and lead-time constraints.
- Keep consequential actions under human approval.
- Enforce tenant isolation in PostgreSQL RLS and trusted backend operations, not only in the UI.
- Do not ship dead buttons or placeholder success states.

## Development roadmap

1. Application architecture, Supabase authentication and workspace onboarding (implemented; ongoing verification).
2. Organization-scoped supply-chain master data and CRUD (initial Supply Network implementation added; further testing and improvements pending).
3. Dynamic CSV import/export and data quality checks.
4. Interactive network digital twin.
5. Disruption modelling and deterministic impact simulation.
6. Constraint-aware recovery alternatives and human approval.
7. Reporting, audit history, notifications and production hardening.

See the `docs/` directory for product requirements, user flows, architecture, data model, simulation rules, security, authentication setup and release gates. Authentication setup: `docs/12_AUTH_IMPLEMENTATION.md`.
