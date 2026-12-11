# Phase 3 progress

## First batch: database-backed private buyer preview

Implemented 11 November 2026. Open a validated revision in the workspace and choose **Open private buyer preview**. Current development example:

`/preview/projects/8b331a75-e4ec-4758-bd6e-1425d68d8341/e9fcb6a5-c761-448c-ba52-117679edb5ba`

The original Crystal City prototype at `/` remains available for comparison. The new viewer uses database projects, stable plot UUIDs and revision-specific rings. It imports no Crystal City fixture. No schema migration, service key, hosting, external API setup or application dependency was required for this batch.

### Implemented

- Thin protected route and server-only queries using the signed-in user's Supabase client. Project and revision IDs are checked together. Existing RLS allows owners/admins to preview validated drafts; sales sees only reviewed layouts in its own workspace. Rejected/uncorrected revisions have no preview link and cannot open the viewer.
- Narrow presentation DTO excludes source-file identity, import keys, preparer/reviewer identity and review notes. Active curated amenities/nearby places are scoped to the same project. Nearby distance basis and amenity completion states stay explicit.
- Full-screen responsive map composition based on the agreed mobile/desktop references, with project identity, search, area filters, shortlist, perspective/recenter controls, selected-plot card and Project / Directions / Enquire actions. The mobile plot sheet and modal panels are separate; one modal opens at a time with native dialog focus trapping and Escape dismissal.
- Plot selection, grouped aliases, previous/next navigation and source areas; URLs retain stable plot IDs. Shortlists are namespaced by project and survive reloads. Invalid stored IDs are ignored. The selected parcel remains visible when filters exclude it and the card explains that state.
- Plain local scene normalizes prepared coordinates around an arbitrary display origin. It never uses a nearby restaurant pin, claims survey placement or supplies coordinates to Google. Area values remain independent of display geometry. Camera tilt/rotate is the V1 perspective experience, without building models or street walkthroughs.
- Lazy map module; camera gestures stay outside React state updates. Plot labels are bounded to 100 DOM labels plus selection and recomputed after gestures. WebGL failure has an SVG plan fallback, while list/search remains available. Reduced-motion preferences shorten camera transitions. This is an implementation approach, not a measured phone frame-rate claim.
- About / Photos / Documents panels. Only ready, non-archived photos/documents selected for buyer display appear. Source originals are excluded even for an admin. Files receive an on-demand, scoped 60-second signed URL after an authenticated server action; source/public storage permissions are unchanged. Empty and file-error states are explicit.
- Directions uses supplied entrance coordinates only; missing coordinates disable it. Contact shortcuts preserve the selected plot and project. Availability is Unknown, prices/facing are not fabricated, and this preview does not save leads, reserve inventory, generate public QRs or publish data.
- Loading, unavailable and retry states; preview route participates in session refresh, no-store responses and no-referrer handling. Public viewer publication must use a separately authorized published snapshot, not this private query.

### Verification

- Added six focused tests for the DTO/privacy boundary, cross-project/invalid-revision rejection, file selection restrictions, converted source-area filtering, plot-specific contact links, and independent local scenes for different projects. Tests exercise pure adapter/scene behaviour; existing PostgreSQL RLS/revision tests remain part of the suite.
- Mobile testing exposed round-off in same-unit source-area filtering. Same-unit values now pass through unchanged; converted values remove arithmetic noise. Regression checks confirm all 24 source parcels at or below 900 sq ft remain included. Invalid ranges return no matches and cannot be applied.
- Hosted admin Chrome: loaded the actual corrected Revision 2, selected plot 120 (2,080 sq ft), shortlisted it, switched perspective and opened project/contact panels. The contact panel retained the selected plot; no call, message or enquiry was sent. The About panel showed the saved development-only amenity as Unconfirmed and the nearby entry without an invented distance.
- Chrome responsive 390 × 844: inspected map/plot-sheet framing, expanded details, invalid and valid area ranges, alias 104 search resolving to combined parcel 101–105 (10,000 sq ft), and retained plot context in the contact sheet. A reload retained the stable selected ID and project-specific shortlist. These are desktop responsive checks, not physical-device tests.
- Stateless local HTTP request without cookies returned Next's streamed login-redirect directive; its body contained neither the private project name nor plot DTO. Because the loading boundary streams before authentication finishes, its HTTP status may be 200; the framework redirects to login. The response was no-store with no-referrer.
- Geometry and source PDF were not changed. No new hosted rows or permissions were created. Test shortlist data is browser-local only.

