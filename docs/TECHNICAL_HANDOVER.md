# ApexPlot — current technical handover

Current verification: see [resumption review, 21 November 2026](RESUMPTION_REVIEW_2026-11-21.md) for live RLS, staging/application checks, current published content and the remaining sequence.

Demo follow-up: [reliability tests, 21 November 2026](DEMO_RELIABILITY_2026-11-21.md) records restored batch saves, a Closed fictional enquiry, mobile checks, and local-only timestamp and map-recovery fixes. The map fix adds bounded cooldown retries, cancellation-aware queuing and a mobile Retry map control; it has not been deployed.

Approved live configuration follow-up: the stable staging hostname now has a Vercel protection exception, while ApexPlot sign-in still protects private routes (verified anonymously in Chrome). The reviewed buyer snapshot `2126a937` includes the configured Crystal City Sales WhatsApp contact. Public enquiry receipt `656A5553` reached the correct WhatsApp Share screen; the fictional lead was saved Closed. No code deployment or outbound message was performed. See the same reliability report for exact scope and evidence.


Working-tree status updated: 15 November 2026 (Asia/Kolkata). Read this and [INSTALLATION_GUIDE_CODEX.md](INSTALLATION_GUIDE_CODEX.md) before continuing on another computer. These describe the current working tree; earlier phase documents contain historical statements that have since been superseded. The ZIP exported on 14 November is an earlier source snapshot, not a Git commit or database backup; it does not include later local changes or hosted account provisioning.

## 1. Product and verified state

ApexPlot provides private developer workspaces and a map-based public buyer viewer for land projects. It runs locally against a hosted Supabase development backend. A production website has not been deployed.

Implemented:

- Password login/logout, invitation acceptance, password setup/recovery flows and platform-admin / developer-owner / sales membership boundaries.
- Workspace and project management, private source uploads, photo/document selection, amenities and nearby-place forms.
- Assisted prepared-layout import, immutable revisions, stable plot identities, topology checks, source areas independent of display geometry and plan review.
- Saved approximate satellite placement, bounded Google satellite delivery, mobile/desktop viewer, plot search/filtering/shortlist, status colours, plot details, nearby pins when coordinates exist, and location/entrance presentation.
- Audited availability and price editing, pricing CSV workflow, optimistic conflicts and visible/online live buyer inventory refresh.
- Explicit publication review, immutable public editions, stable buyer URL, unpublish and restore of earlier editions.
- Public/private enquiry forms, required consent, private lead dashboard, follow-up status and optional WhatsApp handoff after saving.
- Durable notification outbox, private notification-recipient setting, provider adapter and retry worker. Actual outbound email delivery is not configured or verified.
- Original procedural tree artwork, illustrative garden paving/seating and approximate yellow display outline.

Latest full automated verification: **154 tests passed**, TypeScript, Prettier, whitespace checks and production build passed. Browser checks covered an anonymous public buyer load, satellite/attribution, a public enquiry save and its authenticated dashboard record, and missing-email configuration feedback. Separate developer/sales sign-ins, route restrictions and additional hosted database permission checks passed on 15 November; the focused access/database suite passed 54 tests. Real-phone performance and actual email delivery remain unverified.

## 2. Stack

| Component | Version / approach |
|---|---|
| Runtime | Node.js 24.x, pinned by `.nvmrc` and package engines |
| Framework | Next.js 16.4.6 App Router, React 19.3.1 |
| Language | TypeScript 7.0.2, strict mode |
| Map | MapLibre GL 6.17.0, react-map-gl 8.1.3 |
| Backend | Supabase Auth, Postgres/PostGIS and private Storage |
| Validation | Zod 4.6.7 |
| Tests | Node test runner, tsx and PGlite 0.5.16 |
| Build | Turbopack development; production uses `next build --webpack` |

`package.json` and `package-lock.json` are authoritative. Use `npm ci`; do not regenerate the lockfile or upgrade dependencies as part of installation. Installed Next.js documentation is under `node_modules/next/dist/docs/`. `AGENTS.md` requires reading the relevant installed guide before writing application code.

## 3. Code map

