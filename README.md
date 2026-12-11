# ApexPlot

## Current handover — 14 November 2026

For the current implementation and transfer setup, read [Technical handover](docs/TECHNICAL_HANDOVER.md) and [Installation guide for Codex on another PC](docs/INSTALLATION_GUIDE_CODEX.md). Older phase/status sections below are historical and may describe work completed since they were written.

Plot presentation and developer workspaces built with Next.js, React, TypeScript and Supabase. The Crystal City viewer is preserved while the product is implemented in phases.

## Run locally

Use Node.js 24, as pinned in `.nvmrc` and `package.json`.

```sh
nvm install
nvm use
npm ci
npm run dev -- --port 3001
```

Configure `.env.local` from `.env.example` on a new computer. Preserve the existing local environment file when continuing here. It is ignored by Git. See [Phase 1 setup](docs/PHASE1_SETUP.md) for Supabase configuration, migration history, first-admin provisioning and email requirements.

On this managed Mac, start with `NODE_OPTIONS=--use-system-ca npm run dev -- --port 3001`. This lets Node 24 use the system's trusted certificate authorities for the Supabase connection while preserving TLS verification. A computer without this certificate-chain issue can use the ordinary command above.

Open `http://localhost:3001/login` for the workspace or `http://localhost:3001/` for the buyer prototype. This is a local preview with a hosted development database, not a production deployment.

```sh
npm run typecheck
npm test
npm run format:check
npm run build
```

The production build uses Next.js's supported Webpack builder. Turbopack development works locally, but its production CSS worker hit a process-binding error in the development environment.

## GitHub and Cloudflare releases

Pushes and pull requests run the tests and typecheck in GitHub Actions. Publishing a non-prerelease GitHub release from a commit on `main` builds the OpenNext Worker and deploys it to the existing Cloudflare production Worker using `wrangler.preview.jsonc`.

The workflow reads the two public Supabase values from Actions variables and the Cloudflare deploy token from the `CLOUDFLARE_API_TOKEN` Actions secret. Configure server-only application credentials on the Worker. Review and validate any Supabase migrations before publishing a release that requires them.

Original site plans are stored outside Git. If you have the original Crystal City PDF, place it at `src/fixtures/source-plans/crystal-city-phase-iii.pdf` to run the optional source checksum test.

## Phase 1 foundation

- Cookie-based Supabase login/logout, password recovery and invitation-link handling.
- Protected dashboard, project directory/details and empty/error/loading states.
- Platform-admin workspace creation and guarded developer/sales invitations.
- Versioned migrations, organisation isolation, stable project IDs and restricted column updates.
- Database-verified roles, invitation expiry/revocation/acceptance, and private access-event logging.
- Strict TypeScript, repeatable formatting and PostgreSQL policy tests for two developer organisations.

The development migration is applied; its five public tables have RLS enabled. The first application's platform-admin sign-in and protected dashboard were verified in Chrome against the hosted development backend. Actual invitation email delivery still needs the server-only secret key and a suitable sender configuration; no email delivery is claimed from the implementation alone. The second batch adds responsive navigation, an account menu, accessible controls and clearer form feedback; Chrome desktop and 320/390-pixel previews are checked. Hosted developer/sales and email journeys remain pending. See [verified progress and remaining checks](docs/PHASE1_PROGRESS.md).

## Preserved buyer prototype

- Prepared plan geometry represented by 35 selectable parcels, covering 39 plot references.
- MapLibre WebGL plan viewer with overhead/perspective, zoom, rotate, north reset and project fit.
- Plot details and source-stated areas, number search, area filters and previous/next navigation.
- Browser-local shortlist and plot-specific links (on the current host).
- Mobile plot-details sheet, desktop sidebar, original PDF and project information.
- A 2D SVG fallback when WebGL is unavailable; search/list selection remains usable.

The preserved prototype’s satellite control still explains its pending connection. A separate private admin workbench now serves live Google imagery. Private project creation/editing and draft overviews are implemented; see [Phase 2 progress](docs/PHASE2_PROGRESS.md). Private PDF/CAD/photo/document uploads and amenities/nearby management are implemented. Operator imports of prepared local layouts, immutable revisions, stable plot IDs, PostGIS validation and private plan review are implemented; see [layout import](docs/LAYOUT_IMPORT.md). Lead submission, inventory editing, QR generation and publication remain later milestones. The original prototype uses a development fixture; the private buyer preview below reads validated database revisions. Public publication remains pending.