Screenshots are in ignored `tmp/phase3-viewer/`: `desktop-selected.png`, `mobile-filters-390.png`, and final captures `mobile-selected-320.png`, `mobile-landscape-568.png`, `mobile-final-390.png`, `desktop-final.png`.

- **48 local tests passed**, including the existing PostgreSQL role/revision suite and six new viewer tests. TypeScript and production build passed. New modules are formatted and the diff was checked.
- A 320 × 568 inspection exposed a truncated Enquire label; the mobile action now keeps its short label and the short-phone layout gives the map more room. After the Mac was unlocked, the final 320 × 568 and 568 × 320 landscape layouts were visually rechecked. The action label is readable, the selected combined parcel remains visible, and the landscape contact sheet retains its plot number and source area. A fresh 390 × 844 capture confirmed the finished mobile layout. The original iPhone 16 Pro Max preset was restored and DevTools closed, leaving the live desktop preview open. No additional code changes were necessary for this final verification.

### Remaining work

- Google Cloud/API delivery setup, imagery attribution/session handling, reliable control points and geographic alignment remain the next integration work. The background is intentionally a standalone plan until those are ready.
- Plan/phase-extent approval remains pending on the real source revision. No approval or publication was performed by this UI batch.
- Real physical Android/iPhone performance, the SVG fallback under an actual WebGL failure, hosted photo/document delivery through this new viewer, owner/sales browser journeys and two actual independently prepared customer projects still need end-to-end checks. The development project currently has no buyer-selected photos/documents; file visibility rules have automated coverage.
- Publication, live inventory/freshness, campaign QRs and stored lead capture retain their later phase boundaries. Email/domain setup remains open for external onboarding.

## Second batch: Google connection preparation

Implemented locally 11 November; setup resumed 13 November 2026. Platform admins now have `/dashboard/maps`, with configuration presence and an explicit connection-check action. Page loading does not call Google. Both the page and action check platform-admin access; developer/sales accounts cannot run the check. No migration or new dependency was needed.

The server-side client requests a satellite session with road labels, English and India settings. It reuses the actual returned expiry, renews one minute early and deduplicates concurrent session creation in each server process. Requests use a fixed HTTPS endpoint, no-store and no redirects, an eight-second timeout and a 16 KB JSON response limit. Errors exclude upstream bodies, URLs, keys and tokens. Only a safe status message and expiry can reach the UI. This is session preparation, not imagery delivery or a production request limiter.

Six provider-contract tests cover request options, session reuse/renewal, concurrent requests, denied/quota/network responses, invalid/expired/oversized payloads and sanitized timeout handling. **54 tests, TypeScript, formatting checks and production build passed** before live account configuration. These use injected transport. On 14 November the new screen was also checked in hosted-admin desktop Chrome and its real Google connection test passed. Responsive checks for this new admin screen remain pending.

Yash has offered to identify matching site corners. On 13 November, his account two-step verification was confirmed active and Google Cloud project **ApexPlot Dev** (`apexplot-dev`) was created under **No organisation**. On 14 November, Payment overview showed his ₹1,000 payment credited. A ₹500 monthly account-wide alerts-only budget was saved with ₹250/₹400/₹500 actual-cost warnings and a ₹500 forecast warning, measured before credits. After Yash enabled Map Tiles API and selected billing, the console confirmed ₹28,569 trial credit and 89 days remaining, replacing an earlier transitional trial-ended banner. No paid-account upgrade was performed.

