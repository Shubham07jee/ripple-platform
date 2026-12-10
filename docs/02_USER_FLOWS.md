# User Flows

## Entry
Public landing → Sign in/Create account → authenticated session → workspace onboarding if needed → dashboard.

## Sign-up
Collect name, email, password and confirmation. Provide eye toggle. Validate. Create account through Supabase Auth. Send email confirmation if enabled. Verify link, complete onboarding, create/join organization, then dashboard. Handle duplicate email, weak password, rate limits and network failures.

## Sign-in
Email/password with eye toggle → Supabase Auth → handle unverified email → resolve memberships → select workspace if multiple → dashboard. If no workspace, show onboarding.

## Forgot/reset password
Forgot link → enter email → request Supabase reset email with fixed allowlisted redirect → privacy-safe confirmation → open email link → recovery route/session → enter and confirm new password → update through Supabase Auth → success only after backend confirmation → return to sign-in → verify new password works. Configure exact Site URL and redirect allowlist.

## Profile
Edit display name, profession/job title, optional phone, timezone and avatar. Restrict file types/sizes. Avatar storage must be protected. Profile editing must not grant the user role or membership changes.

## Import
Select entity → upload → detect headers/types → preview → map source columns to target fields → validate → review errors → confirm → import → summary and downloadable error report.

## Simulation
Select network → create disruption → configure affected entity/severity/duration/assumptions → validate → run analysis → view impact map → generate recovery alternatives → compare → save draft → human review/approval.

## Session
Protected routes require a valid session. Logout clears app state. Handle expired/revoked sessions safely.
