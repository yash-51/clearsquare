# Mobile pricing and project navigation — 15 November 2026

These changes are local. No Vercel deployment, schema migration, saved price or availability update was performed. The hosted staging URL still runs the earlier build and has the previously observed US function region. The existing local `vercel.json` selects Mumbai when the final deployment is approved.

## Measured delay

Chrome DevTools Network was inspected on the actual Chrome window with Samsung Galaxy A emulation (360 × 800), no network throttling and normal browser caching. The original development Files RSC request transferred 4.5 KB in 1.15 s: 102.52 ms waiting for response and 1.05 s receiving the streamed response. The original production Pricing RSC request took 822.04 ms: 12.21 ms waiting and 808.37 ms streaming. Streaming time includes server work after the loading shell has already arrived; it is not a measure of radio download bandwidth alone.

Sanitized production-server tracing confirmed eight backend calls for Pricing: verified Auth user, platform-admin membership, workspace membership, workspace names, project, revision, plot geometry and prices. Several waited for earlier reads even when their inputs were already known. A cold local trace contained 183 ms for Auth, 267 ms for membership, 66 ms for the revision and 253 ms for prices. Warm individual backend reads were generally tens of milliseconds.

After overlapping the data reads, browser transitions still took approximately 350 ms. Inspection of the installed React implementation showed its 300 ms fallback throttle (`globalMostRecentFallbackTime + 300`). The project-level loading boundary was replacing the entire page for each tab, adding a visible delay even after the data was ready. Removing that repeated boundary, while retaining the dashboard's initial loading state and each link's pending indicator, produced the measured improvement below.

## Controlled local comparison

The same signed-in developer session, Mac, production server port, backend and tab sequence were used before/after. Three warm cycles of Overview → Files → Pricing were timed from the automation's click until destination-specific content was available. These are automation-assisted click-to-content timings, not Web Vitals or a physical-phone benchmark.

| Tab | Before median | After median | Reduction |
| --- | ---: | ---: | ---: |
| Overview | 351 ms | 189 ms | 46% |
| Files | 347 ms | 139 ms | 60% |
| Pricing | 349 ms | 188 ms | 46% |

Samples are stored in ignored local artifacts `tmp/vercel-preparation/navigation-before.json`, `navigation-final.json` and `navigation-summary.json`. The intermediate run with overlapped reads but the old loading boundary is `navigation-after.json`; it did not improve visible completion time and was not treated as a successful result. Cold-start and network variance remain material; the first request to a new server can be slower than these warm medians.

Pricing now needs six backend requests instead of eight; Files and Overview need five instead of six. Project tabs no longer request workspace names; forms and existing actions can still request them as needed. An existing database foreign key embeds the selected layout's plot schedule in the revision request. Inventory editors receive only label/alias/area/kind/ID fields, without source polygons or private plot notes. Independent file, content, layout, enquiry and viewer reads overlap project checks. Sales still receives only reviewed layouts, including when a newer draft exists.

A final fresh Chrome Pricing RSC request took 989.60 ms (16.35 ms waiting, 971.90 ms streaming). Its correlated backend trace showed Auth at 421 ms and parallel project/price reads at 543 ms, explaining the slower result despite fewer requests. This was a different platform-admin session from the controlled developer comparison. It demonstrates remaining backend/network variance, not a uniformly sub-200 ms request. Warm navigation improved; cold or slow-backend loads can still approach a second. Both Chrome timing screenshots are retained locally as `chrome-pricing-before.jpg` and `chrome-pricing-after.jpg`. Hosted and physical-phone timings must be checked after the approved deployment.

## Security and freshness

The server still verifies `getUser()` for every request. Project membership, management roles, RLS and SQL write permissions remain authoritative. All early reads use the verified user's Supabase client, are scoped by project and are held until authorization finishes. Role/project failures cannot return the prefetched data. Memoization remains request-only; no shared or persistent cache of private data, experimental global route cache or all-tabs data-prefetch loop was introduced.

Optional timing logs use `APEXPLOT_PERF_TRACE=1` on a temporary local production process. They contain a random request group, endpoint name, HTTP method, status and elapsed time only. URLs, query parameters, headers, tokens, bodies, lead details and identifiers are excluded. The flag is off by default and was not saved into Vercel or `.env.local`.

## Pricing workflow

Pricing uses inline INR amount/unit inputs, checkbox selection, filtered select-all, bulk Apply, explicit review/Save, Undo, Discard, hidden-selection counts, a fixed mobile save bar and a sticky desktop bar. Blank row amounts mean Price on request; the bulk editor offers an explicit Price on request choice. Invalid amounts block saving. CSV import/export retains IDs, aliases/group integrity, units, exact paise and expected versions; delayed file reads cannot overwrite later edits or an in-progress save. Sales remains read-only. The existing atomic pricing RPC is reused and no pricing database migration is needed.

The save-bar portal and editor styles are shared with availability. Unsaved test drafts were discarded; no real prices were written. Availability's separate migration 019 is still pending for the final deployment batch.

## Validation

All 179 tests, TypeScript checking and the final production build passed. The tests cover exact paise/units, invalid values, stale versions and retry acknowledgement, layout authorization and sanitized timing logs, alongside the existing SQL pricing permissions/atomicity checks. Production browser smoke checks loaded Overview, Files, Amenities & nearby, Layout, Availability, Pricing, Enquiries, Publish and Edit project successfully without submitting changes.

Pricing was checked at 320, 440 and 1440 CSS pixels: no document horizontal overflow, fixed phone save bar and sticky desktop bar. The selected tab stays visible after resizing. Bulk amounts/units, hidden-selection counts, exact review values, invalid-input blocking, Undo and draft-preserving Reload were checked through the UI. An off-screen accessibility status span caught by the final responsive check was anchored to prevent horizontal overflow. All staged prices were discarded and selection cleared before closing the temporary tabs. No live database write was needed to test the new editing presentation; actual hosted pricing-save testing remains part of the release check.
