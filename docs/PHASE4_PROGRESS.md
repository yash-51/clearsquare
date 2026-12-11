# Phase 4 — inventory and publication

## Batch 1: availability management

Implemented 14 November 2026. A project now has an **Availability** section with plot/alias search, status filtering and an editor for Unknown, Available, On hold and Sold. Missing inventory stays Unknown. Combined parcels retain their source identity; saving their status applies to the whole combined parcel.

Migration **012** adds `plot_inventory` (stable plot identity, project/organisation, status, version, updated_at/by) and `inventory_events` (before/after status, from/to version, request UUID, actor and time). Writes go through a single guarded RPC, which locks the plot even on first save, checks organisation membership and revision access, rejects retired plots and stale versions, and records the audit event in the same transaction. Matching retries return current inventory without duplicating history or reverting later edits. Direct table writes and anonymous access are denied.

Platform admins and organisation owners can edit plots in validated/reviewed layouts. Sales can edit plots from reviewed layouts in their own organisation. No layout approval, map placement or pricing permission is changed. The private buyer preview reads actual inventory, shows status text and update time, and uses matching colours in WebGL and the 2D fallback. Selected/shortlisted colours retain their interaction priority. Existing open previews currently require a reload for new availability; timed visibility-aware refresh belongs to the publication batch.

The hosted migration is applied. SQL Editor verification passed save/readback, idempotent retry, audit count, stale-write rejection and privilege checks; every test inventory/audit change was rolled back. No real plot was marked Available/Sold for demonstration. Local tests additionally cover cross-organisation reads/writes, sales review restrictions, invalid states, retirement and source-preserving viewer inventory.

Final validation: **113 tests passed**, TypeScript and unused-code checks passed, formatting passed, and the production build completed. Native Chrome review covered the desktop layout and 390 × 844 mobile emulation, plot search/selection and the status editor. A live UI save recorded plot 112A as Unknown (version 1), with its timestamp and audit entry visible after returning to desktop. All parcel statuses remain Unknown. Physical-phone performance and separate-account browser sessions are not yet verified.

## Batch 2: pricing and CSV

Implemented 14 November 2026. The project Pricing section supports INR total prices and rates per sq ft, sq yd or sq m. Empty amounts mean Price on request; zero is an explicit zero. Prices are stored as integer paise. Owners/platform admins can edit; sales can read prices. No example asking prices were persisted.

Migration **013** adds stable-plot `plot_prices` (amount, basis, version, updated_at/by), immutable `price_batches` and `price_events` audit records. A guarded transaction checks developer access, project/plot identity, validated geometry, retirement and expected versions. Duplicate retries cannot reapply a batch. An invalid/stale row aborts the whole batch. Direct writes and anonymous execution are denied.

CSV export/import is for **pricing only** in this batch. Exact columns are plot_id, plot, amount_inr, basis, version. Import accepts up to 500 unique parcels / 100 KB, preserves combined parcels, validates labels/IDs, supports quoted cells, neutralises spreadsheet-formula labels on export, and shows before/after values before confirmation. Server validation and the RPC independently enforce amounts, units, tenant access and versions. Availability bulk import remains a later enhancement.

The private buyer preview displays the explicit asking price and basis in plot details. Prices do not imply computed totals, taxes, legal approval or booking. Existing pages require reload to see new values.

Hosted migration and rollback verification passed save/readback, duplicate retry, audit count, stale-write rejection and privileges. Native desktop Chrome checks covered page load, plot selection, invalid amount feedback and the confirmation preview; no example price was confirmed. Browser file-picker import and physical-phone pricing checks remain unverified; CSV parsing/roundtrip and atomic batch behavior have automated coverage.

### Preview loading incident

The reported error came from the server database-read boundary, before mobile rendering. It collapsed all failed reads into one generic error. The original failure was not reproducible after reload, so its historical underlying database/network cause is unconfirmed. Each viewer database read now retries a transient status-0/5xx failure once, never permission/schema/rate-limit errors; successful reads are not repeated. Failures log query names, HTTP status and error codes without row data or credentials. This helper is separate from the UI and is not used for paid Google calls or writes. The Next 16.4.6 installed guide confirms the existing error boundary's retry prop is correct.

The mobile preview was reloaded successfully in iPhone 16 Pro Max emulation after the changes, with live satellite imagery and selected plot visible. Final local checks: **124 tests passed**, TypeScript including unused-code checks, formatting and production build. See tests/read-query.test.ts, pricing.test.ts, database.test.ts and viewer.test.ts.