Onboarding generated one key, now restricted to Map Tiles API and the detected development public IP. Yash explicitly authorised saving it in ignored `.env.local` and running the test. The real server-side satellite-session check succeeded in the authenticated admin UI; no key or token was displayed. The quota UI marks the current 100,000 daily / 6,000 per-minute 2D limits non-adjustable with Edit disabled, so no lower provider quota or hard ₹500 cutoff is claimed. See [setup and cost controls](GOOGLE_MAPS_SETUP.md). Tile delivery, gateway request controls, attribution and reviewed geographic alignment remain pending; no satellite imagery was fetched or layout published.

## Third batch: private satellite workbench and persistent request controls

Implemented and verified 14 November 2026. Platform admins can choose **Open private satellite preview** from Map connection or visit `/dashboard/maps/preview`. This is an operator workbench; it does not change the buyer preview, approve placement or publish a project.

### Implemented

- Real Google satellite imagery with road labels, overhead/perspective, bounded pan/zoom, recenter and responsive controls. The supplied `18.452715, 73.953470` pin was used only as an operator viewing focus. No plan geometry was aligned, moved or traced from imagery.
- Fixed-endpoint, server-only Google tile and viewport clients, bounded response sizes, image signature/type checks, timeout and sanitized failure states. One invalid-session retry consumes another request slot; other failures stop rendering until explicit reopening. Tiles are private/no-store, without persistent imagery storage.
- Authenticated tile route with a signed, user-bound viewing allowance lasting at most 20 minutes. Each allowance restricts zoom and a small neighbourhood. Invalid, expired, cross-user or out-of-bounds requests fail before Google is called. The Google key and session token stay on the server.
- Coverage checks and a union of provider credits for each permitted zoom before imagery renders. The official unmodified Google Maps logo stays visible; **Data sources** exposes full credits inside the map. Attribution assets and provenance are recorded under `public/attribution`.
- Migrations **202611140006** and **202611140007** applied to hosted development through SQL Editor. The private singleton request-budget table has RLS and no client table grants; its authenticated security-definer RPC independently verifies platform-admin access. Row locking shares the allowance across processes, and the clock is sampled after the lock to avoid a queued request moving counters backwards across time boundaries. No Supabase service key was added. Reconcile CLI migration history before using `db push`.
- A persistent **1,000 tile/viewport attempts per UTC day / 120 per minute** allowance and an audited pause/enable switch. Failed attempts count; daily reset is 05:30 IST. Refreshing usage makes no Google call. Counters refresh on explicit refresh/open/toggle rather than after every tile. These controls do not cover direct key use, other applications or the separate session-only check, and are not an exact ₹500 spending cap.

### Verification

- **62 local tests pass**, covering provider contracts, bounded tiles, capability tamper/user/expiry/rotation, maximum-zoom coverage, retry accounting, binary validation and database access/limit enforcement. TypeScript, formatting and production build pass.
- Ran rollback-only hosted SQL verification in `supabase/checks/map-preview-budget.sql`: **eight checks passed**, including pause, final daily slot, daily/minute rejection, UTC reset, grants, anonymous execution and missing-admin denial. The checks restored the real allowance/counters. No load test was run against Google.
- The actual signed-in admin loaded satellite imagery at the supplied viewing focus, tilted/recentered the camera and opened provider credits. Anonymous HTTP tile access returned **401**. No private geometry was exposed through that request.
- Chrome responsive **440 × 956** and **320 × 568** checks confirmed the map, credits and request controls fit the viewport. The map follows the location form on small screens, ahead of request controls. Fixed coordinate retention and a badge contrast issue found during browser review. Pause removed the map and disabled opening; re-enabling restored viewing. The console showed only development refresh messages after clearing earlier resolved hot-reload errors.
- Restored the iPhone 16 Pro Max emulation preset, closed DevTools and left the live desktop workbench open. These are desktop responsive checks, not physical-phone frame-rate measurements.