| Path | Responsibility |
|---|---|
| `src/app/(account)` and `src/app/auth` | Login, recovery and invitation callback routes |
| `src/app/dashboard` | Protected workspace routes and administration |
| `src/app/preview/projects/[id]/[revisionId]` | Authenticated buyer preview |
| `src/app/p/[publicId]` | Anonymous published buyer page, inventory, assets and map endpoints |
| `src/app/api/internal/enquiry-notifications` | Bearer-protected notification worker endpoint |
| `src/features/auth`, `organisations`, `projects` | Identity, workspace roles and project access |
| `src/features/files`, `project-content`, `layouts`, `alignment` | Private files, content, import/review and approximate placement |
| `src/features/inventory` | Audited status/price changes and pricing CSV |
| `src/features/viewer` | Buyer composition, map camera, scene/geometry, filters and artwork |
| `src/features/publishing` | Publication review/actions, anonymous DTO, origin checks and public map capability |
| `src/features/enquiries` | Form validation, idempotent submission and private follow-up UI |
| `src/features/notifications` | Notification configuration, leasing/dispatch, Resend adapter and settings |
| `src/lib/supabase` | Cookie-bound, cookie-free public and narrowly used admin clients; database types |
| `supabase/migrations` | Ordered schema, constraints, RLS and checked RPCs |
| `supabase/checks` | Hosted verification SQL; inspect each before running |
| `tests` | Contract, geometry, polling, RLS and provider tests |

Routes should stay thin. Keep validation/models, server access/mutations, UI components and styles separated. Never import server credentials or server-only modules into browser code.

## 4. Roles and access boundaries

| Role | Scope |
|---|---|
| Platform admin | All developer workspaces; operator imports/alignment; administrative access |
| Developer owner (`owner`) | Own workspace's projects, content, pricing, publication, leads and sales invitations |
| Sales (`sales`) | Own workspace's projects and enquiries, follow-up status and availability changes on reviewed layouts |
| Anonymous buyer | Only the active published edition, its allowed live inventory/assets/maps and append-only enquiry intake |

Workspace membership is organisation-wide. Individual salesperson lead assignment is not implemented. Owners cannot invite/promote other owners through the owner UI; platform admins invite developer owners. Plan review, visual placement and publication are distinct operations. A reviewed plan or published approximate placement is not surveyed accuracy.

Server access helpers and PostgreSQL RLS/RPC checks enforce access independently. Hiding a button is not an authorisation boundary. Do not replace these checks with browser role flags or editable user metadata.

## 5. Layout, imagery and artwork

Layout source coordinates are local planar values, not geographic GeoJSON. Source-stated areas are stored independently and must never be recomputed from the illustrative transform. Crystal City's combined 101–105 parcel remains unsplit. Uploading a PDF/CAD does not automatically extract a new saleable layout; operator preparation/import is still required.

The visual transform stores latitude, longitude, clockwise rotation and uniform span. It preserves the plan's aspect ratio. The current owner accepted approximate public placement with a visible disclaimer; no survey approval is implied.

The app fetches **2D Google satellite tiles** through a server-only gateway. The 3D control changes the viewing perspective; it does not enable Google's Photorealistic 3D Tiles product or provide a building mesh. Google branding and attribution must remain visible. Session tokens/API keys are not exposed as Google credentials to the browser; browser capabilities are signed, scoped and short-lived. Public and private capability signing contexts differ.

Default development request controls are 10,000 tiles, 500 metadata requests and 100 search requests per UTC day, with a shared 120/minute limit and operator pause. These are application safety controls, not Google's free usage allowance, billing totals or a guaranteed spending ceiling. Opening panels or refreshing inventory does not fetch Google tiles. Ordinary pan/zoom can.

Tree crowns and garden objects are original bounded vector artwork. They are illustrative, not promises of completed facilities. No parcel, source area or access-road geometry is changed by decorative layers. Source-specific Phase 1/gate context is currently isolated in `src/features/viewer/site-context.ts` and guarded by the original project and revision IDs. Do not copy that context onto other projects or remove its identity guard to make a new backend look populated.

## 6. Publishing and live inventory

A publication is a database-constructed allowlist snapshot. It contains selected buyer-facing content, validated plot geometry and optional approved approximate placement. Private source files, plot notes, staff identity, notification recipient and lead details are excluded. Draft edits do not alter an existing edition.

`project_publications` holds immutable editions; `project_publication_state` holds the versioned active pointer. `/p/[projects.public_id]` remains stable when publishing/restoring editions. Unpublishing removes new anonymous access. A previously downloaded file cannot be recalled.