## Buyer UI refresh: compact map controls

Implemented 14 November 2026 after mobile design review. The buyer page now uses a compact identity/header, bookmark/share actions, joined search/filter controls, a compass below the identity, floating View/Status/Project controls and one Enquire action. Project opens gallery, documents, nearby information and about sections; the enquiry panel retains the current contact-link behavior. No enquiry form or lead persistence was added.

Status is off initially for a neutral plan; switching it on applies real inventory colours and a legend. Unknown inventory is labelled **No info**. Availability filters compose with size, plot search and shortlist. The persisted inventory states remain unknown/available/hold/sold; a distinct booked/reserved workflow needs a separate data-model decision. Selected plots use an outline and saved plots a bookmark, replacing the old interaction fill colours. Plot selection opens a dismissible map-anchored card; full details open on request. Panning hides the card. Deep links retain their selected plot without automatically opening a panel.

UI responsibilities are split into viewer controls, plot browser, plot card, plot details, project menu, contact panel and compass components. Map rendering, viewport calculations, data adaptation and contact URL construction remain separate. Obsolete sheet gestures and 145 unused CSS rules were removed; the viewer controller is now 273 lines. Map selection pans only enough to reveal a summary, and short mobile dialogs sit at the visible viewport bottom. These controls work with loaded data and do not add API calls; a needed map pan can still load tiles normally.

Validation: **124 tests passed**, including new combined status-filter and summary-visibility cases (two old sheet tests were removed with that behavior). TypeScript with unused-code checks, formatting, diff whitespace checks and the production build passed. Native Chrome review covered desktop widths of 977 and 1496 CSS pixels and mobile emulation at 375 × 667 and 440 × 956. Reviewed selection, search, status/size filter presentation, status filtering/reset, View options, Project menu and the single enquiry panel. After a clean reload there were no application errors; Chrome still reports the existing unused dashboard CSS preload warning. Physical-device keyboard behavior remains unverified.

Screenshot: [desktop](screenshots/buyer-ui-desktop-2026-11-14.png). Chrome also captured the 375 × 667 and 440 × 956 mobile viewports to Downloads; macOS denied filesystem access to that folder, so those images were not copied into the repository. The development project has no gallery/contact content, so its empty states are intentionally shown. No invented availability, price, photo, gate or surveyed boundary was saved. New perimeter landscaping/entrance decoration remains deferred until the UI review and location confirmation.

## Buyer UI refinement: neutral palette and view controls

Implemented 14 November 2026. Buyer controls, sheets, plot cards and focus states now use charcoal, ivory and amber. Availability colours remain semantic, and landscaping remains green. Mobile View and Status share one utility row above a single Project/Enquire dock. Locate sits below the compact header buttons and opens the saved approximate site position in Google Maps; directions to an entrance appear only when entrance coordinates exist. The compass now has cardinal markings and follows map bearing.

Camera controls are a separate component and CSS module. The 3D preset refits the plan with an angled camera; a dedicated rotation control exposes left/right steps, a 0–60 degree tilt slider and orientation reset. Native two-finger gestures and desktop right-drag remain enabled. This is an angled plan over satellite imagery, not a building mesh. Map gestures can load tiles normally; opening panels and changing status colours do not request Google data.

The authenticated preview accepts `?sample=1` only in development. A pure presentation helper supplies example statuses and clearly prefixed example prices, clears inventory timestamps, and preserves geometry, source areas and project records. A persistent sample banner links back to real data. Nothing is seeded into Supabase; production ignores the sample flag. Availability now offers four native radio choices after selecting a plot, followed by an explicit Save action. Existing permissions, optimistic version checks and history are unchanged. Pricing retains its separate editor and CSV flow; availability bulk updates are still pending.

Automated validation: 125 tests passed, including production exclusion, opt-in and source preservation for sample inventory. TypeScript with unused-code checks, formatting, whitespace checks and a production build passed.

Chrome verification covered 440 × 956 and 375 × 667 phone emulation and the desktop layout. Checked the sample banner and colours, Locate panel and saved coordinates, charcoal project sheet, 3D preset fitting, keyboard rotation to 15 degrees, tilt to 60 degrees, and orientation reset. The smaller phone's camera rail was moved clear of the status legend. The availability editor displayed all four choices and changed the selected radio correctly; no sample status was submitted to the database. A fresh load showed no application error or map-fitting warning; the existing unused dashboard-CSS preload warning remains in development. Actual-device touch gestures and performance remain release checks. The earlier screenshot above predates this colour refinement.