Evidence is in ignored `tmp/phase3-satellite/`: `hosted-budget-checks.png`, `desktop-final.png`, `mobile-final-440.png`, `mobile-map-320.png` and `mobile-paused-320.png`.

### Next batch

Confirm the current source-phase extent and obtain corresponding PDF corners with independent survey/CAD/GPS coordinates and a fourth check point. Implement stored alignment, fit diagnostics and review, then connect the approved overlay to buyer satellite viewing. Survey accuracy, physical-phone performance, deployment egress/latency/bandwidth, two real projects and public publication remain open. Nothing was pushed, connected to GitHub or deployed.

## Fourth batch: alignment evidence preparation

Implemented 14 November 2026. Validated revisions link to `/dashboard/projects/[id]/layout/[revisionId]/alignment`. Operators can select A/B/C plus independent check D from the prepared plan, enter independent survey/CAD/GPS coordinates and provenance, inspect a uniform similarity-fit diagnostic and save immutable private evidence versions. Owners can read their organisation's evidence; sales/anonymous access and direct table writes are denied. Drafts do not approve geography or change the buyer viewer.

Migration **202611140008** was applied to hosted development through SQL Editor. The RPC checks identity, revision/source, evidence and corner references, serializes saves per revision, detects stale edits and supports idempotent retries. Nine hosted checks passed and rolled back all synthetic evidence/audit rows. The local suite now has **68 passing tests**, including four fit/provenance tests and two database workflow tests; TypeScript, formatting and production build pass. Read [alignment preparation](ALIGNMENT_PREPARATION.md) for the contract and remaining inputs. Real project coordinates were left blank and no geographic approval was performed.

The satellite crosshair is now labelled **Reset** with a clear tooltip, and resets centre, zoom, pitch and bearing to the entered viewing location. It is not device GPS. The next placement batch needs corresponding real site corners, current-phase confirmation and accuracy/source evidence from Yash. Actual placement review, buyer satellite overlays and physical-device checks remain open.

Signed-in desktop Chrome loaded the real Revision 2 alignment screen and a click on a prepared-plan corner selected its matching feature/vertex and marker. The 440 × 956 and 320 × 568 responsive views fit the plan and coordinate fields. Coordinates remained blank, and no real evidence draft was saved. Screenshots: ignored `tmp/phase3-alignment/desktop-corner.png`, `mobile-corner-440.png`, `mobile-fields-320.png`, and `hosted-checks.png`. The iPhone 16 Pro Max preset was restored and DevTools closed. A fresh satellite preview rendered; panning/tilting followed by Reset visibly returned to the initial overhead view with the tilt toggle reset.

## Wider satellite exploration

On 14 November 2026, widened the private workbench from the immediate site neighbourhood to roughly 25 km in each direction, rounded outward to complete tiles. Minimum zoom is now 11 instead of 16, allowing city/road context while retaining detailed site zoom where coverage permits. The server capability extent and viewport validation use the same updated limits; world-edge coordinates remain bounded. Reset still returns to the entered location.

Billing alerts were not changed or paused. The database request limits, pause switch, admin-only access, short-lived allowances and server-only Google credentials are unchanged. No database migration is needed. The regression suite now has 69 passing tests, including Pune city-centre access from the Uruli Dewachi focus, lower-zoom provider metadata, and capability bounds at high latitudes and world edges.

Live signed-in Chrome verification: reopened the wider preview, zoomed out through district/city scales and dragged well beyond the former site boundary. Google imagery and labels rendered across Pune, Hadapsar, Katraj and surrounding roads, with the Google Maps logo and full provider-credit disclosure visible. Left that wider view open for review. TypeScript, formatting and the production build also passed. No billing console setting or request-budget migration was modified.

