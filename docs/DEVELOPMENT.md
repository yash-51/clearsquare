# Development conventions

Use Node 24 (`.nvmrc`) and the committed npm lockfile. Work locally on `codex/` branches. This workspace has no GitHub connection and must not push. The baseline prototype is commit `9e41cbe`.

## Module boundaries

- `src/app`: thin routes, layouts and route-specific rendering.
- `src/features/auth`: authentication flows, validation, verified session/access queries.
- `src/features/organisations`: workspace creation and invitations.
- `src/features/projects`: private project forms, queries, shared access checks and project navigation.
- `src/features/files`: scoped upload reservation/completion, metadata and private downloads.
- `src/features/project-content`: amenities/nearby forms and validated draft mutations.
- `src/features/layouts`: prepared-layout parsing, operator import, private revision preview and plan review.
- `src/features/dashboard`: shared workspace presentation and scoped styles.
- `src/features/viewer`: preserved prototype plus the reusable buyer viewer. `queries.ts` enforces authenticated preview access; `model.ts` maps workspace rows to a narrow presentation contract; `scene.ts` normalizes local display geometry. New map, project-information and plot-detail components use scoped styles and do not import the Crystal City fixture. Public publication reads remain future work.
- `src/features/alignment`: independent control-point evidence, uniform-fit diagnostics and an immutable draft workflow. No automatic geographic approval; authoritative mutation/access checks live in migration 008.
- `src/features/maps`: server-only Google session/imagery/Places adapters, explicit no-cache place search, authenticated bounded tile delivery, signed user-bound viewing allowances and a database-backed admin request budget. Pure geometry/provider-contract modules use injected transport for tests; no Google key or session is exposed to the browser.
- `src/fixtures`: Crystal City sample geometry and source fingerprint, separate from approved geographic data. `scripts/prepare-crystal-city.py --check` verifies the source-specific reconstruction and local topology using optional Python tooling (see `docs/LAYOUT_IMPORT.md`).
- `src/lib/supabase`: typed request clients and the isolated, server-only Auth administration client.
- `supabase/migrations`: ordered database changes; `supabase/templates`: versioned email templates for later SMTP configuration.

Keep data access out of client components. Server-only modules must import `server-only`. Pass narrow data objects to interactive components. A Supabase client belongs to one request, never a global shared server instance. Use the user's client for application queries so RLS applies; the secret-key client is only for guarded Auth administration.

## Access and mutations

Authenticate in each data operation or Server Action, not just in a layout. Database policies remain authoritative when someone calls the Data API/RPC directly. Never derive a role from user metadata, a form field alone, an email suffix or browser state. Membership and platform-admin tables establish access.

Validate at the server boundary; return useful, non-sensitive errors. Never log passwords, tokens, complete auth URLs or secret keys. Preserve passwords exactly rather than trimming them. Restrict post-auth destinations to an allowlist. Public viewer code must not gain private workspace data through a convenient shared query.

Write versioned migrations with explicit grants, RLS and cross-record constraints. Apply changes to development first. Do not introduce schema changes through an unrecorded dashboard table edit. Bootstrap platform-admin access through the reviewed SQL script, never public registration or a self-service role selector.

## UI and verification

Use semantic controls with visible labels, keyboard focus, pending states and error feedback. Keep styles scoped to a feature; buyer-map work and dashboard work must not alter one another accidentally. Prefer ordinary server-rendered screens and small client components. Add dependencies only for a concrete capability.

Run:

```sh
npm run format:check
npm test
npm run typecheck
npm run build
```

The database tests execute the actual migration in PGlite's PostgreSQL engine. They simulate Supabase's Auth identity adapter, not the application policies. They cover anonymous access, two organisations, admin/owner/sales permissions, direct RPC attacks and invitation lifecycle cases. PGlite does not include PostGIS: layout RPC/policy tests substitute only the private spatial validator. The actual PostGIS validator and revision workflow have separate hosted SQL checks in `supabase/checks/`. Hosted Auth/email/browser verification is separate and must be reported separately.

Keep tests focused on behaviour and boundaries. Review the changed workflow in the browser. Do not describe a template, screenshot, local test or successful build as proof of a deployed production workflow.


Visual placement uses `src/features/alignment/visual-model.ts` for the uniform transform and shares the existing MapLibre satellite component. Revision alignment UI defaults to the approximate workflow; independent control-point fitting remains separate. Migration 009 adds `save_visual_placement` to the append-only draft contract. No approved geometry is written. Migration 010 adds a private `day_limit` maintenance setting (1,000 normal, 2,000 for explicitly authorised development testing; currently enabled at Yash’s request). Restoring the normal limit retains the actual request count, including counts above 1,000; requests then stop until UTC reset. No application role has direct access to change that setting.


Map request ownership and measured behaviour are documented in [MAP_REQUEST_AUDIT.md](MAP_REQUEST_AUDIT.md). UI components delegate opening/reuse to `use-satellite-preview`, rendering/credits to `use-satellite-source`, and cancellation/coalescing to `tile-transport`/`in-flight`. The provider clients remain injected and testable. Changes to layout transform/opacity do not replace the raster source. Source imagery failures retain loaded content with an explicit-retry message; they do not start an automatic retry loop. Error diagnostics include only sanitized code/status, excluding URLs, credentials, tokens, coordinates and provider bodies.