Availability and permitted asking prices are read separately by stable plot identity. The buyer polls every 30 seconds while visible and online, pauses offline/hidden and backs off after failures. Price display must be enabled by the publication and current project settings. A superseded/unpublished edition tells the buyer to reopen. No Google calls are made by this inventory poller.

Selected public assets remain in the private Storage bucket and are gated against the active publication. Source files are never included. Archive/unpublish revokes new downloads; no long-lived public signed link is generated by this flow.

## 7. Enquiries and notifications

The public server action uses a cookie-free Supabase client and the active publication identity. The database derives organisation/project/revision ownership, validates the optional selected plot, records consent and enforces field constraints. A request UUID plus exact-payload comparison makes uncertain retries save once. There is no anonymous SELECT on leads.

Direct public RPC callers are also limited: 10 submissions/minute/project, 200/day/project and 3/day/project/phone. The phone is not verified. A form honeypot is supplementary; these bounds are not a complete anti-bot or identity solution. Production abuse hardening remains open.

A lead and its unique notification outbox row are written atomically. Email failure cannot erase a saved lead. Authorised workers claim jobs with leases/`SKIP LOCKED`; retries use the same frozen recipient/body and provider idempotency key. A provider response is labelled accepted, not delivered. Eight attempts or 23 hours from first attempt require review instead of blind retry. Inspect provider records before any manual resend of an uncertain old job.

Email content links to the authenticated dashboard; it does not contain buyer contact details. Changing a recipient affects unclaimed jobs; uncertain attempted jobs keep their frozen recipient. Historical development/test notifications may be queued: inspect them before enabling delivery.

`POST /api/internal/enquiry-notifications` requires `Authorization: Bearer <ENQUIRY_WORKER_SECRET>`. Configure a scheduler after hosting if automatic durable retries are wanted. A configured server worker can attempt delivery after submission; authorised managers can process due jobs from Enquiries. Missing provider/worker configuration must fail closed, retain leads and not be reported as successful delivery.

## 8. Configuration and state outside this ZIP

`.env.example` lists variables, without credentials. Required for existing backend login/data: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `APP_URL`. Optional features need separate keys as described in the installation guide.

The source ZIP does **not** contain:

- Actual `.env.local` or other secret environment files, API keys/passwords or certificate private keys.
- Supabase Auth users/passwords, memberships, live projects/inventory/leads, published editions or private uploaded files as an export.
- `node_modules`, `.next`, Git history, machine caches, temporary artifacts, screenshots or reference captures.

The handover source includes the private fixture PDF under `src/fixtures/source-plans/`, reconstructed geometry and Markdown documentation. The sanitized Vercel deployment folder excludes the original PDF and documentation. Fixture assets are not a full hosted project backup. Connecting to the existing development backend accesses that backend's actual data; using a fresh backend starts empty.

Migrations **001–019** are present. The existing development backend is updated through **019** using Supabase SQL Editor. Migration **019** was applied once on 15 November 2026 during the owner-authorized staging feedback release; the app deployment is now Ready (see section 15). Catalog verification confirmed anonymous execute denied, authenticated execute allowed, SECURITY DEFINER and an empty search_path. Do not reapply it. SQL Editor does not automatically populate the Supabase CLI migration-history table. Never blindly reapply, reset, clean or run `db push` against it. Fresh-backend instructions are separate in the installation guide.

## 9. Current limitations and next work

