# ApexPlot resumption review — 21 November 2026

Read-only review of the current chat, repository/handover and logged-in Chrome sessions for Vercel, Supabase and the hosted application. No application code, credentials, permissions, publication, saved inventory, prices or leads were changed. SQL queries read catalog metadata and aggregate counts only. No test enquiry or notification was sent. No deployment, Git commit or push was performed.

**Later same-day update:** The sections below retain the initial review's observations. Subsequent authorized work published the owner's WhatsApp contact, added the stable buyer hostname's Vercel exception and published four real nearby places (edition `851681fa`, 11:06 am IST). Hosted inventory save/restoration and test-enquiry checks passed. Local tile-recovery and timestamp fixes passed 191 tests/build but are not deployed. See [the current demo verification record](DEMO_RELIABILITY_2026-11-21.md) for results, evidence and remaining limitations. QR generation is still pending.

## Verified current state

| Area | Evidence observed today |
| --- | --- |
| Vercel | Current deployment `dpl_5xSdo5RLuZzXRnwsvc82PneVhSxx` is Ready. Resources show 37 functions, Node.js 24.x and Mumbai `BOM1` server functions; middleware remains global. |
| Access | Deployment Protection → Vercel Authentication → Require Log In checked, All Deployments. The buyer route remains behind this staging gate. No protection was changed. |
| Database | `apexplot-dev` is Healthy, South Asia/Mumbai (`ap-south-1`). Staging and the local app still use the same development backend. |
| RLS | Live `pg_class` audit: 25 application tables in public/private, 25 with RLS enabled, NONE without RLS. `storage.objects` RLS true; `project-files` bucket public false. |
| Batch RPC | Anonymous EXECUTE on `save_plot_availability_batch(uuid,jsonb)` false; authenticated EXECUTE true. Its actual hosted write was not exercised in this review. |
| Publication/leads | One active published project; four saved enquiries; four queued notifications; zero provider-accepted notifications and zero delivery attempts. One project has a notification recipient configured. Only aggregate counts were read. |
| Buyer | Stable buyer route loads satellite imagery, 35 parcels, status legend, road/phase/boundary landscaping and freshness. Enquire opens with the existing-main-map plot-selection button. Form closed without entering/submitting contact details. |
| Dashboard | Publishing, Enquiries, Availability and Pricing render. Availability exposes 35 matching plots and row selectors; Pricing exposes inline amounts/multi-select and reports buyer price display is off. Enquiries shows four records with New 1 / Closed 3, search and status filters. No save was attempted. |
| Publication content | Current review shows four amenities, one nearby place and zero marked photos/documents. Buyer contact name/phone/email and WhatsApp are not configured. These are current counts, not approval of content quality. |
| Source | All 260 files from the final sanitized deployment package match their current local source copies exactly; no missing/changed files. |
| Validation | All 181 automated tests passed, TypeScript `--noEmit` passed and `git diff --check` passed. Tests include actual PostgreSQL RLS/functions in isolated PGlite, with Auth/storage adapters and spatial-validation limitations described in the test file; they do not establish every hosted security boundary. No fresh production build was necessary for this read-only review of unchanged deployed source. |

The live RLS catalog screenshot is `tmp/resumption-2026-11-21/supabase-rls.jpg`. Local test output is `/tmp/apexplot-resumption-tests-2026-11-21.log`. RLS flags and local policy tests supplement each other; this review is not a complete penetration test, hosted policy-drift comparison or backup/restore exercise.

## Changes in saved project content since the handover

Both the refreshed public viewer and publishing review now display **Crystal City Phase 3**. The previous handover called it Phase 2. Source files match the deployed package, so the current saved/publication data differs from that older note. Confirm the intended project/phase name before launch; no correction was made.

The current publication includes four amenities and one nearby place. Older documents saying all such content is absent are historical. Review the actual records for buyer readiness rather than treating their existence as completed content approval. Photos/documents remain absent from the current publication.

The week-old buyer tab initially showed an expired satellite-session message. A normal page reload opened imagery successfully. Two zoom-out steps rendered imagery with no visible gap in that brief check. The previously reported missing sections have not been diagnosed or proven fixed. Full 5–10 km pan/zoom/network and phone coverage testing remains open. Configured coverage remains approximately 25 km each direction, rounded outward to complete zoom-11 tiles, with a 60-minute allowance; it was not changed.

## Remaining sequence

1. **Preserve and verify the current baseline.** A Git repository and `codex/phase1-foundation` branch exist, but there is no remote and substantial accumulated work is uncommitted. Review and checkpoint with the owner's authorization; establish an owner-controlled remote/backup before further large changes. No commit/push is authorized by this review alone.
2. **Finish reliability and phone regression.** Reproduce the missing-map-sections report and inspect tile/network failures before changing coverage or budgets. Verify bulk availability/pricing Save through hosted UI with controlled changes/restoration, conflicts and buyer refresh. Finish a disposable new-project journey: source upload, prepared geometry, review/alignment, files/amenities, publication and buyer access. User already confirmed faster phone loading and working enquiries; do not erase that evidence or call all phone testing unverified. Full admin/developer/sales regressions remain incomplete; accounts/permissions were previously tested separately.
3. **Finish printable QR downloads.** Stable buyer public IDs/URLs and republishing already exist; printable project/campaign QR generation does not. Decide the long-lived owner-controlled origin before printing. Preserve the encoded route through renames and republishing; do not use per-deployment or protection-bypass URLs. Campaign analytics, exports, assignments and lead notes were deferred, not required additions to this batch.
4. **Finish content and contact setup.** Confirm Phase 2 versus Phase 3, brochure/photos, real nearby places and amenity/proposed labels. Confirm final prices/display preference, location/entrance disclosure and project contact/WhatsApp details. Preserve the approved approximate placement; do not imply surveyed accuracy.
5. **Finish deferred email/onboarding delivery.** Owner last chose to defer live sending until a domain is available. Set up a verified sender/provider, Supabase SMTP and exact hosted Auth redirects, guarded invitation credentials, notification worker/scheduler and secrets. Review historical test jobs before enabling delivery. Test developer/sales invitations, password recovery and real consenting notification recipients. Four queued jobs are not delivered emails. The notification recipient is already project-configurable.
6. **Public-launch preparation.** Choose the permanent website origin and intended hosting plan, separate production resources/credentials as appropriate, review Google key restrictions/quotas, backups and restoration, monitoring and abuse controls. Explicitly authorize public access before changing the Vercel gate. Dashboard role permissions remain required. Complete real-device acceptance and buyer-link/QR checks before launch.

## Recommended next implementation batch

After the owner confirms this order: diagnose the reported blank satellite sections, then finish hosted bulk-save/new-project regression. QR generation is the next unfinished V1 feature. Email delivery can proceed when the owner provides a sending domain; it need not block map/QR implementation.

Current application links and original release details remain in [Vercel staging](VERCEL_STAGING.md); this review takes precedence for the observations above. Historical progress documents are implementation history and can contain superseded pending statements.
