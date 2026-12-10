# Product Requirements Document

## Vision
RIPPLE helps manufacturing and supply-chain teams understand operational dependencies, model disruptions, trace downstream effects and compare feasible recovery strategies. It is decision-support software; it does not autonomously execute purchases, shipments or factory changes.

## Users
MSME owners, factory managers, procurement teams, production planners, inventory/warehouse managers, logistics coordinators and organization administrators.

## Product principles
- Independent implementation; do not copy the old repository.
- Explainable, deterministic calculations before opaque AI claims.
- Human approval for consequential recovery decisions.
- Distinguish actual data, user estimates and simulated assumptions.
- Multi-tenant isolation enforced by database RLS.
- Dynamic data-driven maps, tables, imports and exports.
- No dead buttons, fake metrics or placeholder success states.

## P0 — first usable release
1. Public landing page.
2. Sign up, sign in, email confirmation, sign out and protected routes.
3. Forgot-password email and secure password reset.
4. Profile editing: name, job title/profession, organization details and avatar.
5. Organization/workspace onboarding and membership.
6. Dashboard with metrics derived from real active-organization data.
7. CRUD for suppliers, facilities, materials, products, routes, inventory and customer orders.
8. Interactive network map generated from persisted data.
9. CSV import wizard with preview, dynamic column mapping and validation.
10. CSV export of authorized records.
11. Disruption creation and scenario configuration.
12. Deterministic impact analysis with affected entities and traceable paths.
13. At least two recovery alternatives when data permits.
14. Scenario/recovery comparison.
15. Simulation history and detail pages.
16. Audit events for important actions.
17. Responsive layouts, empty/loading/error states.

## P1 — complete product capabilities
XLSX import/export; saved mappings; duplicate detection; data quality centre; supplier/material/facility/route disruptions; recovery draft/review/approval; reports; notifications; team invitations and role permissions; advanced filtering/search; configurable units/currencies; data export/deletion workflows.

## P2 — advanced
Optional SMS MFA; ERP integrations; external weather/transport feeds; natural-language explanations grounded in simulation results; advanced optimization; scenario templates and scheduled runs.

## Dashboard
Only after authentication and workspace selection/onboarding. Show real entity counts, open disruptions, recent simulations, critical dependencies, inventory/order indicators where data exists, recent activity and quick actions. If empty, show onboarding guidance rather than fabricated numbers.

## Non-functional
Responsive; accessible; tenant-isolated; server-side validation; pagination; UTC timestamps; useful errors; monitoring; documented backup/restore; no secrets in client code.

## Exclusions
No unimplemented live integrations; no claim that reconstructed sample data is official company data; no automatic operational execution; no fabricated savings or predictive precision; no mandatory SMS until provider and recovery flows are configured.

## Definition of done
End-to-end workflow works; data persists; server/database authorization exists; validation/loading/empty/error states exist; responsive and keyboard usable; automated tests cover critical behavior; no dead controls; documentation updated; meaningful commit created.