- Crystal City's private notification recipient is saved as the controlled developer address and remains editable by admin/developer owners. A sending domain, provider, verified sender and actual invitation/notification inbox delivery still need configuration/verification; see [email setup](EMAIL_SETUP.md). Custom SMTP is disabled and the three existing notification jobs remain unattempted.
- Controlled developer/sales accounts were provisioned and separately signed in on 15 November. Browser restrictions and hosted database isolation/follow-up checks passed; see [controlled account testing](CONTROLLED_ACCOUNT_TESTING.md). No passwords are bundled. Crystal City's plan review is recorded; a hosted authenticated-sales availability save passed, price editing was denied, and database probe writes were rolled back. The separate post-review sales-browser check also passed: plot 106 changed Available → On hold → Available and both saves survived reload. All 35 parcel statuses were restored; two normal audit events and newer version/timestamp remain. Sales was signed out afterward; see [plan review](PLAN_REVIEW_2026-11-15.md).
- Physical Android/iPhone testing, full touch/performance/accessibility checks and a second independently prepared project remain release checks.
- Private Wi-Fi phone-test tooling is prepared in `scripts/phone-test/`, with four focused checks and a fresh production build passed. It uses a password-protected HTTPS gateway limited to one buyer project and a disposable two-day certificate; certificate trust and enabling the LAN listener remain owner-controlled steps. See [phone testing](PHONE_TESTING.md). The phone-test port was not opened during preparation and no Mac certificate trust was installed.
- Complete phone tests need a secure origin: current map/enquiry code calls secure-context `crypto.randomUUID`. Plain HTTP on a LAN IP can fail. HTTPS alone does not restrict who can connect.
- Existing package `dev`/`start` scripts bind `0.0.0.0`; use the installation guide's explicit loopback commands for desktop-only work. Do not expose a dev server to a public network or silently change firewall, router, certificates or tunnelling.
- Real content review and permanent campaign/project-viewer QR generation remain launch requirements. The owner selected QR codes as the only additional campaign feature; lead notes, follow-up dates, exports and salesperson assignment are deferred. QR downloads are not implemented yet. Before printing, choose a long-lived buyer origin under owner control, preserve the existing project public ID, and avoid per-deployment or Vercel bypass URLs. Project republishing and inventory/price changes must keep that encoded buyer URL unchanged.
- The 15 November [buyer content/file audit](BUYER_CONTENT_AUDIT_2026-11-15.md) verified the public identity, 35 parcel listings, saved status labels/legend and hidden-price display. Demo PDF/photo upload, metadata edits, download, replacement and archive/restore passed in the developer workflow/private preview. All three demo uploads remain archived, with buyer-selection cleared; the original source remains active and no demo edition was published. Real brochure/photos/amenities/nearby content is still absent. The initial satellite startup failure was followed by an owner-approved removal of the development key's IP restriction; the public satellite map and attribution then loaded successfully in Chrome. The key retains Map Tiles API and Places API (New) restrictions, with application restrictions set to None; production-specific credentials/restrictions remain pending. See [map request audit](MAP_REQUEST_AUDIT.md).
- A protected HTTPS Vercel test deployment is available; see [staging setup and verification](VERCEL_STAGING.md). It uses the existing development backend, browser folder uploads and Vercel authentication for all deployments. Hosted satellite rendering, inventory display, plot details and enquiry-form rendering passed; anonymous requests redirect to Vercel SSO. Hosted developer/sales login and permissions, restored availability saves with automatic buyer refresh, and the fictional public enquiry/follow-up journey passed; see [hosted checks](STAGING_ACCOUNT_CHECK_2026-11-15.md). Both role sessions are signed out. Physical-phone tests remain unverified. Commercial production release, production resources, live email/scheduler, monitoring and restore checks remain open.

## 10. Validation and continuation

Run `npm run typecheck`, `npm test`, `npm run format:check` and, after stopping the dev server, `npm run build`. Tests use isolated PGlite databases and mocked provider HTTP. They are not proof of hosted PostGIS, actual Google billing, external email delivery or real-device behaviour. The Python source-reconstruction script is optional and is not part of runtime installation.

Continue from the exact failing boundary with safe logs. Do not log credentials, auth fragments, capability tokens or lead PII. Preserve source geometry, stable IDs, existing RLS, explicit review and unknown availability semantics. Report blocked external setup and unverified checks plainly.

Further detail: [public publishing/enquiries](PUBLIC_PUBLISHING_AND_ENQUIRIES.md), [email setup](EMAIL_SETUP.md), [layout import](LAYOUT_IMPORT.md), [Google setup](GOOGLE_MAPS_SETUP.md). Those older documents are useful operational history; this handover and the installation guide take precedence for snapshot status and transfer instructions.

## 11. Phone-feedback implementation history

The implementation notes in sections 11–14 record validation before deployment. Their deployment-hold statements are historical and superseded by section 15: the owner subsequently authorized the batch and the replacement staging deployment is Ready.