## Place and address search

Implemented 14 November 2026 in the private satellite workbench. Search a place/address with an explicit submit, choose one of up to five Google results and open the satellite view directly at its pin. Coordinate pairs also work without a Places request; manual coordinate entry remains available in a disclosure. On small screens, opening a result scrolls to the map and respects reduced motion. No project entrance, alignment evidence or publication is changed.

With Yash's explicit confirmation, enabled Places API (New) and added it to the existing server key allowlist alongside Map Tiles API, retaining the development IP restriction. Live search returned Magical Foods in Uruli Devachi and selecting it rendered Google satellite imagery with the viewing-location pin. The original setup-denied state was visible before configuration and resolved after it. No new key or saved secret was needed; billing alerts were not altered.

The fixed-endpoint server client uses only the required ID/name/address/location/attribution fields, a five-result page, bounded JSON, an eight-second timeout, no-store and sanitized errors. Search shares the persistent map request allowance and has no automatic retries or requests on typing. Provider results stay transient; the server action does not receive previous results back. Google Maps and provider attribution are displayed. Four new contract/provenance tests bring the suite to **73 passing tests**. TypeScript, formatting and production build pass. See [Google setup](GOOGLE_MAPS_SETUP.md) for configuration and billing boundaries.

The 440 × 956 Chrome responsive check confirmed the result card/address and Google Maps attribution fit the mobile screen. Selecting Magical Foods displayed the pending state, automatically scrolled to the satellite map, and showed the pin at the named restaurant with controls/credits visible. The captured desktop proof is `tmp/phase3-search/desktop-place.png`; mobile results are in `mobile-results-440.png`. This is a desktop responsive check, not a physical-device measurement. No call/message/enquiry was sent. The app remains open in Chrome.


## Approximate visual placement

Implemented 14 November 2026 after Yash identified the phase in an annotated screenshot. The alignment page now starts with the prepared plan over satellite imagery: move-handle drag, place-at-map-centre, clockwise rotation, uniform size, opacity and undo. Existing geometry is reused; individual plots need no tracing. Mobile orders search, map, adjustments and save in that sequence and scrolls to newly opened imagery with reduced-motion support. Independent coordinate alignment remains an advanced disclosure.

Migration **009** adds operator-only approximate placement saves to the shared immutable alignment history. Transform bounds, explicit approximation/confirmation, current revision/source, idempotency, stale edits, tenant reads and unchanged geographic approval are enforced. Source plot areas and rings stay untouched. Hosted rollback verification passed 12 assertions; no synthetic placement from that check remains stored. Survey verification, buyer satellite integration and public publication remain future work.

Today’s original 1,000-request allowance had reached 991 before live editor testing. Yash explicitly authorised a temporary 2,000 limit for verification followed by restoration. Migration **010** adds a private daily-limit setting (normal default 1,000), retaining actual usage above a restored limit rather than resetting counters. The 120/minute cap and provider billing alerts are unchanged. No client can modify the private limit. A regression test covers raise/reserve/restore and confirms further requests stop when actual usage exceeds the restored cap.

The local suite has **79 passing tests**, including transform orientation/scale, immutable source areas, bad evidence/coordinates, database scope, shared history and restoration. TypeScript, formatting and production build passed before the final browser review; final browser findings are recorded below.

Final browser review rendered the real PDF-derived polygons and plot references over Google satellite imagery. Dragging the move handle moved the complete plan independently of the camera. Rotation, size and opacity values updated visibly; desktop and responsive 440 × 956 / 320 × 568 views fit the map, adjustments and save form. DevTools showed development refresh messages without runtime errors. The iPhone 16 Pro Max preset was restored and DevTools closed. Evidence is in ignored `tmp/phase3-visual-placement/`.

