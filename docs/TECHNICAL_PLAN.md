# Plot Sales Viewer V1 Technical Plan

Prepared 11 November 2026. This is the implementation plan for extending the existing viewer into a product for multiple land developers. Phase 1 implementation is tracked in [PHASE1_SETUP.md](PHASE1_SETUP.md); this plan also describes later work that is not implemented yet.

Latest buyer UI update (14 November): compact mobile controls, a compass below the project identity, View/Status/Project actions, one Enquire entry point, on-demand plot cards, Project content navigation and combined availability/size filtering are implemented. See [Phase 4 UI refresh and verification](PHASE4_PROGRESS.md#buyer-ui-refresh-compact-map-controls). Contact forms, timed inventory refresh, nearby map markers and new perimeter/entrance decoration remain separate follow-up work; the current UI uses the existing draft data and contact links.

Phase 2 status: the first batch implements project creation/editing, typed draft content/display columns, conflict-aware saves and audited mutations. See [Phase 2 progress](PHASE2_PROGRESS.md). Private uploads and amenities/nearby forms are now implemented in the second batch; prepared layout revisions/import, stable plot identities, PostGIS checks and private plan review are implemented in the third batch. The corrected Crystal City Revision 2 now passes topology checks and awaits plan review. Geographic alignment and public viewer integration remain Phase 3 work.

Status: Phase 1 Batch 1 implemented locally, with its initial database migration applied to development. The first platform-admin sign-in and protected dashboard are verified. Authentication, workspace/project screens and guarded invitation workflows are in place; email delivery configuration and owner/sales browser checks remain pending. See [verified progress](PHASE1_PROGRESS.md). Batch 2 dashboard polish, keyboard navigation and Chrome responsive previews are implemented; physical-device and hosted email/account checks remain open. Google delivery and geographic alignment remain Phase 3 validation items.

The current code is a reusable first slice. Keep the working viewer, replace project-specific assumptions, and add the developer workflows around it. The product scope remains in [BUILD_BRIEF.md](BUILD_BRIEF.md); account setup and responsibilities are in [SETUP_CHECKLIST.md](SETUP_CHECKLIST.md). The buyer-facing visual target and captured desktop/mobile screens are in [UI_REFERENCE.md](UI_REFERENCE.md).

Use Git locally for history and worktrees. Do not add a GitHub connection or push from this workspace. The user plans to transfer the project to another PC before connecting GitHub and Vercel; keep setup reproducible with migrations, the lockfile and documented environment variables.

Phase 3 first batch now supplies a private, database-backed buyer preview at `/preview/projects/[id]/[revisionId]` with the agreed responsive map composition. It reads only validated local revisions and keeps publication/geographic alignment separate. See [Phase 3 progress](PHASE3_PROGRESS.md). The private admin satellite workbench now verifies Google delivery with attribution and persistent request controls (migrations 006/007). Private alignment evidence storage and uniform-fit diagnostics are implemented (migration 008); approximate visual placement is now implemented as the primary operator workflow (migration 009), while independent-coordinate verification, placement review, reviewed public imagery and two real-project/physical-device checks remain open. The later UI batch connects saved approximate placement to Google imagery in the admin-only private buyer preview, with shared road labels, illustrative amenity trees and responsive controls; owner/sales views still use the local plan. Migration 011 now separates development allowances into 10,000 image tiles, 500 metadata requests and 100 place searches per day, preserving earlier unclassified usage and the shared 120/minute limit. Billing alerts remain enabled.

The placement precision batch now restores the owner's saved site on refresh and opens it locked. Fine movement/rotation, numeric sizing, outline view, a full-screen workspace, two-direction source-dimension calibration and guided A/B/C matching with a withheld D check are implemented. These tools preserve source geometry and save approximate placement through the existing draft contract. Final site-corner correspondence and boundary review are the next alignment inputs; the current saved transform has not been replaced by a test fit.

## What carries forward

| Current code | Treatment in V1 |
| --- | --- |
| `src/features/viewer/components/plot-map.tsx` | Reuse selection, camera controls, polygon rendering and fallback. Accept project geometry as input; remove imports of one fixed project's data. Add the Google imagery integration after its technical check. |
| `src/features/viewer/components/project-viewer.tsx` | Reuse the buyer flow. Split details, filters, documents and enquiries into focused components. Load the published project by its permanent ID. |
| `src/app/globals.css` | Keep useful responsive patterns; establish colour, spacing, typography and motion tokens around the agreed dark, full-screen map reference. The current prototype's visual styling is not the final target. |
| `src/fixtures/crystal-city.ts` | Crystal City is preserved as a development fixture and first assisted import. Replace hard-coded project lookup with database queries in Phase 3. Its display coordinates must not become approved geographic coordinates. |
| Current tests | Retain source-data checks and add access, publication and enquiry tests as those features are built. |
| Browser shortlist | Keep anonymous shortlisting, with storage namespaced by project. A buyer account is outside V1. |

The original PDF is retained privately at `src/fixtures/source-plans/crystal-city-phase-iii.pdf` and excluded from deployment uploads. Source downloads require workspace access; buyer documents use the explicit publishing workflow. Existing labels are not permanent database identifiers; introduce stable plot UUIDs and retain aliases when migrating prototype links if needed.

## Product workflow and roles

Developer signs in → creates a project → uploads PDF/CAD and project information → our operator prepares the geometry → developer reviews the layout and placement → publishes → gets a permanent project URL and campaign QRs → receives plot-specific leads and maintains availability.

Buyers open published projects without signing in. An organisation owner manages its project content, team and publication. A sales member maintains inventory and leads within that organisation. A platform operator prepares layouts and helps onboarding; this privilege is assigned through a protected administrative process, never through public registration metadata.

Start with invited developer organisations. Public self-service registration, subscriptions and billing can follow the first customer pilot.

### Lean account and editing scope

Use one Supabase Auth login flow and one shared dashboard application with fixed roles. The initial roles are platform admin, developer owner and sales member. The route and available actions depend on the signed-in user's server-verified access. The channel partner pilot uses the same login and a project-scoped assignment.

| Role | V1 capabilities | Limits |
| --- | --- | --- |
| Platform admin, our team | Create developer workspaces/projects; manage onboarding; edit project forms; upload/prepare/import layouts; align and validate geometry; review and publish approved projects; support inventory and leads | Platform role is provisioned through a protected process and cannot be self-selected. Log privileged changes. |
| Developer, organisation owner | Edit their project details, contact information, images/documents, highlights, amenities and nearby places; upload source revisions; edit price and availability; review prepared layouts; publish validated content; manage sales users, campaign links and leads | Own organisation only. Geometry preparation and map alignment remain admin-assisted; uploading a new plan never silently replaces the live one. |
| Sales member | View their organisation's projects; update plot availability; manage lead stages, notes, follow-up and visit requests; use existing project/campaign links | No layout changes, branding, document publication, team permissions or publishing. Price editing stays with the developer in V1. |

Keep the initial screens small: Projects; a project form with Details, Files, Amenities/Nearby and Display tabs; Inventory; Leads; and Team/Campaigns where the role permits. Admin reuses those forms and adds the layout-preparation panel. Buyers do not need an account.

Developer customization is deliberately bounded: project name/logo, one accent colour, contact/WhatsApp details, approved text and content, gallery order, public-document selection, price visibility, preferred display area unit, and whether perspective is offered. Empty content sections are hidden automatically. Keep the viewer layout, button positions, status meanings and geometry validation consistent across projects. No drag-and-drop page builder, arbitrary CSS or individual template system in V1.

Phase 1 creates the protected platform-admin assignment and organisation memberships/roles with access policies; Phase 2 implements the shared forms and validated display settings; Phase 4 adds audited availability/price mutations and publishing; Phase 5 adds lead permissions. Test access at the database and server boundary, including direct requests from a sales account to an owner-only operation.

### Channel partner pilot (planned)

The developer owner invites a channel partner and assigns specific projects. The partner signs in through the shared login and uses three areas in the dashboard.

| Area | Partner capabilities |
| --- | --- |
| My Projects | View assigned projects, live plot availability, developer-approved prices and published brochures. Inventory is read-only for partners. |
| Share Link & QR | Copy a project-specific partner link and download its printable QR. Buyers open the public map without signing in. |
| My Leads | View enquiries assigned to the partner, record follow-up notes and update progress. |

When a buyer submits Enquire from a partner link, save the selected plot and partner attribution on the existing project enquiry. The form identifies the partner and project team who can follow up. The partner sees that record in My Leads. The developer and authorised sales team see it in the project inbox with the source partner visible. The standard project link sends enquiries to the project inbox without partner attribution. Developers and sales staff manage availability. The developer manages pricing and publishing.

Reuse the planned campaign link model for partner links. Associate each link with an active project assignment and give it an opaque, stable public code. Carry the code through plot selection and enquiry submission. Validate the code, project and active assignment server-side before saving attribution. Store the original referral separately from the current lead assignment so reassignment preserves the source. Project renames and republication preserve partner QR destinations. A disabled or unrecognised partner code opens the standard project view and submits a project enquiry without partner attribution.

Use the project's WhatsApp number by default. The developer can authorise an alternate WhatsApp number for a specific partner's project link. Resolve that number on the server from the active assignment. A click can open a prefilled chat. The Enquire form creates the saved, attributed lead.

Apply Supabase row-level security and server checks to project assignments, partner links and partner lead reads and updates. Limit partner queries to approved fields for assigned projects and their own assigned leads while access is active. Keep internal notes private to authorised project staff. The developer can revoke access and reassign follow-up. Verify the workflow with two partners on the same project and a second developer organisation. Cover direct requests for another partner's lead, inventory edits, duplicate submissions, disabled links and QR reuse after republication.

Start with project sharing and enquiry follow-up. Add site-visit requests next so the partner can request a visit and the developer or sales team can confirm it.

## Architecture

One Next.js application contains the public viewer, authenticated dashboard and Node.js route handlers. Supabase supplies PostgreSQL, Auth and Storage. Vercel hosts the application. Keep the current React, TypeScript, Tailwind and MapLibre foundation; add Supabase clients, form validation and accessible UI primitives as the relevant phase requires them.

The [open-source reuse shortlist](OPEN_SOURCE_REUSE.md) records reviewed map, document, CAD and CRM candidates. Reuse selected libraries/components within this architecture; no replacement application or new dependency has been adopted by that research.

Use server-rendered project metadata and a lazy-loaded interactive map. Developer mutations use authenticated server handlers and database access policies. Public reads return only a published, explicitly selected set of fields. Enquiries enter through a validated server endpoint, not an unrestricted public database insert.

Use PostGIS for approved geographic geometry and validation. Preserve source coordinates separately for layout preparation. Return GeoJSON to the viewer; uploaded PDF coordinates must not be interpreted as longitude/latitude. There is no separate Express service, MongoDB deployment, general job queue or automated CAD conversion service in the initial architecture.

Suggested application areas:

| Route | Purpose |
| --- | --- |
| `/login`, `/auth/callback`, `/reset-password` | Shared admin, developer and sales authentication and recovery |
| `/dashboard/projects` | Developer project list |
| `/dashboard/projects/[id]` | Project details, media and documents |
| `/dashboard/projects/[id]/layout` | Preparation status, preview and review |
| `/dashboard/projects/[id]/inventory` | Phone-friendly plot availability and prices |
| `/dashboard/projects/[id]/leads` | Leads, notes and follow-up |
| `/dashboard/projects/[id]/campaigns` | Campaign links and printable QR downloads |
| `/ops/projects/[id]` | Restricted assisted import and validation tools |
| `/preview/projects/[id]/[revisionId]` | Implemented authenticated buyer UI preview of a validated local revision |
| `/p/[publicId]` | Future permanent buyer destination, with optional plot/campaign parameters |
| `/api/enquiries` | Validated and rate-limited enquiry submission |

Extract reusable code into `src/features/viewer`, `projects`, `inventory`, `leads` and `src/lib/supabase` as those boundaries appear. Keep the Crystal City fixture under `src/fixtures`. Check installed Next.js documentation before introducing framework-specific auth and route conventions.

## Data model and access rules

| Records | Essential purpose |
| --- | --- |
| `platform_admins` | Protected platform privilege assignment: `user_id`, `created_at`, `created_by`; never writable by ordinary users |
| `organisations`, `memberships` | Developer ownership and roles, linked to Supabase Auth users; membership includes `organisation_id`, `user_id`, `role` (owner/sales), `created_at` |
| `invitations`, `private.access_events` | Phase 1 adds expiring/revocable email-to-workspace invitations and a protected record of privileged access actions |
| `projects` | Stable internal/public IDs, draft content, contact details, validated display settings and active published revision |
| `project_files` | Implemented unified private file register: source/photo/document kind, upload state, caption/order, buyer publication intent and recoverable archive |
| `layout_revisions` | Implemented immutable prepared local geometry, source reference, validation report, plan review state and reviewer; geographic alignment remains pending |
| `project_publications` | Immutable, explicitly public content/layout snapshots, linked to the approved layout revision; supports atomic publication and rollback |
| `plots`, `plot_geometries` | Implemented stable plot UUIDs keyed within each project; immutable revision-specific labels, aliases, source areas and local rings |
| `plot_inventory`, `inventory_events` | Available/Hold/Sold/Unknown, price, update time, updater and change history |
| `amenities`, `nearby_places` | Curated locations and Existing/Under construction/Proposed/Unconfirmed status |
| `campaigns`, `campaign_events` | Stable campaign IDs and separate visit, enquiry and WhatsApp-click events |
| `leads`, `lead_plots`, `lead_activities` | Buyer consent/contact/preferences, selected plot IDs, stages, notes and next follow-up |
| `notification_outbox` | Retryable lead-notification delivery without losing or duplicating the saved enquiry |

Every project-owned private record belongs to an organisation. Platform-admin assignments are protected platform records. Enforce membership through Supabase row-level security (RLS), Storage policies and server checks. Validate cross-record relationships so a plot, revision, asset or lead cannot point into another organisation's project. Test with two organisations from the first backend milestone.

Publish an immutable content/layout snapshot with a narrow public field list. Private contacts, leads, notes, source originals and unreleased revisions never appear in public responses. Make publication atomic: validate first, then switch the project's active revision in one transaction. Keep previous revisions available for rollback. Inventory changes independently and carries its actual update timestamp.

Stable plot IDs survive ordinary geometry or label edits. Splitting, merging or retiring a parcel requires an explicit mapping; old enquiries retain their original plot context. Printed QR URLs use an immutable public project ID on a domain we control. Renaming the project or publishing another revision does not change that ID. An unpublished project shows an appropriate unavailable page at the same address.

### Database work by phase

These are the intended core columns; the Phase 1 migration now defines its implemented subset, including invitations and access events. Later phases remain design-level. Use UUID primary keys, timestamps, explicit foreign keys and appropriate indexes. Project-owned rows carry `organisation_id` and `project_id` as applicable, with constraints that keep linked records within the same organisation/project. Supabase Auth owns credentials; do not create application password columns. Add tables only as their workflow is implemented.

| Phase | Tables and key columns | Required database behaviour |
| --- | --- | --- |
| 1 — Accounts | `platform_admins`: `user_id`, `created_by`, `created_at`. `organisations`: `id`, `name`, timestamps. `memberships`: `organisation_id`, `user_id`, `role`. `projects`: `id`, `organisation_id`, immutable `public_id`, `name`, draft `status`, `created_by`, timestamps. | Unique membership per organisation/user; owner/sales role constraint; protected admin assignment; cross-organisation RLS tests. Users are invited, with no public role selection. |
| 2 — Project content | Extend `projects` with `description`, `location_label`, `entrance`, approved public `contact_details`, `highlights`, validated `display_settings`. `project_files` (implemented): `id`, `organisation_id`, `project_id`, `kind`, `original_name`, `mime_type`, `size_bytes`, `upload_status`, `caption`, `sort_order`, `publish_requested`, `archived_at`, `uploaded_by`, `created_at`; object path derives from organisation/project/file UUIDs. `amenities`: `id`, `project_id`, `name`, `status`, `description`, optional `location`. `nearby_places`: `id`, `project_id`, `name`, `category`, `location`, optional `distance_value`, `distance_unit`, `distance_basis`. | Files stay private until explicitly included in a publication. Validate display settings and units. Amenity state is Existing/Under construction/Proposed/Unconfirmed; curated distances must identify what they measure. |
| 2 — Prepared layouts | `layout_revisions`: `id`, `project_id`, `revision_number`, `source_file_id`, `status`, `local_features`, `geographic_features`, `alignment_evidence`, `prepared_by`, `reviewed_by`, `reviewed_at`. `plots`: stable `id`, `project_id`, optional `retired_at`. `plot_geometries`: `id`, `plot_id`, `layout_revision_id`, `label`, `source_area`, `source_area_unit`, `dimensions`, `facing`, `local_geometry`, nullable geographic `geom`. | Keep source-space and geographic geometry distinct. Revision features include roads, boundary and amenity shapes. Plot labels/attributes belong to the revision so old published layouts remain consistent. A new upload creates a draft. |
| 3 — Map validation | Complete approved geographic geometry and alignment/review fields in the Phase 2 records; add needed spatial indexes and validation functions. | PostGIS validates geometry; reject invalid or mismatched project/revision links. Require reviewed alignment before satellite publication. No separate database per renderer or device. |
| 4 — Inventory and publication | `plot_inventory`: `plot_id`, `status`, optional `price_amount`, `currency`, `price_basis`, `version`, `updated_at`, `updated_by`. `inventory_events`: `id`, `plot_id`, `before_values`, `after_values`, `actor_id`, `created_at`. `project_publications`: `id`, `project_id`, `layout_revision_id`, public `snapshot`, `published_by`, `published_at`. Add nullable `projects.active_publication_id`. `campaigns`: `id`, `project_id`, immutable `public_code`, `name`, `channel`, optional `agent_user_id`, `is_active`. | Status includes Unknown. Optimistic inventory version checks; audited changes. Publication validates and switches the active pointer atomically. Snapshots include approved public plot details and asset references; changing inventory remains separate. Campaign URLs resolve through stable IDs. |
| 5 — Leads and events | `leads`: `id`, `project_id`, `campaign_id`, `publication_id`, buyer `name`, `phone`, optional `email`, `preferences`, `consent_at`, `stage`, `assigned_to`, `next_follow_up_at`, visit request/confirmation fields, `idempotency_key`, timestamps. `lead_plots`: `lead_id`, `plot_id`, enquiry-time `plot_snapshot`. `lead_activities`: `id`, `lead_id`, `type`, `note`, `actor_id`, `created_at`. `campaign_events`: `id`, `project_id`, optional `campaign_id`, `event_type`, `occurred_at`. `notification_outbox`: `id`, `lead_id`, `type`, `status`, `attempts`, `next_attempt_at`, `sent_at`. | Enforce unique submission keys within a project and unique lead/plot links. Save lead context and notification task in one transaction. Preserve enquiry-time plot details across future revisions. Keep buyer details out of analytics events. Public endpoints validate event type and project/campaign ownership. |
| 6 — Release checks | Apply the tested migrations and policies to production; verify indexes, public projections, Storage access and restore procedures. | No new feature schema is planned in this phase. Test anonymous, sales, owner and admin access, including two separate developer organisations. |

Define exact SQL types, checks and indexes in versioned migrations when implementing each phase. Use numeric money values, explicit area/price units and timezone-aware timestamps. Use JSON only for bounded content/settings, geometry preparation data and immutable snapshots; membership, plot identity, inventory and lead relationships remain relational. An asset's `publish_requested` flag is a draft choice, not by itself permission for public access.

## PDF and CAD onboarding

V1 accepts a file upload and starts an assisted workflow. It does not promise automatic extraction from every PDF or CAD drawing.

1. Upload source files directly to private Storage using scoped upload permission, with progress, file-type/size checks and retry handling. Save metadata and preparation status.
2. Operator inspects PDF vectors or prepares CAD with appropriate tools, exports clean geometry and a plot schedule, then imports them through the restricted screen. Never run unbounded CAD processing in a web request.
3. Validate labels, duplicate IDs, area units, closed polygons, self-intersections, unexpected overlaps and the relationship between parcels and roads. Use source-stated area as its own value.
4. Establish orientation and reliable geographic control points. Keep the transformation and evidence with the revision. Do not derive survey accuracy from a restaurant pin or a rough screenshot boundary.
5. Developer reviews the plot schedule, combined parcels, current phase boundary, entrance and placement. Mark geographic alignment approved only after that review.
6. Publish the approved revision and selected public assets. New uploads create drafts and do not silently replace the live map.

For Crystal City, the existing data is the first import candidate. The exact phase extent and geographic alignment still need confirmation; see [SOURCE_ASSESSMENT.md](SOURCE_ASSESSMENT.md). CAD is useful if it includes reliable geometry/control information, but is not a prerequisite for accounts or upload development.

### Plot dimensions on the buyer page

The Crystal City PDF is marked N.T.S. Use the printed figures or a developer-approved CAD or survey schedule as the source. Migration 020 adds editable source dimensions to each plot in a revision and backfills all 35 selectable parcels in Crystal City's reviewed revision.

In Layout → Revision, select a plot on the diagram or in the schedule to edit the printed dimensions. The field stores the measurements as display text, including units and side labels. Plot 128 shows 36 ft × 25 ft. Plot 106 shows its individual side lengths, and the 101–105 group shows its combined boundary measurements. Parcels without supplied measurements show “Dimensions unavailable”.

Publish a reviewed edition to show the saved dimensions alongside area in buyer Plot details on mobile and desktop. On an existing buyer edition, use Publish only plot dimensions to apply changes to its plot schedule independently of other draft content. Each edition captures its measurements at publication, and existing buyer links and QR destinations continue to identify the project.

## Google imagery integration

Google remains the selected imagery provider. Start by validating MapLibre with Google's official 2D Map Tiles API on this site: satellite clarity, legal attribution, supported zoom, camera behaviour and phone performance. This is a small technical check inside Phase 3 before integrating the final delivery path.

Correct the prototype setup assumption: website-referrer restrictions are not interchangeable across Google APIs. Google's security guidance lists Map Tiles API under web services and discusses IP restrictions and proxies for dynamic/cloud clients. Do not assume a `NEXT_PUBLIC_` tile key with website restrictions is a complete solution. [Google security guidance](https://developers.google.com/maps/api-security-best-practices).

The initial design is a bounded server-side tile/session gateway with a server-only key restricted to Map Tiles API. Validate the supported restriction/deployment configuration before release. Allow only the required Google endpoints, zoom levels and project extents; add request limits and quotas. Account for proxy bandwidth and latency on Vercel. Fetch and display required viewport attribution, renew sessions, and handle expired sessions and unavailable tiles. Do not persistently cache Google imagery as if it were our own geometry. [Official Map Tiles setup](https://developers.google.com/maps/documentation/tile/get-api-key) and [policies](https://developers.google.com/maps/documentation/tile/policies).

If the gateway's cost or latency is unsuitable, compare a Google Maps JavaScript SDK renderer before committing to the public integration. That decision can replace the map adapter while retaining project, plot, account and sales data. It does not change the selected imagery provider. Keep this implementation decision open until tested with the account configuration; the standalone plan remains usable meanwhile.

Phase 4 Batch 1 now provides audited availability editing and status-aware private previews. See [Phase 4 progress](PHASE4_PROGRESS.md). Batch 2 adds developer-only audited price editing and reviewed pricing CSV import/export. Live refresh and publishing remain subsequent batches.

## Phased delivery

Effort below is additional engineering time from this prototype, for one experienced developer working full-time with Codex, assisted layout preparation and one design system. It includes integration and verification, not just code generation. Ranges reflect concrete uncertainty in geometry integration and mobile behaviour; account waiting, survey clarification and preparation of additional customer projects are separate.

| Phase | Work and tangible result | Completion check | Estimated effort |
| --- | --- | --- | --- |
| 0 Plan and design baseline | This technical plan, screen list, ownership and setup checklist; agree dashboard and buyer UI direction | Scope and assisted upload workflow are clear | 0.5–1 day |
| 1 Accounts and foundation | Preserve a prototype baseline; add Supabase clients, migrations, protected admin role and organisation owner/sales memberships, invite/login/logout/recovery, shared design tokens, dashboard shell and local checks | Admin, developer and sales access differ correctly; neither developer organisation can read or change the other's records | 3–4 days |
| 2 Projects and uploads | Create/edit projects, private PDF/CAD upload, media/documents, amenity states, preparation status and operator geometry import/review | A developer can create a project and our operator can attach a validated draft layout | 3–4 days |
| 3 Real map and reusable viewer | Apply the agreed buyer UI reference; replace fixed imports with project data; Google integration check and delivery, approved geographic placement, plot focus, responsive gestures and selected-link behaviour | Two prepared projects render independently; reviewed overlays stay aligned through pan/zoom/tilt; mobile sheets and controls keep the selected plot usable | 3–4 days |
| 4 Inventory and publication | Mobile status/price edits, simple CSV import/export, conflict detection, timestamp refresh, atomic publishing, rollback, permanent URLs and campaign QRs | Publish a revision without changing printed QR; another open buyer session sees inventory updates | 3–4 days |
| 5 Enquiries and sales | Plot-specific form, preferences/consent/visit request, lead pipeline, notes/follow-up, email delivery, campaign metrics and CSV export | Duplicate submission retry creates one lead; selected plots and campaign arrive with it; email failure does not lose it | 3–4 days |
| 6 Pilot and launch | Real Android/iPhone testing, accessibility and map polish, deployment/domain, production configuration and restore/runbook checks | Developer completes the full upload-to-enquiry flow; end-to-end acceptance checks pass | 2–4 days |
| Follow-on Channel partner pilot | Project-scoped invitations, personal links and QR codes, attributed enquiries and partner follow-up | A partner and the developer see the same attributed enquiry through their respective views, with partner access enforced at the database | Estimate after core pilot |

The planning range for Phases 0–6 is about **18–25 additional working days**, revisited after Phases 2 and 3 using actual results. A login screen or form can be generated quickly; organisation isolation, drawing alignment and reliable publication need integration and review. We can build the accounts and upload workflows while Google setup is pending.

Each phase ends with runnable code, the relevant checks and a short explanation of what works. Review the result and incorporate corrections before expanding the next milestone. This plan does not require a full rewrite or a single large implementation pass.

## Enquiry and inventory behaviour

Enquiry submission validates the published project, selected plot IDs and campaign on the server and derives organisation ownership there. Generate an idempotency token for retries. Save the lead, plot links and notification outbox together; retry notification independently. A WhatsApp click is an outbound intent event, not proof of a submitted enquiry or a delivered WhatsApp message. V1 uses ordinary WhatsApp links, not the WhatsApp Business API.

Start the lead stages at New, Contacted, Visit requested, Visit completed, Won and Lost. A requested visit remains unconfirmed until a salesperson confirms it. Follow-up timestamps are visible in the dashboard; automated WhatsApp/SMS sequences are deferred.

Inventory updates use optimistic conflict detection and an audit record. Buyers refresh inventory every 30 seconds while viewing the page and when returning to the tab. Show the stored update time and a stale/offline state when refresh fails. Do not turn an unknown status into Available. A Hold is inventory information, not a payment or reservation guarantee.

## Quality and release checks

Target a useful initial screen within roughly 3 seconds on the agreed mid-range Android/4G test setup, and fluid map gestures around 45–60 fps where the device supports them. These are targets to measure, not claims about the prototype. Use a representative 500-plot fixture as well as Crystal City; shift dense labels to map layers or level-of-detail display if DOM markers become a bottleneck.

Lazy-load the map, compress images, keep geometry separate from frequently changing availability, avoid React updates on every camera frame, and honour reduced motion. Mobile map gestures must not trap ordinary page scrolling. Provide a usable list/2D fallback for WebGL problems and loading, empty, offline and error states throughout the application.

Checks accompany each phase: type/build validation, migration and RLS integration checks, source-data validation, and browser checks for the new workflow. Before launch verify anonymous access, cross-organisation isolation, failed/retried uploads, public-document choices, retained QR links, concurrent inventory edits, duplicate enquiry retries and notification recovery. Test actual Android Chrome and iPhone Safari; desktop emulation alone does not establish phone performance.

Use a development Supabase project initially and a separate production project before real buyer data. Migrations and policies live in Git and are exercised on development first. Configure production auth redirects, SMTP, secrets, backups/restore, error reporting and usage alerts. Vercel preview deployments use development resources, never production service credentials. Review the commercial hosting plan before deployment. [Vercel plan scope](https://vercel.com/docs/plans/hobby).

## Immediate implementation slice

Phase 1 Batch 1 now supplies migrations, protected admin/owner/sales access, sign-in and basic workspace screens. The first admin dashboard is verified. Complete the remaining account/email checks recorded in [PHASE1_PROGRESS.md](PHASE1_PROGRESS.md) before closing Phase 1; Batch 2 dashboard polish and responsive Chrome checks are implemented. The buyer prototype remains available. Use the captured Spacer mobile and MapBhoomi desktop references when the buyer viewer is rebuilt in Phase 3.

### Buyer UI refinement — 14 November 2026

Charcoal/ivory/amber buyer UI, compact two-row mobile controls, a location panel using saved placement, a bearing-aware compass, and explicit rotate/tilt controls are implemented. Development-only `?sample=1` demonstrates statuses and prices without persisting sample records; production ignores it. Availability editing uses four labelled native radio choices and an explicit save. Camera controls, location presentation, sample data, and the status picker live in separate modules.

### Public publication and enquiry implementation — 14 November 2026

Phase 4's stable anonymous buyer URL, explicit immutable publication, revocation/restore, public inventory/files and approximate satellite access are implemented. Public lead intake and a leased, idempotent notification outbox are implemented. Email provider/recipient/worker configuration and delivery verification are pending, as requested. This is not an internet deployment or a claim of production readiness. Current details and release boundaries are in [PUBLIC_PUBLISHING_AND_ENQUIRIES.md](PUBLIC_PUBLISHING_AND_ENQUIRIES.md).