- Added a reusable accessible password visibility toggle for login, new password and confirmation. It preserves autocomplete and field content, uses a 44-pixel target and keeps the keyboard focus on pointer activation. The login control was visually checked at 440 × 956 using synthetic text; no real credential was entered.
- Confirmed hosting/database mismatch in live dashboards: functions selected `iad1` (Washington), Supabase project region `ap-south-1` (Mumbai). A sample project request was received in `bom1`, routed to `iad1` and completed in 416 ms. This is one request sample, not an end-to-end benchmark. New local `vercel.json` selects `bom1`; it takes effect only after deployment. No database move or hosting protection change was performed.
- Project reads now overlap workspace permission reads after the existing verified session check. React `cache` reuses one project read only within its rendering request. `getUser`, RLS and management-role checks remain in place; private data is not persistently/shared cached. Independent layout/source queries run together.
- Added a project-level loading boundary and fixed-size pending indicators on project cards/tabs.
- The reported PDF selection issue was confirmed to be **Layout → Prepared JSON file**, whose native picker filters PDFs. Layout now exposes a separate private Source PDF/CAD upload. Prepared JSON is explicitly labelled, validated before filling geometry, and shows read/success/error feedback. Stale file reads cannot overwrite newer selections or manual edits. Source and regular file selections show the filename, required next action and immediate size/type errors before reserving an upload.
- Source PDF upload does not automatically convert a PDF to plot geometry. For the matching Crystal City source, the prepared-example button remains available. This distinction must remain clear in the product.

The amenities feedback was traced in the hosted UI: Beautiful Garden, Children Play Area, Clubhouse and Dedicated Temple were already present in the current public edition as Proposed, alongside the owner's Test amenities entry. They were nested under Project → About; no map facility rendering was connected to those records. The local viewer now offers a direct Amenities menu entry and a readable, keyboard-accessible map-area label that opens the status list.

The owner approved an illustrative arrangement first. `amenity-assets.ts` derives bounded vector symbols from the included amenity records inside amenity polygons; it never changes source geometry or claims actual facility positions. Garden, play-area, clubhouse and temple names receive corresponding illustrative symbols; other names receive a generic facility. The total is capped at 12 symbols, with the complete record list always available. Concave-boundary checks reject crossing cells. Names/statuses appear only at sufficient screen size; the header remains usable from the overview. Generic garden artwork is replaced where facility symbols are present. Camera magnification permits two levels beyond the approved raster zoom, while the raster source remains capped at its original maximum, so no higher-zoom imagery is requested. Actual facility placement editing remains future work.

Publishing now keeps its action receipt outside the version-keyed form so revalidation no longer erases the success message. The request key still rotates with the authoritative publication version. Content selection remains explicit; the form states whether amenities/nearby are included and the current edition shows published content counts. No content was republished or archived during these fixes.

Validation: 164 tests passed and production webpack build passed. The file-selection tests include MIME-less mobile JSON, PDF rejection before reading, invalid/oversized/empty layouts and unavailable provider files. Added database coverage for proposed amenities with explicit publication selection and geometry coverage for bounded illustrative assets, both y conventions, projection, stable ordering and concave boundaries. Authenticated end-to-end Layout picker checks, publish-receipt browser verification and actual-phone speed improvements still require verification after the final batch deployment.

Local production-browser verification at an effective 440 × 955 CSS viewport passed: direct Amenities menu, map-area button opening the same published status list, facility artwork, zoom-dependent names/Proposed badges and opaque label contrast. Screenshots are under `tmp/vercel-preparation/`. On this managed Mac, local Node required its supported `--use-system-ca` option to trust the certificates already present in the system store for Supabase HTTPS; certificate verification was not disabled. The temporary preview listener was loopback-only and stopped after testing.

## 12. Availability editor batch implementation

The availability page now uses row-level status selectors, checkbox selection, selection of filtered results, an explicit bulk Apply action, per-row undo and an unsaved-change review. Filters/counts use saved inventory so staging a new status does not make a row disappear. Hidden selections are counted explicitly. History stays in a collapsed row disclosure. Mobile uses a viewport-fixed save bar, portalled outside the dashboard's CSS containment; desktop retains a sticky bar. Input/select fonts are at least 16px on mobile. No availability is written until Save is pressed.

Draft/version/retry handling is separate in `availability-editor.ts`, row presentation in `availability-row.tsx`, bulk/review/save controls in `availability-save-bar.tsx`, and authenticated saves in `batch-actions.ts`. Acknowledged rows update the UI before refreshed server props arrive, without overriding newer server versions. Reload preserves unsaved choices; stale rows require explicit review. Retries preserve request keys for unchanged payloads and report later team changes accurately.

