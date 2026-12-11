# Phase 2 progress

Implemented 11 November 2026: private project creation, editing and overview. The following sections record each completed batch. The public map remains the preserved fixture until the viewer integration phase.

## Implemented

- Admins and developer owners create projects in workspaces they manage. Sales members can view their organisation's projects but cannot create or edit project content.
- Shared create/edit form: name, description, location label, optional paired entrance coordinates, contact name/phone/email/WhatsApp, highlights, accent colour, area unit, price visibility and perspective preference.
- Required name/workspace with optional remaining content so onboarding can start with an incomplete private draft. All saves stay in draft state.
- Server validation, bounded database columns/checks, immutable internal/public project IDs, existing tenant RLS and column privileges.
- Conditional updates using the original database `updated_at` value reject stale saves. Form fields retain entered values on validation errors.
- Database trigger records project creation/update actor, organisation and project ID in private access events. It does not log contact/content payloads.
- Project directory links to creation; saved overview displays current draft values and an Edit action for authorised users.

## Database

Applied `supabase/migrations/202611110002_project_details.sql` through the `apexplot-dev` SQL Editor after PostgreSQL tests passed. This extends `projects`; it does not create public access, file buckets or publication capabilities. Like the foundation migration, its SQL Editor execution is not registered in Supabase CLI migration history. Do not rerun either migration on the existing project; reconcile CLI history before adopting `db push`.

New columns: `description`, `location_label`, `entrance_latitude`, `entrance_longitude`, `contact_name`, `contact_phone`, `contact_email`, `whatsapp_phone`, `highlights`, `accent_color`, `area_unit`, `show_prices`, `perspective_enabled`. Highlights are bounded newline-separated text. Display choices are explicit typed columns. Entrance coordinates identify an access point and are not survey corners or layout alignment evidence.

## Verification

- 26 automated tests passed, including organisation/role boundaries, malformed settings/coordinates, stale update rejection, audit actor and form parsing.
- TypeScript, formatting and production build passed.
- Hosted Chrome: created `ApexPlot development` and `Phase 2 verification draft`, edited its name/location/description and verified the saved overview.
- Entered an invalid WhatsApp number: server returned a validation error and retained the edited name; clearing the invalid value allowed the save.
- Inspected the edit form in the Chrome iPhone 16 Pro Max responsive preview (440 CSS pixels); this does not replace physical-device testing.
- Browser screenshots: `tmp/phase2-batch1/project-overview.png`, `project-edit-mobile.png` (ignored by Git).

The clearly labelled development draft remains in the hosted development database for review; it is not a published customer project. The original Crystal City prototype is still separate. No PDF has been uploaded through the application in this batch. No dependencies or external account setup were required. Work continued on Sol 6.1 without a model switch.

## Next batch

Private source-file storage and upload metadata, photos/documents with explicit intended visibility, plus amenities/nearby content forms. Uploads must not publish files or replace approved geometry automatically. Email-domain setup remains a separate open Phase 1 prerequisite for external onboarding.

## Second batch — private files and curated content

Implemented 11 November 2026. Migration `202611110003_files_and_content.sql` was applied to `apexplot-dev` through SQL Editor after PostgreSQL tests passed. It creates `project_files`, `amenities`, `nearby_places`, private storage bucket `project-files`, explicit grants/RLS, checked completion/archive RPCs and resource audit triggers. CLI migration history still needs reconciliation before any future `db push`.

Files share one metadata register with a `kind` of source/photo/document, rather than separate source/asset tables. They share upload, access and archive behaviour; source-specific restrictions remain explicit in SQL. File paths are generated from organisation/project/file UUIDs and cannot be changed. Revisions create new records/objects. Source plans do not replace viewer geometry.

