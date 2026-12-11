# Map and search request audit — 14 November 2026

## Current development key restrictions — 15 November follow-up

After the buyer-content audit reproduced satellite startup failure, the owner explicitly requested removing the frequently changing outbound-IP restriction. The final security change was separately confirmed at save time in Chrome. The saved **ApexPlot Dev — server tiles** key now has application restrictions set to **None**, while API access remains restricted to **Map Tiles API** and **Places API (New)**. Reopening the key editor confirmed the persisted settings; the secret key was not revealed, rotated or copied.

A subsequent public buyer-page load in the owner's Chrome rendered satellite imagery, the saved placement, Phase 1 context, all status colours and Google attribution without the startup warning. No application request allowance or billing setting was changed. This supersedes the earlier development IP-allowlist recommendation below. Removing the application restriction means a leaked key could be used from another IP outside the application's own controls; the owner accepted this development tradeoff. Separate production credentials and hosting-appropriate restrictions remain deployment work.

Local verification evidence is retained under ignored `tmp/map-key-restriction/`.

## Google access rejection — 15 November follow-up

Satellite startup failed at Google's `createSession` endpoint with HTTP 403 (`PERMISSION_DENIED` / `ACCESS_DENIED`). The application allowance was enabled and available; Google billing was active and Map Tiles API was enabled. The server key's single allowed outbound IP no longer matched this Mac's current outbound IP. With the owner's confirmation, the old entry was replaced with the current exact address; API restrictions remained Map Tiles API and Places API (New). A subsequent bounded test returned HTTP 200 for both session creation and viewport coverage, with coverage through zoom 19.

An outbound IP restriction can need updating after a network, VPN or corporate gateway change. Keep the key restricted: inspect the actual server's outbound IP before updating the exact allowlist entry. Do not use the phone's IP or localhost, remove restrictions, or broaden the entry to a large network. A deployed server should use deployment-appropriate credentials and stable outbound networking.

Private operator feedback now distinguishes Google's access denial, provider quota, transport failure and unusable imagery response. Application pause/daily/minute feedback retains its separate handling. Startup logs include only an allowlisted failure code and HTTP status, never raw upstream bodies, URLs, keys, signed sessions or coordinates. This change adds no requests, retries or allowance increases. Validation: 154 tests, TypeScript, Prettier and production build passed.

Scope: private satellite workbench, visual placement editor, Google transport clients, preview capabilities, request-budget RPC, authentication guards and the related tests. This is a focused engineering review; physical-device performance and multi-instance deployment measurements remain open.

## Testing allowance

The existing hosted development allowance was raised from **1,000 to 2,000 requests per UTC day** at Yash's request, with actual usage retained. The 2,000 setting remains active for ongoing testing. The shared **120 per minute** limit, operator access controls, daily reset at **05:30 IST** and Google billing alerts were unchanged. No new migration, credential or key permission was required in this audit.

This is an application attempt counter, not a rupee meter or a count of map visits. A visible map consists of multiple image tiles. Viewport metadata, Places searches and tile attempts share this allowance; failed calls and reserved attempts cancelled before completion can count. Session creation is reused separately and is not part of this counter. The ₹500 provider alerts remain separate from this application limit.

## Findings and fixes