Migration 019 adds one authenticated, project-scoped batch function. It invokes the existing availability RPC for every plot in consistent lock order within one database transaction. Membership, reviewed-layout rules for sales, retirement, optimistic versions, idempotency and per-plot audit events remain enforced. Any failed row rolls back the entire batch. No inventory tables or existing grants are weakened. **Apply 019 once before uploading the new app in the final deployment batch.** No remote migration, live inventory change or deployment was performed during implementation.

Validation: **172 tests passed**, production webpack build passed, targeted formatting and whitespace checks passed. New tests cover no-op/reverted drafts, exact retry keys, version preservation, fresh acknowledgements, duplicate UUID casing, batch bounds, source aliases, stale-batch rollback, audited idempotent retries and tenant/project/review permissions. Authenticated production-browser checks passed at 440 × 956 and 320 × 720 with no horizontal overflow and a viewport-fixed mobile save bar, plus a 1440 × 1000 desktop sticky-bar check. Row staging, bulk Apply, filtered selection, hidden-selection counts, grouped-plot search, review counts, Undo, Discard and router reload preserving drafts passed. Only unsaved drafts were used; the original saved statuses remained intact and all test drafts were discarded. The actual hosted batch RPC/browser Save must be verified after migration 019 is applied. Screenshots: `tmp/vercel-preparation/availability-mobile-bulk.jpg` and `availability-desktop-bulk.jpg`. Temporary production preview server was stopped; the owner's development server was left alone.

## 13. Pricing and measured navigation improvements

Pricing now shares availability's inline/bulk editing pattern and save-bar portal, using the existing pricing RPC. Sales remains read-only. CSV import/export, explicit price units, exact paise, optimistic versions and retry keys are preserved. Mobile uses 16px inputs, a fixed save bar and no stacked editor below the plot list. No real prices were changed. Availability styles were renamed to `inventory-editor.module.css` for reuse; the old pricing-only stack is replaced.

The navigation investigation found both a server-request waterfall and a client loading-boundary delay. Verified session/role reads are request-memoized; workspace names are no longer fetched by each project tab. RLS-scoped reads overlap project checks and are only returned after authorization. Layout and minimal plot summaries share one database request. The repeated per-project loading boundary was removed after measuring its approximately 300ms fallback delay; initial dashboard loading and accessible link-level pending indicators remain. The active project tab is re-centred after responsive width changes. No global private cache, authentication bypass or speculative full-tab request fan-out was added.

Three warm local production cycles reduced median click-to-content times: Overview 351→189ms, Files 347→139ms, Pricing 349→188ms. Pricing backend calls fell from 8 to 6. See [the measurement report](NAVIGATION_PERFORMANCE_2026-11-15.md) for Chrome timings, methods, cold-start limits and diagnostic logging. These results do not establish hosted or physical-phone performance; deployment remains on hold.

## 14. Enquiry plot picker and lead inbox

Buyers use one layout throughout: Choose/change plot temporarily closes Enquire and returns to the existing main map. Tapping a plot reopens Enquire automatically with that plot; Cancel restores the previous plot/form. The contact form stays mounted but hidden during this map step, so typed details and retry state survive without storing contact information on disk. A short map notice explains the choice and offers Cancel. The existing plot-number search also works during this flow. Confirmed selection updates the map, URL, submission target and contact-link context together. The separate embedded mini-map, list picker and their stylesheet were removed. The current map/camera/imagery session is reused.

The lead inbox now separates compact cards, follow-up controls, search/contact helpers and dashboard styles. It supports saved-status filter counts, name/phone/email/plot/reference search, Call/WhatsApp/Email actions, collapsed full message/consent/reference details and a visible Save button enabled only for changed follow-up status. Success receipts stay outside the version-keyed form; retries reuse a key for unchanged status and rotate it for a changed payload. Existing SQL access, optimistic version and idempotency checks remain unchanged. Notification setup is below the leads in a collapsed disclosure. Search/counts explicitly apply to the current 30-record page; this is not a project-wide search.

