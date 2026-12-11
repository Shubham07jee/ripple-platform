# RIPPLE — Project Start Here

RIPPLE is an in-progress, multi-tenant supply-chain intelligence platform for mapping dependencies, simulating disruptions, tracing downstream effects and comparing explainable recovery strategies.

## Important project state

This repository is the active implementation. Preserve its existing code and database foundation; do not create a replacement repository or reset the project as a default step.

The initial database migration is:

- `supabase/migrations/0001_initial_schema.sql`

If this migration has already been applied to the connected Supabase project, **do not execute it again**. Verify the existing schema with:

- `supabase/verification/0001_schema_health_check.sql`

Future database changes must be incremental, reviewed migrations. Never make destructive schema changes without a backup and an explicit review.

## Product

RIPPLE is a general-purpose supply-chain decision-support platform, initially focused on manufacturing and MSMEs. A reconstructed regional dataset may be used for demonstration only when it is clearly labelled; it must not be represented as a real company's operational data or as an official partnership.

The platform helps teams:

1. Map suppliers, materials, facilities, routes, inventory and orders.
2. Record disruptions and configure scenarios.
3. Trace downstream effects through persisted dependencies.
4. Compare feasible, explainable recovery alternatives.
5. Review and approve consequential recovery plans manually.

RIPPLE does not autonomously place purchases, change shipments or alter factory operations.

## Stack

React + TypeScript + Vite; Tailwind CSS; React Router; Supabase Auth + PostgreSQL + Storage + Edge Functions; Recharts; React Hook Form; Zod. React Flow, TanStack Query, Vitest and Playwright are planned additions and must be added only when their implementation milestone begins.

## Local setup

1. Install Node.js LTS and Git.
2. Clone this repository and run `npm ci`.
3. Copy `config/.env.example` to `.env.local` at the repository root.
4. Add the Supabase project URL and browser-safe publishable/anon key.
5. Run `npm run dev`.
6. Before committing, run `npm run lint` and `npm run build`.

Never commit `.env.local`, service-role keys, database passwords or private API secrets.

## Development order

Build complete vertical slices rather than disconnected screens:

1. Application architecture, Supabase authentication and workspace onboarding (implemented).
2. Workspace-scoped Supply Network data management (initial CRUD implementation added; testing and refinement ongoing).
3. Disruptions and simulations modules (initial interfaces implemented; data integration and verification ongoing).
4. Recovery planning (initial interface implemented; recovery logic and persistence still need development).
5. Data import/export, validation and data quality.
6. Persisted interactive supply-chain graph and dependency tracing.
7. Deterministic disruption impact analysis and constraint-aware recovery alternatives.
8. Reports, audit history, notifications, automated testing and deployment hardening.
A requirements document is not evidence that a feature has been implemented. Every completed feature must persist data where appropriate, enforce authorization, handle loading/empty/error states and have meaningful tests.
