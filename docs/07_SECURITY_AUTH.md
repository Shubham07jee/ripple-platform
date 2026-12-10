# Security, Privacy and Authentication

Use Supabase Auth email/password initially. Enable email confirmation. Configure exact production Site URL and allowed redirect URLs. Use official client session handling. Never store passwords or tokens in custom tables. Eye toggles on sign-in and sign-up. Implement recovery route. Rate-limit sensitive operations.

## Password reset
Use Supabase reset email with a fixed allowlisted redirect. Handle recovery session. Require new password and confirmation. Update via Supabase Auth. Show success only after backend confirms. Return to sign-in. Avoid revealing whether an email is registered.

## SMS
Email confirmation first. SMS MFA optional after choosing a supported provider and configuring sender/region, cost controls, rate limits, abuse protection and fallback. Never build fake OTP screens.

## Authorization
Enable RLS on every tenant table. Users access organization records only with active membership. Enforce roles in policies and trusted backend functions. Never rely on frontend guards. Never expose service-role keys to browser. Verify membership inside Edge Functions. Test cross-organization access.

## Secrets and privacy
Commit .env.example only. Keep service-role and third-party secrets server-side. Rotate accidentally exposed credentials. Restrict Storage paths. Define import file retention. Audit membership changes, imports, exports, simulations and approvals without logging secrets or unnecessary personal data.
