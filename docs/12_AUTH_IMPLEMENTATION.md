# Authentication and Workspace Onboarding — Phase 1

This implementation adds a Supabase-backed entry flow to the existing dashboard. It does not replace or rerun the initial database migration.

## Implemented in the application

- Email/password sign-up and sign-in.
- Password visibility toggle.
- Sign-up display name stored in Supabase Auth metadata; the existing `handle_new_user` trigger creates the profile row.
- Email confirmation messaging when Supabase requires confirmation.
- Privacy-safe forgot-password confirmation.
- Password recovery through the Supabase recovery session and `updateUser`.
- Session restoration and sign-out.
- Workspace onboarding through the existing `create_organization(text, text)` RPC.
- First workspace creator becomes owner through the database function.
- Workspace membership and organization lookup using the existing RLS policies.
- Workspace picker when the signed-in user belongs to multiple organizations.
- The dashboard workspace and user labels now use authenticated data rather than the old Northstar demo identity.

## Supabase dashboard configuration

In Supabase Dashboard → Authentication → URL Configuration:

1. Set the local development Site URL to `http://localhost:5173` while testing locally.
2. Add `http://localhost:5173/**` to Redirect URLs.
3. Add the exact deployed application URL and its required redirect pattern before testing on the deployed site.
4. Keep email confirmation enabled for normal account creation.

The app redirects sign-up confirmation and password recovery to the application origin. Supabase must allow that origin in its redirect URL list. Configure a working email sender in Supabase Auth before relying on email delivery.

## Local environment

Copy `config/.env.example` to `.env.local` in the repository root and set:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_BROWSER_SAFE_PUBLISHABLE_KEY
```

The client also accepts `VITE_SUPABASE_ANON_KEY` for existing projects. Never use a service-role or secret key in a `VITE_` variable.

## Manual smoke test

Use a dedicated test email address, not a real user's production account.

1. Open the local app and create an account with name, email, password and confirmation.
2. Confirm the email using the received link.
3. Sign in and create a test workspace.
4. Confirm the workspace appears in the sidebar and the signed-in user's name/email appear in the profile area.
5. Sign out, then sign in again. The session should restore and the same workspace should load.
6. Use Forgot password, open the email link, set a new password and sign in with it.
7. Create a second test organization only if you want to test the workspace picker.
8. Sign out and verify the protected dashboard is no longer visible.

## Important limitations

- Workspace and profile settings are now available. Invitations, MFA, account deletion, avatar storage and advanced organization administration are not included yet.
- Supabase RLS remains the actual authorization boundary. Hiding UI elements is not a substitute for database policies.
- The existing dashboard still contains illustrative sample metrics and placeholder modules. Authentication does not make those metrics real.
- Run `npm ci`, `npm run lint` and `npm run build` before committing changes. The application build has been verified successfully during development; run the checks again after future changes.