## Private buyer viewer

Validated project revisions now link to a database-backed preview at `/preview/projects/[id]/[revisionId]`. It uses the agreed dark full-screen map, floating mobile controls, plot details sheet, search/area filters, project-specific shortlist and curated project information. Preview access requires the same workspace permissions as the source revision; it is not a public project URL.

The map uses a normalized local display scene, independent of the restaurant pin. Google imagery is available in the separate private admin workbench; geographic alignment and buyer-viewer imagery remain pending. Availability stays Unknown; contact shortcuts do not record leads or reservations. Source originals never appear as buyer documents. See [Phase 3 progress](docs/PHASE3_PROGRESS.md).

## Structure and standards

Routes live in `src/app`, business modules in `src/features`, Supabase infrastructure in `src/lib/supabase`, and sample geometry in `src/fixtures`. See [development conventions](docs/DEVELOPMENT.md), [technical plan](docs/TECHNICAL_PLAN.md) and [UI direction](docs/UI_REFERENCE.md).

Use local Git only in this workspace. The original prototype is preserved in commit `9e41cbe`; Phase 1 work is on `codex/phase1-foundation`. No remote repository is connected. On another PC, use the lockfile and Node version, restore environment values privately, and connect to the existing Supabase development project. Do not reapply the migrations already executed through SQL Editor; reconcile Supabase CLI history before using `db push`.

## Source and accuracy

See [the source assessment](docs/SOURCE_ASSESSMENT.md). Parcel geometry is derived from the supplied PDF, not traced from satellite imagery. Areas are transcribed from its area statement and are not computed from the display transform. Plots 101–105 remain one unsplit block.

The original prototype uses local plan coordinates transformed around a landmark pin for display. The database-backed private viewer instead uses a neutral local display origin. Neither is an approved geographic placement. **The result is not geographically aligned or suitable for export as survey GeoJSON.** The map explicitly labels alignment as pending. Do not connect satellite imagery or publish without reviewing control points, orientation, scale and the current phase boundary with the developer.

Availability, price, facing and amenity completion were not supplied. The UI does not invent those facts. The preserved prototype’s sample PDF is public within this local app; private project uploads use scoped access, and a production release needs the developer's document-publication decision and tenant access controls.

## Next step: reviewed geographic alignment

Google setup and private imagery delivery are working. Platform admins can open `/dashboard/maps/preview` for place/address search, live satellite viewing, a viewing-location pin, overhead/perspective controls and attribution. The key stays server-only. Persistent request limits are 1,000 tile/viewport attempts per UTC day and 120 per minute, with a pause switch. These limits supplement billing alerts and do not guarantee a ₹500 bill ceiling. Follow [Google setup](docs/GOOGLE_MAPS_SETUP.md) and [Phase 3 progress](docs/PHASE3_PROGRESS.md).

1. Confirm the current phase boundary and matching plan corners using independent survey/CAD/GPS coordinates, including a fourth check point. The restaurant pin is a neighbourhood reference.
2. Use the [alignment preparation screen](docs/ALIGNMENT_PREPARATION.md) to save the independent coordinates and inspect fit diagnostics. Stored evidence drafts are implemented; placement review and approved overlays remain next.
3. Verify gestures and satellite alignment on physical Android/iPhone devices and a second independently prepared project.
4. Validate deployment egress restrictions, latency and bandwidth before connecting GitHub or deploying from the other PC.

No project layout was aligned or published by the private imagery batch.
Official references: [Map Tiles API](https://developers.google.com/maps/documentation/tile/2d-tiles-overview), [policies](https://developers.google.com/maps/documentation/tile/policies), [India pricing](https://developers.google.com/maps/billing-and-pricing/pricing-india).


The private revision alignment screen now includes approximate visual placement: position the prepared layout over satellite imagery with move, rotate, uniform size and opacity controls, then save a versioned private draft. See [layout placement](docs/ALIGNMENT_PREPARATION.md). Migration 009 stores visual drafts; migration 010 preserves request counts during an authorised temporary allowance increase/restoration. Nothing is published automatically.