- Source formats: PDF, DWG, DXF; photos: JPEG, PNG, WebP; buyer documents: PDF. Maximum 20 MiB per file. Files upload directly using the signed-in browser's Supabase session, avoiding an application-server request-body proxy.
- Metadata reservation starts pending. Storage insert policy requires an authorised matching reservation. Application completion checks the header and byte count; database completion checks the stored object's MIME/size against its record before marking ready.
- Source originals are restricted to project managers. Same-workspace sales users may download ready, non-archived photos/documents. Another organisation and anonymous callers cannot access these private records/objects.
- Downloads use short-lived (60-second) signed attachment URLs. Already-issued URLs remain valid until expiry. No public bucket or permanent public object URL is used.
- Caption, display order and intended buyer visibility can be edited. Buyer visibility is draft intent only; source files cannot be marked for buyers. Publishing remains a later workflow.
- Archive/restore preserves bytes and metadata; no permanent-delete UI or object overwrite permission. An incomplete upload remains visible for archiving/retry. Large, resumable transfers beyond the initial standard-upload path remain follow-up work.
- Amenities record Existing / Under construction / Proposed / Unconfirmed explicitly. Nearby places store category, optional coordinate pair and optional distance with unit and road/straight-line/developer-estimate basis.
- Owners/admins add, edit and archive/restore content; sales can read their organisation's content. Resource edits use captured edit versions to reject stale saves. Successful saves advance only that form's edit version. Controlled forms prevent automatic native resets from changing status/checkbox defaults after a server action.

### Verification for the second batch

- 33 tests passed. Tests execute the actual migrations and PostgreSQL policies in PGlite; minimal `storage.buckets`/`storage.objects` adapters represent Supabase-owned tables. They cover unauthorised storage writes, source restrictions, tenant boundaries, completion checks, archive/restore, immutable file identity and content validation. They do not emulate the entire Storage HTTP service.
- Hosted admin browser: uploaded the supplied 408 KB PDF to the verification project's private source storage, completed it, downloaded it, archived and restored it. Download controls disappeared while archived and returned after restoration.
- Hosted admin browser: added `Verification amenity` as Unconfirmed with an explicit development-only description; added `Verification landmark` with no invented distance. Checked amenity archive/restore and repeated saves. New-form status/category defaults remain Unconfirmed/Other after a save.
- Hosted anonymous Data API requests to `project_files`, `amenities` and `nearby_places` returned 401. Separate owner/sales hosted browser journeys remain pending Phase 1 email/account setup; their permission policies have automated coverage.
- Inspected the content editor in Chrome's iPhone 16 Pro Max responsive preview (440 CSS pixels). This is not physical-device testing. Screenshots are in `tmp/phase2-batch2/`, ignored by Git.
- TypeScript, formatting and production build passed. No new package, privileged server key or model switch was needed.

Header checks are format checks, not malware scanning or CAD conversion. No real DWG/DXF or large-file browser transfer was available for end-to-end verification; CAD header validation is covered by unit tests. New private uploads are separate from the existing publicly served local prototype PDF fixture. The fixture's release/publication decision remains part of launch preparation.

The verification project retains its private PDF and clearly labelled test content for review. Public buyer pages, published snapshots, real map alignment, layout revisions and inventory are not implemented by this batch. Next comes the assisted layout-preparation/import workflow using stable plot IDs and reviewed geometry, then Google satellite integration in Phase 3.

## Third batch — prepared layouts and private review

Implemented 11 November 2026. Migrations `202611110004_layout_revisions.sql` and `202611110005_layout_validation.sql` were applied to `apexplot-dev` through SQL Editor. PostGIS was enabled in the `extensions` schema. Both scripts are versioned locally; SQL Editor does not register CLI migration history. Do not rerun them on this project. Reconcile history before using Supabase CLI `db push`.

- Added `layout_revisions`, `plots` and `plot_geometries` with tenant/project foreign keys and RLS. Revision records hold immutable source geometry, source file, validation report and import key; plot UUIDs remain stable across revision-specific labels, aliases, source areas and rings.
- Only platform operators import prepared JSON against a ready, non-archived source PDF/CAD. This is assisted geometry preparation, not automatic PDF/CAD conversion. Duplicate request retries reuse the same revision; conflicting reuse fails. Import writes are atomic and revision numbering is serialized per project.
- Owners/admins can inspect revisions and record a plan/schedule review or correction request. Sales sees only reviewed revisions in its workspace. Direct table mutations and anonymous reads are denied. Review records are final; corrections require another revision.
- PostGIS checks closed/valid/nonzero rings, parcel overlap, parcel/road interior intersections and optional boundary coverage. Shared edges are permitted. Malformed payloads fail; structurally valid geometry with topology errors is retained as `needs_correction` for inspection and cannot be approved. No automatic repair is applied.
- Private SVG preview supports plot/alias search, selection, zoom/focus and a source-area schedule, including combined parcels. The geometry issue list can be expanded. Geography remains explicitly pending even after plan review; imports/reviews never publish or replace the buyer fixture.
- See [operator format and workflow](LAYOUT_IMPORT.md) for columns, limits and revision rules.

