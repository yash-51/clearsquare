# Public publishing and enquiries — 14 November 2026

## Implemented and verified locally

The stable buyer route is `/p/[projects.public_id]`. It does not require an account or inherit workspace cookies. A project is invisible there until a manager publishes an edition. The publishing screen is Project → Publish, with content review, explicit approximate-location approval, immutable editions, optimistic concurrency, unpublish, and restoration of an earlier edition at the same URL. Draft changes do not modify an existing edition.

Migrations 016–018 were applied in `apexplot-dev` through the SQL editor. The user approved publishing Crystal City Phase 2 with its current approximate placement and entrance. The published link is:

`http://localhost:3001/p/82d4e9cc-b7f7-4c82-813b-02876a139d5b`

This is a local development link. Public internet hosting, HTTPS/domain setup and production resources are still separate deployment work. The published description still explicitly identifies this as a development verification project. The user approved the 35-parcel snapshot; test amenity/landmark content and files were excluded. Source files and plot notes cannot be published through this flow.

A separate cookie-free Supabase client calls narrowly scoped security-definer functions. Anonymous users cannot select projects, inventory tables, publication history, enquiries or notification settings directly. Public data is a database-constructed allowlist, not an arbitrary client JSON snapshot. The current-publication pointer gates inventory, lead submission, storage objects and map reservations. Existing authorisation and private preview actions remain separate.

Inventory polling uses the published edition ID and existing 30-second visible/online scheduler. Prices must be enabled both in the edition and in current project settings. Superseded or unpublished editions stop polling with a reopen message. Inventory refresh never calls Google.

Public satellite capabilities use a separate signing context, bind an edition and bounds, expire within 60 minutes and carry no Google key. Every actual upstream request reserves from the existing category/minute limits and respects the operator pause. Session/credits requests check the browser Origin against the external Host, rather than Next's internal `0.0.0.0` bind address. Google attribution remains visible.

Public files remain in the private bucket. Only explicitly selected, completed, non-source assets from the active edition can be downloaded. Archiving or unpublishing revokes new requests; an already downloaded file cannot be recalled. No long-lived public signed URL is issued.

## Enquiries and notifications

The public form requires name, phone and contact permission, with optional email/message. The server normalises and validates input; the database derives the organisation, project and revision from the active publication. It validates plot membership, consent and field constraints and uses a UUID request key with exact-payload retry checks. Anonymous access is append-only through the RPC; no public lead read exists. Phones are not represented as verified.

Database limits apply even to direct RPC callers: 10 public enquiries/minute/project, 200/day/project and 3/day/project/phone. These are abuse bounds, not an identity check or CAPTCHA. A form honeypot is an additional UI measure, not the sole defence. A malicious caller can still consume the bounded project allowance; production anti-abuse hardening remains a release check.

Each saved lead atomically creates one outbox row. Saving the lead does not depend on email success. Only authorised project managers and the configured server worker can claim jobs; workers use leases and `SKIP LOCKED`. Provider retries reuse the same frozen recipient/body and Resend idempotency key. Recipient changes apply to unclaimed jobs; an uncertain claimed job retains its original recipient so a retry cannot create a second delivery elsewhere. No buyer contact data is included in the email; it links to the signed-in project dashboard.

Statuses distinguish queued, sending/retry, provider accepted and needs review. Acceptance is not inbox delivery. Retries stop for review after eight attempts or 23 hours from the first attempt, staying within Resend's documented 24-hour idempotency window. An operator must inspect provider records before resending an uncertain old job; no blind reset control is provided.

The project-team notification email is editable privately in Project settings. The user chose to configure it later. Current queued notifications have not been sent. No Resend key, verified sender or notification-worker credential was present; no outbound email was attempted.

### Enable actual notifications later

1. Configure a verified Resend sender and set `RESEND_API_KEY` and `ENQUIRY_EMAIL_FROM` privately in the hosting environment. Follow [EMAIL_SETUP.md](EMAIL_SETUP.md) for domain ownership/setup; Auth SMTP is a separate integration.
2. Add the private recipient in Project settings. Set `APP_URL` to the actual HTTPS origin so notification links reach the hosted dashboard.
3. For automatic processing, set the separate `SUPABASE_NOTIFICATION_SERVER_KEY` (Supabase secret/service-role key, server only) and a random `ENQUIRY_WORKER_SECRET`. These do not change the invitation client's Auth-only key contract.
4. Configure a scheduler to POST `/api/internal/enquiry-notifications` every minute with `Authorization: Bearer <ENQUIRY_WORKER_SECRET>`. Missing worker credentials fail closed. Each invocation processes at most ten due jobs; hosting must allow its configured duration.
5. A manager can also use Enquiries → Process due notifications after email configuration, without a worker database key. A configured background worker tries immediately after submission; durable scheduled processing handles failures/restarts.
6. Use a consenting, controlled recipient to verify provider acceptance and actual inbox delivery. Check queued historical development tests before enabling delivery.

