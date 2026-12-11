# Phase 1 — foundation and dashboard

Verified 11 November 2026. This is local application development against the hosted `apexplot-dev` backend, not a production release.

## Implemented

- Preserved the buyer prototype in local commit `9e41cbe`; isolated its components and sample geometry from workspace modules.
- Added typed Supabase request clients, server-side authentication and protected project/workspace routes.
- Added login, logout, password recovery/setup and invitation-link handling with validation, pending and error states.
- Added basic platform-admin workspace creation and guarded developer-owner/sales invitation forms.
- Applied the foundation migration: `platform_admins`, `organisations`, `memberships`, `projects`, `invitations`, plus private access-event logging.
- Enforced organisation access and role restrictions through explicit database grants, RLS and checked RPCs. Stable public project IDs exist; projects remain drafts.
- Provisioned the first application admin after the account owner's explicit confirmation.

## Verification

| Check | Result |
| --- | --- |
| Tests | 21 passed: 12 PostgreSQL policy/workflow tests, 5 auth/access tests, 4 existing geometry tests |
| TypeScript, formatting, production build | Passed |
| Hosted schema | Five public application tables confirmed with RLS enabled |
| Hosted anonymous access | All five table endpoints denied anonymous reads |
| Local protected routes | Anonymous project dashboard request redirects to login; private routes use no-store headers |
| Live admin sign-in | Successful against hosted Supabase; Projects, Developer workspaces and Team & access inspected in Chrome |
| Browser proof | `tmp/phase1/admin-dashboard.png` and `tmp/phase1/database-rls.png` (local, ignored by Git) |

The first login attempt exposed a local certificate-store issue. Node 24's `--use-system-ca` flag fixed the connection while preserving TLS validation. Authentication failures caused by a network/service outage now have a separate message from rejected credentials. See [setup instructions](PHASE1_SETUP.md).

The PostgreSQL tests execute the versioned migration in PGlite with a minimal Auth identity adapter. They do not substitute for hosted invitation/recovery email tests or signed-in browser tests for developer and sales accounts.

## Remaining before closing Phase 1

1. Configure the server-only invitation key and a suitable SMTP sender; verify actual invitation and password-recovery delivery and acceptance.
2. Verify owner/sales browser journeys using separate test accounts. The database permission boundaries already have automated coverage.
3. Complete real-device Android/iPhone checks before launch. Batch 2 desktop and responsive Chrome checks are recorded below.

At the end of Phase 1, no customer workspaces, projects or inventory records had been created. Phase 2 later adds a clearly labelled development workspace and verification draft; see [Phase 2 progress](PHASE2_PROGRESS.md). The current buyer page remains a local fixture. Project forms, PDF/CAD uploads and Storage belong to Phase 2; Google imagery and geographic alignment belong to Phase 3.

Git stays local. No remote, push, GitHub connection or deployment is part of this batch. Keep `.env.local` private when transferring computers. The initial migration was applied through SQL Editor, so reconcile its CLI migration history before using `supabase db push`.


## Batch 2 — dashboard and mobile pass

Implemented and browser-checked on 11 November 2026:

- Compact mobile brand/account header and navigation tabs; desktop sidebar with an active-page indicator. Shared navigation remains role-aware.
- Account menu with verified identity/role, Change password and a pending state for Sign out. Escape closes it and restores summary focus; clicking outside closes it.
- Keyboard skip-to-content link, readable 16px form inputs, minimum 44px primary navigation/action targets, wrapping names and reduced-motion support.
- Improved summary/empty states. Team setup links to workspace creation when there are no workspaces; invitation sending is disabled when server credentials are absent.
- Check invitations now shows pending, error and success/no-invitation feedback; successful acceptance refreshes the workspace layout. Revoke and sign-out controls also show pending states.
- Password setup has a Back to workspace link. Mobile authentication pages no longer stretch the branding panel above the form.

Browser verification: signed-in admin Projects at desktop and 390/320 CSS pixels; Workspaces and Team pages at 320; Account → Change password → Back to workspace; no-pending-invitation RPC feedback; keyboard Tab → Skip to content → main action, plus Space/Escape on the account menu. The signed-out login was also checked at 320 pixels, where the document width equals the viewport and visible inputs render at 16px. Viewport overrides were reset afterwards. Screenshots are in `tmp/phase1-batch2/` (ignored by Git). These are Chrome responsive previews, not real-device Safari/Android performance measurements.

The existing 21 tests, TypeScript check, formatting check and production build pass. No database schema change or new dependency was needed. The buyer map styling is unchanged in this batch.

Yash has no sending domain yet. [EMAIL_SETUP.md](EMAIL_SETUP.md) documents the proposed Resend setup, exact Supabase SMTP fields, separate server invitation key, local callback limitations and the remaining owner/sales/recovery checklist. No email provider or external onboarding was silently configured. Full Phase 1 acceptance remains open for those hosted email/account journeys.