### Verification for the third batch

- **40 local tests passed**, including import atomicity/idempotency, stable IDs through label changes, historical schedules, tenant/role boundaries, final review immutability and invalid-input rejection. PGlite runs the revision migration unchanged but substitutes the private spatial validator because its runtime lacks PostGIS.
- **9 real hosted PostGIS checks passed** via `supabase/checks/hosted-layout-checks.sql`: valid/self-crossing geometry, shared edges, identical overlaps, road intersections, boundary coverage, duplicate labels/keys, unclosed rings and geographic-format rejection.
- **6 real hosted workflow checks passed** via `supabase/checks/hosted-layout-workflow.sql`: retry identity, stable parcel IDs, preserved historical schedules, recorded review, alignment still pending and final-review protection. The synthetic revisions were rolled back.
- Hosted admin browser imported the existing Crystal City example against the private uploaded PDF. **35 parcels were saved; 13 intersections in the old preview geometry were found.** The revision remains `needs_correction`, with approval disabled. No geometry was approved or published. See [source finding](SOURCE_ASSESSMENT.md).
- Anonymous Data API calls to all three new tables returned 401. Separate hosted owner/sales browser journeys still await account/email setup; automated database checks cover their permissions.
- Checked desktop and Chrome iPhone 16 Pro Max responsive view (440 × 956 CSS pixels), including compact zoom controls, plan selection and schedule search. This does not establish actual phone performance. Screenshots in ignored `tmp/phase2-layouts/`: `layout-mobile.png`, `layout-desktop.png`, `hosted-postgis-checks.png`, `hosted-workflow-checks.png`.
- TypeScript, formatting and production build passed. No new package, privileged application key or model switch was needed. No GitHub remote/push or deployment was made.

The persisted review is revision `7153b9fc-3501-4bb0-aa88-55fdd747e924` on the development verification project. The next geometry task is to correct the prepared rings against the source, confirm the phase extent and review a new revision. Google setup, geographic control/alignment, reusable buyer map, inventory and public publishing remain separate work. Topological comparisons are bounded but pairwise; a 500-plot performance test remains outstanding.

## Follow-up batch — corrected source geometry

Implemented 11 November 2026. Replaced the demo's independent straight-edge approximations with shared PDF vector-stroke centres and source intersections. Added a source-fingerprinted geometry fixture and reproducible preparation/check script. Python verification tools are isolated in a temporary environment and are not application dependencies. No schema migration was required.

- Imported corrected Revision 2 (`e9fcb6a5-c761-448c-ba52-117679edb5ba`) through the application against the same private PDF. Hosted PostGIS reports zero errors and `ready_for_review`. Revision 1 retains its 13 errors and original rings.
- Preserved the 35 parcels, 39 plot references, combined 101–105 source area and stable external keys. Browser selection of that parcel in both revisions showed the same UUID: `8dde40b3-e072-4fa3-ab58-b6cd758631e7`.
- Changed preview focus/label placement to an area centroid so adding subdivision nodes on a shared edge does not pull the label to one side. Both the private SVG preview and prototype use the helper.
- **42 local tests passed**; source regeneration/GEOS checks passed; TypeScript, formatting and production build passed. The corrected source overlay was visually reviewed. The hosted import exercised the existing authoritative PostGIS validator without changing its rules.
- Checked the corrected prototype's overhead and perspective views at Chrome's existing 440 × 956 mobile preview; this is not physical-device or measured frame-rate testing. Captures: `tmp/phase2-layouts/corrected-revision.png` and `corrected-prototype-mobile.png`, ignored by Git.

Revision 2 is ready for the developer's plan/schedule review, with geographic alignment and current phase extent still pending. No approval, publication, Google API setup or repository push occurred. Buyer UI redesign, database-backed reusable viewer and real Google placement are the next implementation batch. Email/domain and owner/sales hosted browser journeys remain open as previously recorded.
