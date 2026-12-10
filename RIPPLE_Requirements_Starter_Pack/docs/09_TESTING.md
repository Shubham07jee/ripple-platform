# Testing and Release Gates

## Layers
Unit tests for calculations, validators, mapping transforms and simulation. Component tests for forms, password toggles and import wizard. Integration tests for Supabase and RLS in a safe project. Playwright E2E for critical journeys. Manual responsive, accessibility and email-flow checks.

## Required journeys
1. Sign-up → email verification → onboarding → dashboard.
2. Sign-in → dashboard.
3. Eye toggle on both auth forms.
4. Forgot password → email → reset → sign-in with new password.
5. Invalid credentials and unverified email errors.
6. Cross-organization access denied.
7. Profile and avatar update.
8. Alternate CSV headers mapped and imported.
9. Invalid rows reported; valid rows persist.
10. Filtered authorized export.
11. Graph generated from persisted data.
12. Deterministic disruption impact.
13. Recovery alternatives compared.
14. Draft and role-protected approval.
15. Logout and protected-route behavior.
16. Mobile/tablet/desktop.

Release gates: typecheck, lint, unit/integration/E2E pass; no known critical/high security issue; RLS and Storage tested; Auth redirects verified; backups and restore plan; monitoring; no fake metrics/dead buttons; privacy, terms and support information reviewed.
