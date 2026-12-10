# Roadmap and Git Workflow

Build vertical slices: finish a small workflow across UI, validation, backend and tests before starting the next. This is faster to verify than building screens disconnected from backend.

## Milestones
M0 repository/foundation: new repo, Vite app, lint/format/typecheck/test, design tokens.
M1 authentication: shared layout, sign-up/sign-in, eye toggles, email verification, reset password, protected routes, tests.
M2 workspace/profile: organizations, memberships, RLS, profile, avatar.
M3 data: suppliers, facilities, materials, inventory, routes, orders, CRUD, CSV mapping/import/export.
M4 digital twin: persisted graph, relationships, validation and interactive map.
M5 simulation: disruption builder, deterministic propagation, impact and run history.
M6 recovery: constraint checks, alternatives, comparison, human approval.
M7 completion: reports, notifications, audit, XLSX, accessibility, performance, security, deployment.

## Meaningful commit examples
1 chore: initialize independent ripple application
2 chore: configure lint formatting and type checks
3 feat: add application routing and shell
4 feat: add shared authentication layout
5 feat: implement sign up validation
6 feat: implement sign in and password visibility
7 feat: add email verification handling
8 feat: add password recovery request
9 feat: implement password reset route
10 test: cover authentication journeys
11 feat: add organization onboarding
12 feat: enforce organization membership policies
13 feat: add editable user profile
14 feat: add secure avatar upload
15 feat: add supplier management
16 feat: add facility and material management
17 feat: add inventory and route management
18 feat: add order management
19 feat: add CSV import preview
20 feat: add configurable column mapping
21 feat: add import validation report
22 feat: add filtered data export
23 feat: render graph from persisted network data
24 feat: validate network relationships
25 feat: add disruption scenario builder
26 feat: implement deterministic impact propagation
27 test: cover graph propagation edge cases
28 feat: persist simulation runs
29 feat: generate constraint-aware recovery options
30 feat: add recovery comparison
31 feat: add human approval workflow
32 feat: add simulation history and audit timeline
33 feat: add operational reports
34 test: add critical product E2E journeys
35 fix: resolve production readiness issues
36 docs: add deployment runbook

Commit coherent tested changes; never create empty/artificial commits. Push regularly. Never commit secrets or private datasets.