## Artwork

Inspected the live [MapBhoomi demo](https://mapbhoomi.com/l/srinidhi-homes/shree-balaji-homes) for tree variation, shaded crowns and amenity detail, and [Kenney Nature Kit](https://kenney.nl/assets/nature-kit), whose asset page identifies CC0 licensing. The implementation uses original bounded procedural vector artwork, not downloaded proprietary artwork or a new model runtime. Tree canopies have clustered leaves, consistent shadows and size/colour variation. Amenity gardens include clipped paving and seating; these are illustrative decorative elements, not promises of confirmed amenities. Source parcel/road/boundary geometry and source areas are unchanged. Layers work in the raster map and SVG fallback without adding asset/API requests.

## Verification

Automated PostgreSQL/RLS checks execute the actual migrations: anonymous/cross-tenant isolation, immutable editions, unpublish/restore, live inventory, price hiding, scoped/archived files, consent, wrong plots, duplicate submissions, rate limits, atomic outbox, leases, frozen retries, retry cut-off, and public map pause/caps/revocation. Provider tests mock HTTP, including ambiguous responses; real delivery remains unverified until configured.

## Operations and Map health

1. Apply the operations, buyer-check and infrastructure and QR timing migrations in order (`202612100028` through `202612100031`), along with earlier pending migrations. Verify `BUYER_SITE_URL` points to the deployed buyer hostname for the same database.
2. Configure the server-only `SUPABASE_MAP_SERVER_KEY` and a separate random `OPERATIONS_CHECK_SECRET`. Publish and restore trigger an unauthenticated check of the stable QR URL after the admin response. The Operations page also offers **Run due checks**.
3. Have the deployment's scheduler send `POST /api/internal/buyer-checks` every 30 minutes with `Authorization: Bearer <OPERATIONS_CHECK_SECRET>`. Keep the token in the scheduler's secret configuration. The endpoint checks at most 12 editions per invocation and returns counts only. After two consecutive failures the affected project appears under **Needs attention**. The scheduler run also deletes request telemetry older than seven days.

For a local test, set the server-only `SUPABASE_MAP_SERVER_KEY` and run `npm run dev:buyer-monitor` instead of the regular dev command. This starts the app on `127.0.0.1:3001` and runs the same worker immediately and every 30 minutes while the process is running. Its scheduler token is generated in memory. Keep the process running and the Mac awake for repeated checks. On this managed Mac, use `NODE_OPTIONS=--use-system-ca` as described in the README.

Migrations `202612100027` through `202612100030` can be applied ahead of the map quota changes. Coordinate `202612100025` and `202612100026` with deploying a build that accepts the new limit and reserves public-map quotas with the server credential. Older builds can depend on both the literal 120 limit and the legacy reservation permission.

Operations shows sampled buyer and inventory server response times, with responses at or above two seconds counted as slow. The QR probe validates the published edition and checks that its inventory loads. It does not load satellite tiles or run buyer browser scripts. The dashboard flags two distinct minutes of availability failures in the past 15 minutes if the last observed refresh failed.

Map health shows ClearSquare's live request allowances and recorded satellite failures. It counts storage bytes in the app's `project-files` bucket. Enter the organisation’s cached and uncached transfer totals from Supabase Usage for its current billing period. You can adjust the MB warning limits in the server environment. Use Supabase Usage for organisation-wide billing totals and Vercel Runtime Logs for platform-wide errors and response times.

Browser checks used a separate signed-out in-app browser. Confirmed unpublished 404 before publication, approved publication, public mobile satellite/attribution, 35 plots with saved statuses, an anonymous form success, and its saved public-source row/queued notification in the authenticated developer dashboard. Fictional test reference `61E1B4FB`; no follow-up is required. Phone dimensions are emulation; physical phone performance/touch checks remain deployment checks.

Evidence: [buyer page](screenshots/public-buyer-mobile-2026-11-14.jpg), [anonymous enquiry success](screenshots/public-enquiry-success-2026-11-14.jpg).

Provider reference: [Resend Send Email](https://resend.com/docs/api-reference/emails/send-email), [idempotency keys and retention](https://resend.com/changelog/idempotency-keys).

Final checks: 152/152 tests passed, TypeScript and Prettier checks passed, `git diff --check` passed, and the final production build passed. The fictional public test lead was marked Closed through the developer dashboard. Processing the queue with email configuration absent correctly reported that saved enquiries and queued notifications are retained; the project settings screen displayed the private notification-email field with its Configure later placeholder.
