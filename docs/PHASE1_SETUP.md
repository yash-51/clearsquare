# Phase 1 foundation setup

Updated 11 November 2026. The application runs locally; Supabase is the hosted development backend. No deployment or GitHub connection is part of this batch.

## Local start

```sh
nvm use
npm ci
cp .env.example .env.local # only on a new computer; do not overwrite an existing local file
npm run dev -- --port 3001
```

Configure the project URL and publishable key in the ignored `.env.local`. Set `APP_URL=http://localhost:3001` for this development setup. Use `/login` for the workspace, `/dashboard/projects` for the protected project list and `/` for the preserved map prototype.

On this managed Mac, Node's default certificate store returned `SELF_SIGNED_CERT_IN_CHAIN` for the Supabase connection. Start with `NODE_OPTIONS=--use-system-ca npm run dev -- --port 3001` to include the operating system's trusted certificate authorities. This fixed the connection and the admin successfully signed in. Keep TLS verification enabled; do not use `NODE_TLS_REJECT_UNAUTHORIZED=0`. This flag is a local environment requirement, not a Vercel configuration requirement.

`SUPABASE_SECRET_KEY` is a server-only Supabase secret key, needed for the app's Send invitation action. It is optional for login, password recovery, reading projects and creating developer workspaces. Obtain it privately from the project's API Keys settings; never paste it into chat, put it in a `NEXT_PUBLIC_` variable or commit it. Restart the server after changing environment configuration.

## Database

`supabase/migrations/202611110001_foundation.sql` was applied to `apexplot-dev` through its SQL editor. All five application tables were verified to have RLS enabled: platform admins, organisations, memberships, projects and invitations. The private access-event table stores privileged workflow events.

For a fresh database, apply the migration as the database owner. For this existing development database, do not run it again. SQL Editor execution does not register a Supabase CLI migration-history entry. Reconcile the CLI history with this already-applied migration before adopting CLI `db push`; never reset the hosted database to resolve that discrepancy. The versioned SQL file is the source of truth for the schema.

## Auth settings

- Site URL: `http://localhost:3001`.
- Allowed redirect URL: `http://localhost:3001/auth/confirm` (exact match).
- Public sign-up: disabled; anonymous sign-in: disabled; email confirmation: enabled.
- Default email templates remain in use. Custom SMTP is not configured; Yash has no sending domain yet. Follow [email setup](EMAIL_SETUP.md) when a domain is chosen.

The app supports default invitation/recovery fragment links, PKCE recovery callbacks and the versioned custom token-hash templates. Fragment credentials are removed from the address bar and verified server-side when the user continues. Token-hash links require a form submission before verification so opening a link alone does not consume it. Password setup displays the verified account email.

The currently displayed Supabase Free dashboard requires custom SMTP or a paid option to edit templates. When a sender is configured, install `supabase/templates/invite.html` and `supabase/templates/recovery.html`. Keep the Site URL aligned with the running environment. Verify invitation and recovery email delivery with the intended recipients before external onboarding; the default sender is limited.

## First admin

Create the first application user through Supabase Authentication → Users → Add user → Create new user. The account owner enters and submits their own password privately. For this explicitly provisioned account, keep Auto confirm user enabled. This is separate from the Supabase dashboard account.

After the owner confirms that this is their platform-admin account, run `supabase/bootstrap-admin.sql` with that user's exact UUID. Only a verified Auth user can be assigned. Check that exactly the intended assignment exists; the all-zero placeholder intentionally assigns nobody. Never automatically promote the first person who signs in.

The first admin has already been provisioned in `apexplot-dev`. Sign-in and access to the Projects, Developer workspaces and Team & access screens were verified in Chrome on 11 November 2026. Do not rerun the bootstrap for an unrelated account.

The platform admin can create developer workspaces and invite owners or sales members. Owners can invite sales members in their own workspace. Invitations grant membership only after the matching Auth email is verified and the invitation is accepted. Repeated acceptance does not duplicate membership, and another invitation does not overwrite an existing role. Owners cannot modify owner invitations.

If email delivery fails, the pending invitation remains visible and can be retried or revoked. An existing account can sign in and accept pending invitations. Custom SMTP and the server secret key are required to complete real external invitation delivery from the app; do not report delivery as successful merely because a pending invitation row exists.

## Current scope

This batch provides the account/data foundation and basic workspace screens. Project content editing, source uploads, inventory, publishing and buyer enquiries remain later phases. The prototype geometry is still display geometry with alignment pending. There are no invented customer projects, prices or inventory records in the hosted database.