Validation: 181 tests and production build passed. Browser checks covered map and keyboard selection, grouped search, general enquiry, Cancel, retained contact fields, return-to-map selection and lead filters/search/status staging. Layout checks covered 320px and 440px phone widths and the desktop two-column inbox. No enquiry was submitted, contact action launched, notification sent or saved lead status changed during this work. No database migration is needed for this UI change. Vercel deployment remains on hold; hosted/physical-phone testing remains for the final release batch. Screenshots are local ignored artifacts under `tmp/vercel-preparation/enquiry-return-map-mobile.jpg` and `leads-inbox-mobile.jpg`.


## 15. Completed staging feedback release — 15 November 2026

Deployment `dpl_5xSdo5RLuZzXRnwsvc82PneVhSxx` is Ready. The stable buyer link is unchanged. Final Vercel Resources verification shows Node 24 server functions in Mumbai (`BOM1`); middleware remains global. The first replacement used Washington and was superseded after correcting the project's Functions region to Mumbai and redeploying the same source.

All 260 sanitized uploaded files matched the hash-verified release manifest. Migration 019 is applied and catalog privileges verified on the existing development backend; do not reapply it. Existing protection and credentials were retained. No inventory/prices/leads were saved during release checks. Hosted Chrome verified the final buyer page/freshness, availability row/multi-select controls inline pricing and the redesigned Enquiries inbox; same-map enquiry selection retained an unsent synthetic name, then it was cleared. Actual hosted batch Save and physical-phone regression checks remain unverified for this release. Before upload, all 181 tests, typecheck and production build passed.

See [staging release details](VERCEL_STAGING.md). Evidence is under `tmp/vercel-preparation/release-2026-11-15/`; the release ZIP is `apexplot-staging-feedback.zip`. Local source and handover documents remain separate from the sanitized deployment archive. No Git commit or push was performed.

## 16. Demo configuration and nearby content — 21 November 2026

The stable buyer hostname now has an approved Vercel protection exception; private routes still require ApexPlot authentication and database role/RLS checks. Crystal City Sales / the owner's approved WhatsApp number is published. Click-to-chat was verified to WhatsApp's share screen, without sending a message. Live availability edits/restoration and test-enquiry persistence passed through hosted Chrome. All 25 application tables were observed with RLS enabled. Full details and limits: [demo reliability checks](DEMO_RELIABILITY_2026-11-21.md).

The current content edition is `851681fa-a50c-4554-b2e9-0605e5808e58` (11:06 am IST), containing 35 parcels, four proposed amenities, four verified nearby places and zero files. The buyer link/public ID is unchanged. DMart Handewadi, JSPM Hadapsar Campus (college), SP Infocity and Uruli Devachi bus stop have exact saved pins and explicitly labelled straight-line distances. The former Verification landmark was reused for DMart. Private/public map and mobile popup checks passed; anonymous published snapshot confirmed the records. Current saved/public project identity is Crystal City Phase 3; it was not renamed.

These are hosted configuration/content updates, not a code deployment. Local tile throttling/retry and timestamp hydration fixes passed 191 tests, TypeScript, formatting and production build, but remain undeployed per the user's instruction to deploy last. Do not infer those fixes are hosted from the new content edition. QR generation remains pending, as do final hosted wide-map and physical-phone acceptance checks. No Git commit/push was performed.

The subsequent MapBhoomi-inspired nearby UI is also local: a direct Nearby dock action, bright name/distance callouts attached to category pins, collision-aware positioning, a distinct site label, mobile details and automatic landmark visibility on wide zoom. `nearby-label-layout.ts` separates screen-space placement from map components; existing authorisation bounds and satellite-session lifecycle are preserved. Final validation is now **195 tests**, TypeScript, formatting and production build passed, plus local production Chrome phone/desktop checks. See the demo record for evidence and limitations. No code deployment or content republication was performed during this presentation change.

Subsequently verified Google Maps driving routes from the marked entrance and saved **private draft** nearby distances: DMart 2.5 km, SP Infocity 8.4 km, bus stop 1 km, JSPM 5.5 km, all with `road` basis. Values survived reload. These follow the observed recommended routes and can vary by route/campus access. Shared buyer formatting now shows number/unit only; admin retains the basis. **The public edition has not been republished and still has the previous straight-line figures. Publish corrected nearby content with the final UI deployment.** All 195 tests, build and formatting passed again. Details and evidence are in the demo reliability record.
