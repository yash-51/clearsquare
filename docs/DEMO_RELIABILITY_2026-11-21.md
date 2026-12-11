# Demo reliability checks — 21 November 2026

Initial scope: test the existing hosted buyer and dashboard flows before adding landmarks, WhatsApp configuration, public-access changes or QR codes. Chrome only. The temporary local production preview was bound to 127.0.0.1:3002 and stopped after verification. The initial tests performed no deployment, Git commit/push, security-policy change, publication change or real contact action. Subsequent explicitly approved configuration changes are recorded below; no application-code deployment or outbound message was performed.

## Passed through hosted Chrome UI

- Plot search for 106 returns the correct single result: Available, 3,050 sq ft, Price on request. Selecting it updates the deep link and map.
- Captured all 35 saved statuses before mutation. Selected plots 106 and 107 together, applied On hold and saved through the new atomic batch UI. Both survived full dashboard reload. The already-open buyer page automatically displayed On hold without reloading.
- Restored both to Available through the same batch UI and reloaded. All 35 status labels exactly match the captured baseline, with zero differences. The buyer automatically returned to Available. Four ordinary per-plot audit events and newer versions/timestamps remain from the test/restoration; audit history was not erased.
- Opened Enquire for plot 106, entered clearly fictional contact details and a do-not-contact test message, returned to the existing map and selected plot 107. The dialog reopened for 107 and retained name, phone and message.
- Submitted one consented fictional enquiry named `TEST — Demo reliability 2026-11-21`, reserved example phone +12025550123, no email. Receipt **50DF885A**. Dashboard search by reference returned exactly the matching lead with Plot 107. Saved Closed and verified persistence after reload. No real lead was edited; the new test record is retained Closed. Total enquiries increased from 4 to 5, and Closed from 3 to 4. Review its queued development notification before any later live-email run; no worker/email/WhatsApp delivery was triggered.
- Mobile emulation: Samsung Galaxy A55 profile, 360 × 800 CSS pixels. Status filter Available plus size 2,000–4,000 sq ft yields exactly plots 106 (3,050) and 107 (2,378). Maximum below minimum shows validation and disables Apply. Reset restored all 35 plots and cleared test filters.
- Mobile project menu opens, and all four amenities are shown as Proposed. 3D/perspective and overhead toggles both reach their expected state after the camera animation settles.
- Earlier live catalog verification today established all 25 public/private application tables have RLS enabled, storage.objects RLS is enabled, project-files is private, anonymous batch execution is denied and authenticated execution is allowed. The automated database suite covers tenant/role boundaries, public/private enquiries, guarded RPCs and atomic saves. This does not constitute exhaustive hosted policy-drift or penetration testing.

## Issues found

### Freshness label hydration — fixed locally, not deployed

Hosted Chrome Console reported React #418 (server/client text mismatch). The freshness label formatted the same timestamp using the host's default timezone. Reproduction of the old expression for 2026-11-21T04:30:00Z yielded 04:30 am under UTC and 10:00 am under Asia/Kolkata.

A small pure helper in `src/features/viewer/inventory-time.ts` now uses an explicit Asia/Kolkata clock and assembles stable plain text from the hour/minute parts. The component uses that helper and describes its timezone in a title. No hydration warning is suppressed and server rendering remains enabled.

All **183 tests**, TypeScript, targeted formatting and production webpack build passed. Regression checks run the helper under UTC, Asia/Kolkata and America/Los_Angeles and cover midnight/noon, offsets and invalid timestamps. The local production viewer loaded in Chrome and no React #418 appeared in its Console. The remaining local error was a missing favicon request (404), with existing preload warnings; this is separate from the hydration fix.

On the fixed local production viewer, DevTools Offline simulation retained the loaded plan and displayed Offline / last checked. Restoring No throttling recovered Last updated automatically. Normal network settings were restored, the local tab closed and the temporary server stopped.

### Wide satellite gaps — recovery fixed locally, not deployed

Four zoom-out interactions on the hosted desktop viewer reproduced a missing rectangular section and the existing “Some imagery could not load” warning. Console shows multiple tile requests returning **HTTP 503**. Evidence: `tmp/demo-reliability-2026-11-21/wide-map-gap.jpg`.