## Nearby map and touch navigation

Implemented 14 November 2026. The buyer DTO now includes coordinates from active, same-project nearby rows. Project → Nearby shows an Explore on map action and individual Show on map actions when usable coordinates exist. The map uses category icons, non-overlapping name labels where space permits, a selected-place popup, a project marker, and a scrollable place strip. Selecting a place keeps the site in the camera frame. Closing the nearby strip or using the project recenter control returns to the layout. View/Status give their utility row to the nearby strip while exploring.

The existing Amenities & nearby form supplies the coordinates; no migration or new paid Places search is required. Missing coordinates stay list-only. Pins outside the authorised imagery bounds are not rendered or used to widen the session. Distances retain their supplied unit and basis; no road distance is inferred. Map motion can request imagery tiles under the existing budget.

Touch zoom/rotation and two-finger pitch remain enabled; cooperative gestures is explicitly disabled so tilt does not require three fingers. View help now explains pinch, twist and parallel two-finger vertical movement. Buttons remain an accessible alternative. Physical-phone gesture performance still needs testing.

Validation: all 129 tests, TypeScript including unused-code checks, formatting and production build passed. Four focused tests cover missing/invalid/out-of-bounds coordinates, site-plus-landmark framing, supplied distance semantics, and active project/organisation scoping. Chrome verified the current project's list-only state: its Verification landmark has no saved coordinates. Actual landmark pins need owner-supplied locations for live visual verification; no fictional geographic landmarks were saved.

## Perimeter and buyer header polish — 14 November 2026

Added an approximate dashed yellow display outline, a soft outline glow and layered perimeter trees. The outline uses an explicit supplied boundary where present, or the existing curated Crystal City PDF display outline only when every parcel still matches that source geometry. A changed/unrelated layout does not receive this curated outline or entrance-side annotation. Trees are sampled by perimeter distance, bounded in count and skipped over road approaches. Existing parcel coordinates and areas are preserved. Landscaping can be hidden from View. The SVG fallback includes the same outline/trees.

The owner-identified approach beside 101–105 has an entrance-side road accent and label. This is a side marker, not an exact gate destination; Directions remains dependent on supplied gate coordinates. Saved the development project's requested name as Crystal City — Phase 2 through the normal project form and verified readback. The buyer header separates name and phase, retains Uruli Dewachi, Pune, removes the header shortlist button and retains plot-level saving/filtering. Project/Enquire controls are smaller; the vertical legend shows all four statuses with brighter green, blue, coral and grey fills. Small phones use gesture zoom to leave room between the camera rail and legend.

Google Maps branding and Data sources remain visible for satellite imagery per the Map Tiles attribution requirements. Chrome checked 440 × 956 and 375 × 667 layouts; 131 tests, TypeScript/unused-code checks, formatting and the production build passed. Source-matching and non-mutation tests cover the decorative presentation boundary. Exact gate confirmation and real-phone gesture/performance testing remain pending.

## Owner-marked Phase 1 and main entrance — 14 November 2026

The owner's annotated screenshots identify the Phase 1 strip west of Phase 2 and the main entrance at the western road junction. Added a lightly tinted approximate Phase 1 outline/label, an access-road context line and a gate badge at that marked junction. Removed the superseded entrance-side accent beside 101–105 from both map and SVG fallback. These geographic context annotations are scoped to the actual project/revision and do not create Phase 1 plots or change Phase 2 geometry, source areas or inventory. Approximate coordinates are stored as versioned site content, independent of the Phase 2 display transform.

Locate now offers Show Phase 1 & main entrance and a directions link to the marked entrance with an approximate-location disclosure. The overview fits both phases and the gate; the existing recenter control returns to the Phase 2 layout. Map fitting explicitly uses the installed MapLibre absolute-padding option to avoid accumulating camera padding. Development coordinate readouts used to transfer the owner's marks were removed. Desktop and 393 × 852 Chrome review verified the annotations and Locate flow. All 132 tests and the production build passed; actual-phone gesture performance remains pending.

## Remaining Phase 4 work

The subsequent gate clarification is implemented as map geometry: a crossbar and two posts span the western end of the approach road at the owner's marked point. The road now has a grey surface at the owner-supplied 30-foot display width, edge and centre markings, and a map-aligned 30 FT ROAD · PHASE 1 label. A smaller entrance caption supplements the physical gate instead of a large gate-icon badge. Phase 1's label moves within its outline to leave room for the road label. All 132 tests and production build pass; the geometry test verifies the gate is perpendicular to the road, spans 9.144 ground metres, has two posts, and preserves the supplied annotation coordinates. Chrome visually verified the cross-road gate and road surface; active browser interaction interrupted the final fresh-reload label review.