Hosted restoration was explicitly verified: `day_limit=1000`, `day_used=1106`, `enabled=true`. The actual usage was not reset; further imagery requests stop until the normal 05:30 IST daily reset. The open editor retains its unsaved adjustments (12° clockwise, roughly 184 m longest side, 80% viewing opacity). Phase/entrance notes and operator confirmation remain blank, so no real project placement was saved or claimed verified. The hosted synthetic save/readback/retry checks rolled back their rows. Buyer publication and physical-phone performance remain unverified. The final TypeScript, formatting and production build passed. No code was pushed or deployed, and no billing alert was changed.


## Request audit and ongoing testing allowance

At Yash’s request, raised the hosted development allowance to **2,000/day**, retaining usage and the existing **120/minute** limit. This setting remains active for testing; the earlier restoration to 1,000 is historical. Google billing alerts and key restrictions were unchanged. No new migration or dependency was needed.

The audit replaced all-zoom startup metadata fanout with one coverage call and a credit-before-imagery gate for requested zooms. A shared preview hook reuses live in-bounds allowances and stable raster sources. Explicit destination changes jump directly, avoiding intermediate travel imagery. Concurrent duplicate tiles share one fetch; cancellation propagates to the provider, without one subscriber cancelling another. Rapid submissions have synchronous locks, and errors distinguish application pause/day/minute limits from Google quota failures. Overlay rendering and adjustment controls are separate components. One failed tile now leaves loaded content visible with explicit retry, while fatal expiry/WebGL failures still stop the preview.

Live Chrome/dev-log checks recorded zero tile requests/action posts for repeated same-location selection, source-plan drag/rotation/size/opacity and idle observation. A zoom segment had 28 distinct XYZ requests and no repeated XYZ; lazy attribution remained visible. One distant navigation encountered a tile 503; explicit reopening recovered, with the next 24 observed tiles returning 200. Sanitized failure diagnostics were added, without keys/tokens/location/query bodies. See [the detailed audit](MAP_REQUEST_AUDIT.md) for scope and limitations. **87 tests**, strict TypeScript (including unused checks), formatting and the production build pass. Nothing was pushed or deployed.


## One-hour viewing window

Changed the app viewing allowance from 20 to **60 minutes** at Yash’s request. Shared constants keep issuance, verification and help text consistent. Provider-session reuse now accepts a minimum required validity, renewing once when needed before a fresh full-hour preview is issued. The existing guard runs before that outbound work. Session expiry has clear copy and an explicit **Reopen satellite view** control; normal expiry no longer shows a misleading Google billing/request-limit warning. Reopening retains layout state and forces a new allowance. No automatic renewal or background polling was added.

**89 tests pass**, including acceptance at 45 minutes, exact one-hour expiry, rejection beyond the permitted signing window and concurrent provider-session renewal. Strict TypeScript/unused checks, formatting and the production build pass. Database request limits, API restrictions and billing alerts were unchanged.

## Placement persistence and precision batch

Saved the owner's current whole-PDF visual placement through the authenticated app, then verified refresh restores its original location, 13° clockwise rotation and exact 105.667 m displayed span. Saved drafts load locked and open once automatically. The layout-centering control frames the full drawing rather than returning to the original landmark. Unlocking, numeric entry, fine nudges, outlines, full-screen workspace, two-direction source calibration and guided A/B/C fit plus withheld check D are implemented. No arbitrary width/length stretching or source-geometry mutation was introduced.

The existing visual-draft database contract is reused: no migration or permission changes. Tool inputs and diagnostics are recorded in notes on Apply, then persisted only through the existing confirmed Save action. Undo restores the prior transform and notes together; unsaved geometry/note changes trigger an unload warning. Latest visual evidence remains available even after more than ten later coordinate drafts. See ALIGNMENT_PREPARATION.md for the source-dimension findings and remaining geographic verification.