| Area | Finding | Result |
| --- | --- | --- |
| Preview startup | Requested copyright metadata at every permitted zoom (9 requests when coverage allowed zooms 11–19), even if those zooms were never used. | One initial coverage request; a zoom's credits load once when its tiles are requested. Concurrent tiles wait for the same metadata promise. Copyright is committed before that zoom's image fetch/render. |
| Selecting a location | Each selection opened a new allowance and remounted the raster source, even for the same nearby location. | A live allowance is reused within its geographic bounds, with a one-minute expiry margin. The camera changes independently; the source remains stable. Failed/expired maps can still be explicitly reopened. |
| Search/reset navigation | Animated travel over long distances could request imagery along the intermediate camera path. | Explicit destination changes and Reset jump directly to the destination. Ordinary user pan/zoom and perspective controls remain interactive. |
| Concurrent tile requests | No application-level coalescing around simultaneous requests for the same tile. | One in-flight fetch per XYZ tile per active map, with independent subscriber cancellation. Completed tiles are not cached by this transport. |
| Cancelled views | A cancelled browser image request could leave the Google request running. | Abort signals propagate through the browser transport, Next route and Google fetch. A request cancelled before reservation/fetch can stop early. Cancellation after Google receives a call cannot undo its billing. |
| Rapid submissions | Disabling after a React render left a small window for duplicate events. | Synchronous submission/open locks cover that window in addition to pending UI states. |
| Failure feedback | Paused, daily, minute and provider limits shared an ambiguous message. | Application budget failures carry the existing budget snapshot and explain the relevant limit. Google's own HTTP 429 remains a separate case. |
| Partial image failures | One failed tile destroyed the entire map and overlay. | Keep loaded content visible with a retry warning. Reopening a failed preview bypasses reuse. Aborted requests are ignored; there is no automatic retry loop. |
| Component responsibilities | Placement controls, polygons and networking were mixed into larger components. | Separate controls, overlay rendering, preview lifecycle, raster-source lifecycle and transport modules. |

## Verified behaviour

- A real Google Places submission returned Magical Foods, Uruli Devachi; selecting it rendered the supplied PDF-derived overlay over satellite imagery with provider attribution.
- Signed-in Chrome plus the dev-server request log: selecting the already-centred result again made **0 tile proxy requests and 0 page-action posts**.
- Rotation, resizing, opacity and move-handle drag made **0 tile proxy requests and 0 page-action posts**. Those operations update the supplied geometry locally.
- An idle observation after those edits also recorded **0 tile proxy requests and 0 page-action posts**.
- One zoom-out segment recorded **28 distinct tile requests, 0 repeated XYZ requests, and 2 metadata action posts**. Rendering/animation can need more than one tile zoom, including fallback tiles. Those are separate image tiles rather than a repeated Places search or a polling loop.
- A longer-distance reuse segment requested 7 distinct new tiles with no preview/metadata action post before one image fetch returned HTTP 503. Explicit reopening recovered and the next observed 24 tile requests returned 200. The original failure was not reproduced; safe code/status diagnostics were added without logging location/token/provider payloads. A single failed tile now leaves loaded content visible.
- **87 tests pass**. Eight new request-focused tests cover one-request coverage startup, session reuse, preview bounds/expiry reuse, concurrent tile coalescing, cancellation of one/all subscribers, credit-before-imagery ordering, no retry storm on failed metadata, invalid/expired requests, provider abort propagation and distinct limit feedback.
- Strict TypeScript, an additional `noUnusedLocals`/`noUnusedParameters` check, Prettier and the production build passed during the audit.

The runtime log checks use app endpoint traffic; provider clients are exercised with injected fetchers for exact upstream-call assertions. No key, provider session token or query/result content is included in these request-count summaries. No real project placement was approved or published.

## Architecture

| Responsibility | Files |
| --- | --- |
| Thin UI orchestration | `components/satellite-workbench.tsx`, `alignment/visual-editor.tsx` |
| React preview state, click lock and camera/allowance reuse | `components/use-satellite-preview.ts`, `preview-reuse.ts` |
| Raster source lifecycle, protocol registration and active credits | `components/use-satellite-source.ts` |
| In-flight tile sharing, cancellation and zoom-credit gate | `tile-transport.ts`, `in-flight.ts` |
| Overlay rendering and editing controls | `components/satellite-overlay.tsx`, `alignment/placement-controls.tsx` |
| Pure source-plan transformation and input validation | `alignment/visual-model.ts`, `preview-model.ts`, `search-model.ts` |
| Server actions and authorization | `preview-actions.ts`, `search-actions.ts`, `alignment/visual-actions.ts` |
| Provider contracts and bounded HTTP decoding | `google-imagery.ts`, `google-places.ts`, `google-session.ts` |
| Server-only configuration and capabilities | `server.ts`, `preview-capability.ts` |
| Persistent shared allowance and readable errors | `budget.ts`, `request-errors.ts`, SQL migrations 006/007/010 |
| Immutable placement persistence, concurrency and tenant boundaries | SQL migrations 008/009, typed Supabase contract and database tests |

