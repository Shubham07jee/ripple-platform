# Architecture

## Stack
React + TypeScript + Vite; Tailwind + shadcn/ui; React Router; TanStack Query; React Hook Form + Zod; React Flow; Recharts; Supabase Auth/Postgres/Storage/Edge Functions; Vitest + Playwright; Vercel.

## Suggested layout
src/app (providers/router), src/components, src/features/{auth,onboarding,dashboard,organizations,suppliers,facilities,materials,inventory,routes,orders,network,disruptions,simulations,recovery,imports,exports,reports,profile,settings}, src/lib, src/schemas, src/types, src/styles.
supabase/migrations, supabase/functions, supabase/seed.
tests/unit, tests/integration, tests/e2e.

## Boundaries
UI does not contain complex simulation algorithms. Keep simulation logic in a pure, deterministic domain module where possible. Server operations independently validate inputs and authorization. Never trust a client-supplied organization_id without checking membership. RLS is mandatory; hiding buttons is not authorization. Graph UI is a view of persisted data, not the source of truth. Estimates carry units, currency, provenance and assumptions.

For larger simulations use queued/background execution with status tracking. Store engine version and input snapshot for reproducibility. Keep development and production Supabase projects separate.