The configured coverage is still approximately 25 km each direction (rounded outward to complete base tiles). It was not increased. The deployed public tile route collapses all caught failures into 503, including application allowance errors, so that status alone cannot distinguish shared app throttling from Google/network/cancellation failures. After the user unlocked the Mac, the live counter read showed enabled true, tiles_used 384 / tiles_limit 10000, metadata_used 19 / metadata_limit 500, usage_minute 2026-11-21 04:47:00+00 and minute_used 120. That minute matches the reproduced zoom failures; the query was read at 04:50:30 UTC. The application minute allowance was exhausted while daily allowances were far below their limits. This is evidence of application throttling; it is not a claim that Google's own quota was reached.

The deployed version has no automatic tile recovery. Counter proof: `tmp/demo-reliability-2026-11-21/map-minute-limit.jpg`. A local fix is now prepared:

- Public/private tile routes and public attribution return a sanitized reason. App minute throttling uses HTTP 429 and a bounded Retry-After derived from the database check time, separate from provider throttling, daily allowance and pause responses.
- A per-map queue allows at most four active upstream operations and pauses queued work during the shared cooldown. Each operation can retry an app minute failure once automatically; other errors require an explicit retry. Obsolete queued tiles and disposed views are cancelled. Expiry and tile/capability bounds remain enforced. No completed tile cache, new viewing session, allowance increase or database change was introduced.
- The buyer shows a countdown and an accessible Retry map button on mobile and desktop for partial tile failures as well as startup/session failures. Retry resets the raster source requests while retaining the mounted map, camera, selection and layout. Already loaded tiles and the standalone Layout remain usable.
- Chrome mobile emulation at 360 × 800: a loopback-only proxy injected tile 503 failures. The visible Retry map control restored real satellite imagery once the proxy returned to healthy; plot 106 stayed selected. Separate injected 429 responses paused requests, then the map recovered and the recovery notice cleared without a tap. The proxy did not alter live allowance counters or forward its simulated failures to Google. Healthy requests still used the normal guarded endpoints. Both temporary servers were stopped and Chrome returned to the original hosted page.
- Regression tests cover concurrency, obsolete requests, shared metadata retries, cooldown timing, bounded repeated throttling, manual recovery, mixed failures, expiry and disposal. Final validation is recorded below. This is local production-build verification; hosted wide-area acceptance and real-phone gestures remain pending the next staging release.

Evidence: `mobile-map-retry.png`, `mobile-map-recovered.png` and `mobile-map-auto-recovered.png` in the same artifact folder. The ignored `map-recovery-proxy.mjs` is a local QA harness, not application code or a deployment artifact.

Final local verification: **191 tests passed**, TypeScript and Prettier passed, production webpack build passed, and targeted whitespace checks passed. Logs: `/tmp/apexplot-map-recovery-tests-2026-11-21.log` and `/tmp/apexplot-map-recovery-build-2026-11-21.log`. The final build also includes the corrected in-progress retry message and a regression preventing a recovered tile from hiding another tile that still needs manual recovery.

### Other observations

- MapLibre emitted a “cannot fit within canvas” warning during the DevTools device resize. The map settled and the tested camera toggle worked. Orientation/resizing and native two-finger gestures still need a physical-phone check; emulation is not proof of these.
- Missing favicon (404) and repeated unused stylesheet-preload warnings are cosmetic/performance cleanup items.
- Price display is intentionally off in the current project. No pricing amounts were saved in this test.

## Demo readiness

The tested lead and availability round trips pass. The timestamp and tile-recovery fixes are local and need inclusion in the next reviewed staging release, followed by hosted wide-zoom acceptance before the demo. The stable buyer domain is now publicly accessible and its WhatsApp handoff is configured and verified to the share screen, as recorded below. Four real nearby places are now published; QR generation remains pending. The published project currently says Crystal City Phase 3.

No WhatsApp message can be claimed delivered by merely opening Enquire or saving a lead. The current integration can open a prepared WhatsApp message after a saved enquiry; the buyer taps Send. Automated outbound delivery would require a separate WhatsApp Business integration and setup.

Artifacts are under `tmp/demo-reliability-2026-11-21/`: original/restored inventory snapshots, buyer On hold/restored screenshots, receipt, filtered Closed test lead, local fixed build, reproduced map gap and minute-limit catalog evidence. No passwords, full signed map allowances, API keys or real lead contact details were recorded in these artifacts. Later WhatsApp evidence includes the project contact number explicitly approved for public viewing. Local validation logs: `/tmp/apexplot-demo-tests-2026-11-21.log` and `/tmp/apexplot-demo-build-2026-11-21.log`.

## Approved buyer access and WhatsApp configuration

On 21 November the user explicitly approved applying the prepared domain exception and publishing the reviewed contact snapshot, with code deployment deferred until last.