Paths in this table are relative to `src/features/maps/` unless prefixed with `alignment/`, which refers to `src/features/alignment/`. Networking is not embedded in the placement controls or transformation maths. Google credentials/provider session tokens stay server-only; the browser receives a short-lived user-bound viewing capability. Authenticated RPCs retain operator checks and database row locking. No extra dependencies were added.

## Deliberate limits and follow-up

- Credits are retained only for the active viewing session, and the renderer retains currently needed imagery in memory. There is no new persistent tile/Places cache or bulk prefetch. Session creation has process-local reuse; it is not a distributed session cache.
- Sharing applies to concurrent tile requests within one map. Another tab, browser or server instance may legitimately issue its own request. Revisiting an evicted tile or opening a new/expired session can fetch it again.
- A new search submission intentionally requests fresh Places results. Typing, changing opacity/rotation/scale and idle time do not submit a search.
- Supabase authentication/authorization and allowance RPC calls are separate from Google calls. Their production latency should be measured before changing security checks.
- The repository uses strict TypeScript, scoped CSS modules, feature folders, versioned SQL and meaningful transport/database tests. Future production work still includes real-phone profiling, distributed observability and deployment-specific Google key restrictions.

Provider references: [viewport parameters and zoom-specific copyright](https://developers.google.com/maps/documentation/tile/2d-tiles-overview), [Map Tiles attribution and caching guidance](https://developers.google.com/maps/documentation/tile/policies). The installed MapLibre 6.17 source was checked for protocol/abort and renderer request behaviour.

Final checks: returned Chrome to the layout's original viewing focus, with the plan/controls/attribution visible and no warning. Final evidence is in ignored `tmp/map-request-audit/final-project-view.png`. The current visual adjustments remain unsaved, and no project geography/publication was changed. The final client-build scan found no configured Google API key in `.next/static`; `.env.local` remains ignored by Git. The daily allowance remains at 2,000 for testing. Desktop responsive viewing recovered correctly; a physical-phone benchmark was not performed.

## Separate development allowances — follow-up

Migration **011** replaces the combined daily cap with independent allowances: **10,000 satellite tile attempts**, **500 coverage/attribution attempts** and **100 Places submissions**. The persistent shared **120/minute** guard and pause switch remain. Authentication, key restrictions, imagery expiry and Google billing alerts are unchanged. These are development request limits, not bill estimates or production traffic limits.

The SQL reservation takes a server-selected category and locks the singleton row before checking and incrementing it. Denied reservations do not increment usage. Invalid/uncategorised reserves fail closed. All callers retain admin checks. Existing usage is retained as `unclassified_used`; no retrospective API allocation is fabricated. All daily fields reset together at 00:00 UTC. The earlier unclassified count does not consume the newly introduced category caps on the transition day.

The request controls show each category, total attempts, earlier unclassified attempts and the snapshot time. Explicit refresh reads only Supabase; no polling or Google call is added. Session creation remains separate and is not included in these counters. Failed or cancelled attempts after reservation may still count.

Applied and verified in hosted development. Earlier usage remained **2,000**. One explicit Places search increased the search counter to **1/100**; opening its map then refreshing showed **40/10,000 tiles**, **5/500 metadata**, and **2,046 total**, including the earlier usage. Existing development tabs contributed two metadata calls before the measured search. Live imagery recovered. Six new SQL regression tests cover preservation, independent caps, last-slot enforcement, role isolation, reset/pause and invalid inputs. The full suite at this checkpoint passed **108 tests**, TypeScript, formatting and production build. No billing setting or credential was changed.