- Public access for live inventory and enquiries against published snapshots; the authenticated preview workflow is complete as described below.
- Publication validation, approved/explicitly reviewed geographic placement and immutable public snapshots.
- Public asset delivery, stable project URLs, campaign links and QR generation.
- Cross-account live browser checks and real-phone performance checks before release.

Geographic corner/gate confirmation remains open from Phase 3. The saved approximate placement is unchanged; this batch does not publish the project or invent a surveyed entrance.


## Live inventory and enquiries — 14 November 2026

Road labels now use larger, semibold, high-contrast text on mobile and desktop, including the Phase 1 approach. Labels are recalculated after the map settles. Inventory colours update independently of geometry, so refreshes preserve the camera and do not create Google map requests.

Real-data previews poll one revision-scoped inventory snapshot every 30 seconds while visible, pause when hidden/offline, retain last successful values on failure and expose Last updated, offline, delayed-update/retry and sign-in messages. Requests are single-flight, time out after 15 seconds and use bounded backoff. Sample mode never polls. Numeric prices now respect the project's Show prices setting on both initial load and refresh.

A separate enquiries feature supplies the contact form, input validation, server actions, consent storage, idempotent submissions, per-account limits and a paginated project dashboard with audited, optimistic follow-up status updates. The Enquire button and one dismissible prompt after active browsing open the same form. WhatsApp is configured per project in Buyer contact and is offered only after a confirmed save. It remains blank as requested; no WhatsApp message was sent. One clearly marked fictional UI-test enquiry remains Closed in the development dashboard.

Migrations 014 and 015 are applied to apexplot-dev. Browser checks covered desktop and 440 × 956 mobile form layout, successful submission/readback/status change, larger road labels, successful inventory HTTP 200 responses, offline retention and automatic online recovery. Automated tests cover the real PostgreSQL RLS/functions, tenant and revision scope, consent, duplicate/stale writes, rate limits, hidden prices, snapshot merging and poll scheduling. See ENQUIRIES_AND_LIVE_INVENTORY.md for operator instructions and release boundaries. Anonymous/public leads and notifications remain part of the publishing/release work.

Final validation for this batch: 142 tests passed, TypeScript passed, formatting/whitespace checks passed, and the production build passed. The final browser validation also confirmed that an invalid submission retains the name, phone and contact permission for correction; the enquiry form catches transport failures without replacing the viewer with an error page. No new real availability or price values were invented or stored.

## Availability mode correction and admin UI review

14 November: an open `sample=1` link was masking the developer's saved statuses. Saved inventory/pricing now overrides demo mode; legacy sample parameters are cleared from real-data URLs, status colours start on, and Availability offers a direct real-data preview link plus saved totals. All 35 admin/buyer parcel labels and statuses matched in Chrome (10 available, 3 hold, 6 sold, 16 no info). No saved statuses were altered.

The shared action-row button rule was overriding primary-button contrast. Corrected it and refined the admin theme, disabled/focus states, responsive content grids, enquiry spacing, project forms, mobile project navigation, map placeholder contrast and help text spacing. All 16 existing admin routes were reviewed through their browser screens/action labels, with focused phone-emulation checks for availability and enquiries. See ADMIN_UI_REVIEW.md for scope and evidence. The saved approximate placement remains locked and unchanged.

Final verification for the admin batch: 143 tests, TypeScript, formatting, whitespace checks and the production build passed. Browser verification preserved all real inventory and enquiry records.

## Public publishing and public enquiries — 14 November 2026

The stable anonymous buyer route, versioned publication/unpublish/restore, public live inventory, scoped files and bounded satellite gateway are implemented. The user-approved Crystal City development edition is published locally. Public enquiries save into the private dashboard with a durable notification outbox. Email configuration was explicitly deferred by the user; queued notifications are not delivered emails. See [PUBLIC_PUBLISHING_AND_ENQUIRIES.md](PUBLIC_PUBLISHING_AND_ENQUIRIES.md) for boundaries, setup and verification evidence. Internet deployment remains separate.

Tree canopies and illustrative amenity gardens were refined using original vector artwork after inspecting MapBhoomi and Kenney references; no proprietary assets were copied.