- Saved the supplied Indian WhatsApp number and team name **Crystal City Sales** through Project settings. The number remains editable there. Call phone and email fields were not changed.
- Published the reviewed snapshot at 10:46 am IST. Current publication short ID: `2126a937`. The stable buyer link remains `https://apexplot-staging-apex-plot.vercel.app/p/82d4e9cc-b7f7-4c82-813b-02876a139d5b`. It retains 35 parcels, the approved approximate placement/entrance, 4 proposed amenities, 1 existing nearby record and 0 files. The existing nearby record is still named Verification landmark; this task did not add real landmarks.
- Added only `apexplot-staging-apex-plot.vercel.app` to Vercel Deployment Protection Exceptions. Require Log In / All Deployments remains enabled for other domains; Protected Sourcemaps also remains enabled. Vercel exceptions cover a hostname, not just `/p/`; private routes on this hostname continue to rely on ApexPlot authentication, server role checks and Supabase RLS.
- In a new Chrome Incognito window with no Vercel or ApexPlot login, the stable buyer URL loaded the map and 35 parcels. Direct navigation to private project enquiries and `/dashboard/maps` redirected to ApexPlot `/login`. No login bypass, auth-code change, permission grant, database-policy change or code deployment was made.
- Submitted one clearly fictional public test enquiry for plot 106, named `TEST — WhatsApp handoff 2026-11-21`, reserved example phone +12025550123, no email and an explicit do-not-follow-up test message. Receipt **656A5553**. The Continue on WhatsApp link targeted the approved project number and carried plot 106, its stable identity and the enquiry reference.
- Opened that link in Chrome Incognito. WhatsApp's Share screen displayed the correct recipient and exact prepared context. Did not open a signed-in WhatsApp inbox, send a message or claim delivery/receipt. Actual phone-to-phone sending remains a user test. No WhatsApp API credentials are needed for this click-to-chat flow.
- Found the test enquiry by reference in the authenticated dashboard and saved **Closed**; the UI confirmed Enquiry status saved. Total enquiries are now 6: New 1, Closed 5. Existing real leads were not changed. Its development notification may remain queued with the other test records; no email worker was triggered, and live email sending remains unconfigured.

Proof: `vercel-domain-public.png`, `whatsapp-published.png`, `buyer-anonymous-public.png`, `private-leads-anonymous-login.png`, `whatsapp-enquiry-receipt.png`, `whatsapp-handoff-verified.png` and `whatsapp-test-lead-closed.png`. The temporary Incognito test window was closed after verification.

## Selected nearby places — published 21 November, 11:06 am IST

The user selected DMart, SP Infocity, the local bus stop and JSPM college. Verified their Google Maps pins around the saved site centre, and verified JSPM's Hadapsar college campus against its official campus page: https://jspmjscoe.edu.in/about/jspm-hadapsar-campus . This is the campus including Jayawantrao Sawant College of Engineering, not a similarly named school.

| Place | Latitude | Longitude | Approximate straight-line distance |
| --- | --- | --- | --- |
| DMart Handewadi | 18.4552673 | 73.9338026 | 1.9 km |
| JSPM Hadapsar Campus | 18.4719374 | 73.9356042 | 2.7 km |
| SP Infocity | 18.4900714 | 73.954351 | 4.1 km |
| Uruli Devachi bus stop | 18.456224 | 73.956321 | 0.6 km |

Distances use the saved approximate project centre and Haversine calculation rounded to 0.1 km. Every record explicitly uses `km` / `straight_line`; these are not road distances or journey times. Reused the existing Verification landmark record for DMart and inserted three records, leaving exactly four active real landmarks. Saved through the authenticated project content forms; no direct database mutation or new code was needed.

Private Chrome preview verified all four names, descriptions, categories, distance labels, map pins and the JSPM details popup. Published content edition **851681fa-a50c-4554-b2e9-0605e5808e58**, retaining the existing 35 parcels, four proposed amenities, approved approximate placement/entrance, contact and zero files. The stable buyer URL is unchanged. Anonymous `published_project` RPC verified all four exact coordinates/bases plus 35 plots/four amenities. Public Chrome verified the four-entry list, all four map markers and a selected bus-stop popup at 360 × 800 emulation. Device tools were closed afterwards; no throttling was enabled.