Automated verification: 95 tests pass, including six new tests for visual-fit roundtrips at both y-axis conventions, withheld-check independence, source calibration, malformed/inconsistent dimensions, geographic nudges and the real PDF fixture. Strict TypeScript/unused checks and a production build passed. Browser review confirmed refresh/lock, numeric size entry and undo, source-dimension calibration (101.94 m proposed drawing span), apply/undo restoring the saved transform and notes, full-screen expansion, outline display and explicit map-point selection populating coordinates. Test picks were not saved. No push, deployment or billing-setting changes.

Chrome responsive checks at **440 × 956** and **320 × 568** confirmed the map, controls, source-corner picker and coordinate fields fit the viewport. Reset framed the complete drawing after the viewport changed. The console showed only development refresh messages. Restored the iPhone 16 Pro Max preset, closed DevTools and left the desktop editor centred on the saved, locked placement. Calibration samples and corner picks were discarded; the owner's original transform and notes remain saved. Physical-phone performance and the final boundary fit still require verification.


## Buyer map artwork and responsive polish

Implemented 14 November 2026 in the database-backed private viewer. The map uses warm sand parcels, mint selection, lavender shortlists and dark green controls. Asphalt-coloured roads retain the supplied PDF labels (30 FT ACCESS ROAD, 18 FT ROAD and 30 FT ROAD), with subtle dashed centre lines. Small shaded tree illustrations sit inside the amenity geometry and can be hidden with the landscaping toggle. Availability remains explicitly Unknown; display colours do not invent inventory status.

The signed-in platform admin can now inspect the latest saved approximate visual placement in the buyer composition over live Google imagery. Layout/Satellite switching retains the map instance, selected plot and shortlist. The same projection and artwork generator serve the placement editor and buyer viewer; source rings, areas and stored placement were not changed. Only the validated transform is passed to the viewer, not private alignment notes. Owner/sales previews retain the local plan until the reviewed/public imagery workflow is implemented. No schema migration or permission expansion was needed.

The new modules separate palette, decorative geometry, shared map layers, geographic projection, viewport padding, satellite lifecycle and the accessible SVG fallback. Trees use bounded GeoJSON geometry rather than animated models or individual DOM elements. Labels are filtered by projected size after camera movement. Satellite sessions reuse the existing guards, one-hour expiry, manual retry and provider attribution; changing landscaping/selection does not create a new satellite session. The 2,000/day and 120/minute development limits and billing alerts were not altered.

Verification: **98 tests pass**, including source-preserving projection parity, artwork containment/source labels and safe viewport padding. Strict TypeScript, formatting and the production build pass. Live Chrome checks covered desktop plus 440 × 956 and 320 × 568 responsive views, plot search/selection, Layout/Satellite switching, landscaping toggling, perspective mode and overhead recenter. Small-phone control overlap and an oversized summary were corrected. Camera-mode state now follows actual pitch, including gestures; recenter resets pitch/bearing. No runtime errors were observed; DevTools retained Next development refresh and unused preloaded workspace-CSS warnings. These are desktop responsive checks, not physical-phone performance measurements.

The final desktop satellite preview is left open in a separate Chrome tab, preserving the original alignment tab's unsaved input. No test placement or enquiry was saved, no project was published, and no code was pushed. Geographic boundary/corner review, real inventory, public publishing, lead capture and physical-phone performance remain separate pending work.

## Buyer map focus and visual refinement

Implemented the four agreed presentation improvements on 14 November 2026, following local checkpoint `0b23cb5`:

- Satellite imagery gradually loses colour and brightness near the project; wider views restore full colour. The threshold follows the project's fitted zoom and viewport size. MapLibre paint expressions reuse the existing raster source, with no per-frame React state updates or extra imagery source. Google attribution stays outside the effect.
- Compact project identity, search and map controls leave more room for the plan. A small dismissible introduction disappears when the buyer explores; selection retains the existing details panel. The narrow-phone action dock now gives Enquire enough space.
- Warm parcel fills, fine boundaries, mint selection with a white outline, lavender shortlists and readable plot labels make the drawing easier to scan. Small labels disappear when there is insufficient space and reappear on zoom; selected labels remain visible. Availability stays Unknown.
- Roads have subtle edges, quieter centre markings and source-supplied labels. Bounded amenity trees have varied canopies and softer shadows. The palette, artwork, satellite effect and buyer chrome remain separate modules; source geometry and saved alignment are unchanged.

Verification: the existing 98 tests and two new satellite-expression tests passed. The new checks validate the actual MapLibre style and evaluate continuous close/wide behaviour at different project scales, preserving source identity, visibility and input immutability. Strict TypeScript/unused checks, formatting and the final production build passed. Chrome checks covered desktop, 440 × 956, 390 × 844 and 320 × 568, close/wide satellite views, plot selection and perspective controls. The small-screen Enquire truncation was fixed. No runtime errors remained; development refresh logs and the existing unused workspace-CSS preload warning were visible. Physical-device performance remains unmeasured. The desktop private preview is left open; no database, billing, publishing or permission changes were made.

## Mobile interactions and source/alignment review

Implemented the next mobile batch with a compact **View** popover for Layout/Satellite and illustrative landscaping. Native popover dismissal supports outside clicks and Escape, returning focus to the trigger. The selected-plot sheet opens by tap, keyboard or deliberate vertical swipe; short taps and horizontal movement do not count as swipes. Its source area/status remain in the compact header, while details scroll separately from the close/shortlist/previous/next controls. Selected-plot camera padding follows the actual panel size and resize events. Raw internal plot IDs were removed from buyer-facing details.

Search/filter dialogs use the visible viewport when a phone keyboard resizes it, keep their header/close action fixed, and scroll their contents. Mobile inputs use 16 px text and appropriate input modes. Components, CSS, viewport tracking and gesture calculation are separated. No new dependency, schema migration or external service was introduced. Layout/Satellite controls continue to reuse the existing active satellite preview; the new UI does not add search or imagery effects.

Source review and the entrance-side confirmation are recorded in `ALIGNMENT_PREPARATION.md`. Saved placement was read live as locked at 13° / 105.667 m. The original PDF matches the imported source and its reconstruction passes. Seven sampled printed dimensions suggest approximately 102 m complete drawing span; no automatic resizing, geographic approval or Directions destination was applied. Locked calibration now allows read-only dimension comparison and shows the proposed percentage change.

Browser checks covered 440 × 956, 320 × 568 and 568 × 320: menu toggling/Escape focus restoration, selection retained across background switching, swipe collapse, search-to-plot selection, filter changes/reset, accessible close/navigation controls and landscape separation. A fresh page load had no runtime errors; the existing development-only unused workspace-CSS preload warning remains. Actual iOS/Android keyboard behavior and physical-device frame-rate testing remain unverified. Geographic corner/gate confirmation and inventory/publication are subsequent work.

Final validation for this batch: **102 tests pass**, strict TypeScript including unused checks, repository formatting and the production build all pass. Desktop preview was also visually checked after closing DevTools. Source/geometry reconstruction check passed separately. No code was pushed or deployed; the saved database placement and ₹500 billing alerts were untouched. The last displayed development allowance was 1,988/2,000; no increase or pause was made during this batch.

## Request usage categories

Migration **011** is applied to hosted development. The combined 2,000/day cap is replaced by independent development caps: 10,000 tiles, 500 metadata requests and 100 place searches. The earlier 2,000 attempts remain labelled unclassified rather than being reassigned or erased. The 120/minute guard, 60-minute viewing window and billing alerts remain unchanged. The usage panel shows category totals and snapshot time; explicit refresh uses Supabase only. Live search and imagery recovery were verified, with separate category increments. See `MAP_REQUEST_AUDIT.md` for measured counts and limitations.
