# Google satellite setup

Updated 14 November 2026. Google is the chosen imagery provider. The current implementation adds an admin-only **Map connection** screen at `/dashboard/maps` and a server-side satellite-session check. The live session check now passes with an API- and IP-restricted development key. Platform admins can now open live imagery at `/dashboard/maps/preview`, with bounded viewing, provider attribution and persistent request controls. The project plan is not yet geographically aligned or published.

## Account setup with Yash

1. Finish Google Cloud onboarding and enable account two-step verification. Adding Authenticator alone may still leave a separate **Turn on 2-Step Verification** button. After activation, refresh Cloud Console.
2. Create/select a dedicated development project named **ApexPlot Dev**, outside an employer's organisation. Keep the generated project ID; it need not match the display name exactly.
3. Create/link a billing account yourself. Complete identity, payment and agreement steps privately. Google requires billing for Map Tiles API; review the terms and prices shown for your account. Do not assume general Cloud trial offers apply identically to Maps usage. [Official setup](https://developers.google.com/maps/documentation/tile/get-api-key).
4. In **APIs & Services → Library**, enable **Map Tiles API** for this project. Enable **Places API (New)** as well for place/address search. Routes, Street View and photorealistic 3D are not required for this batch.
5. Create a dedicated development key. Restrict its API access to **Map Tiles API** (plus **Places API (New)** when using location search) and use the **IP addresses** application restriction for the server's outbound public IP. Do not enter `localhost` or a private LAN address as its public IP. A VPN or changing ISP address can require updating the restriction. Google distinguishes this web-service configuration from browser website-referrer restrictions. [Security guidance](https://developers.google.com/maps/api-security-best-practices).
6. Save the key privately in the ignored `.env.local` as `GOOGLE_MAP_TILES_API_KEY`. Never paste it into chat, source code, a screenshot or a `NEXT_PUBLIC_` variable. Restart the development server after changing configuration. Do not enable verbose outbound URL logging: provider URLs contain credentials.
7. Set budget alerts and review the API's available quotas before testing. A budget alert is a notification, not a hard spending cap. Set limits according to the controls actually offered for this project. [Budgets](https://cloud.google.com/billing/docs/how-to/budgets).
8. Sign in as platform admin, open **Map connection**, and choose **Check Google connection**. The button requests a satellite session only. Success confirms session access, not local imagery coverage or geographic accuracy. No Google call is made merely by opening this page.

For local development, preserve the existing Node 24 setup and `NODE_OPTIONS=--use-system-ca` on this managed Mac. Do not disable certificate verification. Keep privileged Supabase invitation credentials separate; the map check does not require a Supabase service key.

## Geographic placement

Yash can identify matching site corners. Obtain at least three non-collinear, well-separated corner/control coordinates from the owner’s survey, a georeferenced CAD file or independent site GPS measurements; hold a fourth point aside to check the fit. Label the corresponding points A/B/C/D on the supplied plan. Record the source and accuracy of each coordinate. Google imagery is the visual background, not a source for tracing or digitizing project geometry.

Consumer GPS supports only an approximate, reviewed marketing alignment. It is not a cadastral survey. If the fit is inconsistent, obtain survey coordinates or geographically referenced CAD. Do not stretch the drawing simply to force corners to match, and do not derive saleable area from the display fit. The original PDF areas remain the source.
The restaurant pin identifies the neighbourhood only. Existing local viewer coordinates use a neutral display origin and must never be sent to Google as the site's coordinates. Geographic placement and source-plan review are separate approvals.

## Implemented and pending

Implemented: server-only configuration and Google session reuse, admin-only session/imagery actions, authenticated bounded tile gateway, expiring user-bound viewing allowances, maximum-zoom coverage checks, Google Maps logo and full viewport provider credits. A failed tile leaves already loaded imagery and the source-plan overlay visible with a retry message. Session expiry and missing WebGL still stop the preview. Reopening a failed location explicitly creates a fresh preview. Google credentials, session tokens and upstream errors never reach client form state. The session check remains separate from tile requests. [Session contract](https://developers.google.com/maps/documentation/tile/session_tokens).

Verified: real imagery around the supplied neighbourhood pin, desktop perspective controls, Chrome responsive layouts at 440 × 956 and 320 × 568, pause/resume, 62 local tests and eight hosted request-allowance checks. Anonymous tile requests return 401. Pending: project-specific alignment and review, buyer-viewer imagery integration, physical-phone performance, deployment egress and public publication. This private workbench is not a public tile proxy.
Before Vercel deployment, validate server outbound-IP restrictions and any fixed-egress cost, gateway latency and tile bandwidth. Do not remove restrictions to make deployment work. If the gateway is unsuitable, compare the official Maps JavaScript renderer while retaining the same project/plot data. Nothing is pushed, connected to GitHub or deployed by this setup.

## Development cost controls — 14 November 2026

Yash requested a ₹500 spending guard. Created and verified **ApexPlot development — ₹500 monthly** in Cloud Billing. It covers the entire billing account and all services, resets monthly, and counts costs **before savings/credits** so promotional credits cannot hide increasing use. Billing-admin/user email notifications are enabled for actual-cost thresholds of **50% / 80% / 100%** (₹250 / ₹400 / ₹500), plus a **100% forecast** threshold. Saved budget reference: `7881c849-155c-4d73-8592-f6a013718dd4`. This is not a spending authorization or an automatic ₹500 stop.

Google's currently documented spend-cap services do not include Maps. Budget notifications and cost reports can be delayed. The actual Map Tiles quota page was inspected after enablement: **2D requests/day 100,000; 2D requests/minute 6,000**, both **Adjustable: No**, with **Edit quota disabled**. No custom quota was applied. The UI did not establish why editing is unavailable; do not assume it can be fixed by upgrading. Revisit before any public or unattended imagery traffic. The private gateway now has database-backed limits and a pause switch, described below; these are request controls rather than a rupee spending cap. [Budget limits](https://docs.cloud.google.com/billing/docs/how-to/budgets), [supported spend-cap services](https://docs.cloud.google.com/billing/docs/how-to/budgets-spend-caps#services-that-are-eligible-for-spend-cap-budgets), [Map Tiles quotas](https://developers.google.com/maps/documentation/tile/usage-and-billing).

The Payment overview showed the ₹1,000 manual payment credited with no balance due. During activation it temporarily showed **Your free trial is over**. After Yash enabled Map Tiles API and selected **My Billing Account**, the console instead confirmed **₹28,569 credit and 89 days remaining**. No paid-account upgrade was performed. India tax information had also been requested; it was not submitted by Codex.

Google's onboarding generated a key. Its saved configuration is **ApexPlot Dev — server tiles**, initially restricted to **Map Tiles API only** and the detected development connection's public IPv4 address. Places API (New) was subsequently added with explicit permission, as recorded below. The address was checked using AWS's public-IP endpoint; successful Google session creation subsequently verified that the restriction works for this Mac's Node server. A network/VPN/egress change may require an IP restriction update. Vercel needs its own verified deployment restriction plan.

With Yash's explicit permission, the existing restricted key was copied directly from Google's visible key dialog into ignored `.env.local` as `GOOGLE_MAP_TILES_API_KEY`, without displaying it or copying it into logs/chat. The file is untracked, ignored and mode `0600`. No production key, additional key, rotation, paid-account upgrade, new payment or tax submission was performed.

The restarted Node 24 development server uses the system CA store on port 3001. Hosted admin Chrome opened `/dashboard/maps`, confirmed key presence and ran the guarded check successfully. Google returned a satellite session expiring **28 November 2026, 05:44:57 UTC**. A session test is not proof of imagery delivery, correct placement or a rupee spending limit. Proof is in ignored `tmp/phase3-google/connection-check.png`, `key-restrictions-saved.png` and `quota-not-adjustable.png`.

## Private preview request allowance

Migrations `202611140006` and `202611140007` were applied to hosted development through SQL Editor on 14 November. Reconcile CLI migration history before any `db push`. The private singleton allowance has RLS, no client table grants and an authenticated RPC that verifies platform-admin identity. It locks the row and samples the clock after acquiring the lock. No service key is required.

The workbench limits outbound tile/viewport/Places search attempts to **2,000 per UTC day during current development testing** and **120 per minute**, shared across all operator previews and server processes using this database. Failed requests and one permitted invalid-session retry consume slots. UTC midnight is 05:30 IST. The UI can pause or enable previews and refresh usage without fetching Google imagery. The displayed counter updates on opening a preview, toggling or explicit refresh, rather than after each tile. Pausing blocks subsequent gateway requests; it cannot undo requests already sent.

A viewing allowance lasts up to 60 minutes and is bound to the signed-in user, a city-sized area (roughly 25 km in each direction, rounded outward to complete zoom-11 tiles) and supported zooms. The browser receives neither Google's key nor its session token. One coverage viewport is checked at startup. Each newly requested tile zoom obtains its credits once, before that zoom’s imagery is fetched or rendered; concurrent tiles share the metadata request. Nearby location changes reuse the live allowance and stable raster source. Explicit search/reset navigation jumps directly to its destination rather than fetching imagery along an animated route. Imagery is served with `no-store`, without a persistent tile cache or offline export.

These limits do not cover direct use of the key, other applications or the separate session-only check. They do not translate to an exact ₹500 ceiling. Keep the billing alerts enabled. Proof and the rollback-only hosted SQL checks are recorded in [Phase 3 progress](PHASE3_PROGRESS.md).

## Place and address search — 14 November 2026

The private satellite workbench now has explicit place/address search using **Places API (New), Text Search**, plus a latitude/longitude shortcut. Selecting a result opens the satellite preview at that viewing focus and displays a pin. It does not save a project location, entrance or alignment control point.

Yash explicitly approved enabling Places API (New) in `apexplot-dev` and adding it to the existing server key's allowed APIs. The allowlist now includes **Map Tiles API and Places API (New)**; the development IP restriction is retained. No new key, key rotation, secret copy, account upgrade or billing-budget change is needed. `GOOGLE_PLACES_API_KEY` is an optional separate server-only override; when absent, search uses the configured server map key. API restriction changes can take time to propagate.

Search requests go only to the official HTTPS `places:searchText` endpoint, with the key in a server request header. The fixed field mask requests ID, display name, address, location and provider attributions; it does not request ratings, photos or reviews. These display/location fields use the Text Search Pro SKU. A query runs only on submission, with up to five results and no autocomplete/pagination/prefetch. Requests use a timeout, bounded JSON, no-store and sanitized failures. [Search contract and fields](https://developers.google.com/maps/documentation/places/web-service/text-search).

Search shares the current 2,000/day and 120/minute persistent request allowance. One submitted provider attempt consumes one slot even if Google rejects it. Different APIs have different billing units; the request count is not a rupee cap. The ₹250/₹400/₹500 actual-cost alerts and ₹500 forecast alert are unchanged. Direct coordinate searches make no Places request; opening their satellite preview still consumes its normal metadata/tile allowance.

Results and labels remain transient browser state, with Google Maps logo and supplied provider attributions. The server action receives only the new form, not previous result content. No Places result or query is stored in the project database, localStorage or an application cache. Places-derived coordinates must not be reused as survey/alignment evidence or point-in-polygon input. Complete the product's public Terms/Privacy pages before public launch; the workbench currently links Google's Terms/Privacy. [Places policies](https://developers.google.com/maps/documentation/places/web-service/policies).

### Temporary development allowance, 14 November 2026

With explicit user approval, migration 010 made the private daily allowance configurable at 1,000 (normal default) or 2,000 (temporary testing), with no client permission to change it. Verification temporarily used 2,000 and then restored 1,000. Hosted readback after restoration showed 1,106 actual attempts retained and previews enabled. No counters were reset and the 120/minute cap remained unchanged. New imagery requests stop until the next 05:30 IST daily reset when usage exceeds the restored cap. The ₹500 provider billing alerts were unchanged throughout.


### Ongoing testing and request audit

Yash subsequently requested a larger allowance for ongoing testing. The hosted setting is now **2,000/day**, retained without resetting actual usage; the previous restoration described above is historical. No additional migration/key permission was needed, and the Google billing alerts remain enabled. See [the detailed request audit](MAP_REQUEST_AUDIT.md) for measured duplicate/idle/edit traffic, lazy zoom credits, cancellation, component separation and remaining deployment measurements.


### One-hour viewing sessions

At Yash’s request, the application viewing session now lasts **60 minutes** instead of 20. The producer, signed-capability verifier and UI use shared duration/skew constants. Opening a preview renews a Google session that cannot cover the requested viewing window, while retaining the existing request guard and session-creation single-flight behaviour. The viewer shows a session-ended message and a **Reopen satellite view** button on expiry. Reopening is explicit, preserves the current layout adjustments and does not imply a billing/quota failure. Existing old allowances keep their original expiry; newly opened previews use the new duration. Request allowances and billing alerts are unchanged.