Evidence: `nearby-selected-review.json`, `nearby-private-preview.png`, `nearby-public-map.png`, `nearby-public-mobile.png` under the same ignored artifact directory. This was a content publication only: no app deployment, Git commit/push, auth/RLS/allowance change, notification or WhatsApp message. The hosted timestamp hydration warning remains the previously diagnosed issue whose fix is local and awaiting the final release. Existing native-phone gesture and hosted tile-recovery acceptance limitations remain.

## Nearby map presentation — improved locally, not deployed

The owner requested map callouts like MapBhoomi rather than relying on a nearby list inside Project. Inspected the live Shree Balaji Homes reference in Chrome: https://mapbhoomi.com/l/srinidhi-homes/shree-balaji-homes . Its selected landmarks use bright icon/name/distance cards attached to their actual map points, with a horizontal place selector.

The local buyer now has a direct Nearby action beside Project and Enquire. It opens the existing satellite session's landmark overview; tapping it again returns to the plots. White category-coloured cards show names and explicitly supplied distance bases. The site has its own compact gold label. Map-space connectors attach cards to their real pins and do not imply routes. Cards avoid each other, other pins and the map-control rail; crowded places retain an accessible category pin and remain selectable in the place strip. The bus stop uses a bus icon. Selected details open to the side with room on the canvas. Zooming out more than two levels from the project overview also reveals nearby pins without changing the camera or starting a new map session. Wide nearby views omit the otherwise oversized phase/entrance labels; returning to the plots retains them.

Layout geometry is separated into `nearby-label-layout.ts`; the existing nearby components retain map rendering and interactions, with presentation in `nearby.module.css`. Distances/coordinates, saved inventory, publication content, public link, authorisation bounds, provider settings and request budgets were not changed.

Validation: **195 tests passed**, TypeScript, targeted Prettier and production webpack build passed. Four new tests cover phone bounds/control/pin collisions, crowded/short views, diagonal desktop placement and usable framing. Chrome local production checks passed at 360 × 800: direct Nearby, readable cards, compact bus pin, bus-stop details, return to plots and automatic zoom-out discovery. Desktop showed all four full callouts and the site label. No React hydration error appeared in the local filtered Console after a clean final reload; existing preload warnings remain separate. No new lead, notification or contact action was submitted. The loopback-only test server was stopped and the temporary local tab closed.

Evidence: `nearby-redesign-mobile-full.png`, cropped `nearby-redesign-mobile.png`, `nearby-redesign-mobile-detail.png`, `nearby-redesign-zoom-out.png`, `nearby-redesign-desktop.png`. Logs: `/tmp/apexplot-nearby-tests-2026-11-21.log`, `/tmp/apexplot-nearby-build-2026-11-21.log`. These are local UI changes awaiting the final deployment; the hosted content already contains the four landmarks but still uses the previous menu/map presentation. Physical-phone acceptance remains after deployment.

## Road-distance correction — private draft, not published

The user asked to remove the straight-line wording and check actual routes. Google Maps driving directions were checked from the owner's marked approximate entrance `[73.95034445, 18.45251969]` to each saved landmark pin. Its primary recommended routes showed DMart **2.5 km**, SP Infocity **8.4 km**, Uruli Devachi bus stop **1 km**, JSPM Hadapsar Campus **5.5 km**. Other routes differ (DMart 2.4/2.8, SP 8.1/8.6, JSPM 5.2 km), so these are approximate observed route distances. SP's destination pin resolves inside the campus, with a private/restricted-road notice; campus access can affect the route. Google reverse-labels the entrance coordinate as Magical Foods, opposite the owner-marked entrance; no different business origin was manually substituted.

Updated all four nearby records through the authenticated content UI to those distances and `road` basis, then fully reloaded and verified persistence. Coordinates/descriptions remain unchanged. **Only the private draft changed:** current public edition `851681fa` still contains the old straight-line figures. Include/publish the corrected nearby content with the final code release before demonstrating the new distance labels.

Locally, shared `nearbyDistance` now returns only the number/unit (for example `2.5 km`) for the buyer list, callouts, selection strip and details. The stored measurement basis remains available in admin. Updated formatter tests; all **195 tests**, production build and targeted formatting passed. No app deployment, new publication, notification, message, credential, inventory, map allowance or RLS change was performed. Route screenshots `route-dmart.png`, `route-sp-infocity.png`, `route-bus-stop.png`, `route-jspm-campus.png` and exact endpoints/source URLs are recorded in ignored `nearby-road-review.json`. Logs: `/tmp/apexplot-nearby-road-tests-2026-11-21.log`, `/tmp/apexplot-nearby-road-build-2026-11-21.log`.
