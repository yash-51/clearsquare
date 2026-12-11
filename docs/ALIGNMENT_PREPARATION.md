# Layout placement

## Approximate visual placement (start here)

From a validated revision choose **Place layout on satellite map**. Search a landmark or paste latitude, longitude, open the result, pan to the phase and use **Place** to position the prepared plan at the map centre. Drag the green **Move layout** handle to move the whole plan. Rotation, uniform size, opacity and undo controls support visual adjustment on desktop and mobile. No plots need to be redrawn. Searches change the viewing camera, without silently moving an existing placement.

Add phase/entrance notes, confirm the approximate nature of the placement and save. The latest visual draft can be reopened and adjusted. A source-phase screenshot is enough to identify the area for this workflow; it does not itself save a geographic transform. Yash still needs to check which prepared parcels correspond to the marked phase and the entrance/orientation. The app moves the complete imported revision together, without inventing a surveyed whole-site boundary.

The saved `apexplot-visual-placement-v1` evidence stores centre longitude/latitude, clockwise rotation and longest-side ground span, operator phase notes, confirmation and explicit `approximate: true` / `operator_visual` provenance. Uniform scale respects the plan's up/down axis. Areas, source rings and original revision stay unchanged. Opacity is a viewing control, not geographic evidence. Labels are capped at 100 for the private editor; all supplied polygons remain visible. No imagery or Places results are persisted.

Migration **202611140009_visual_placement.sql** adds an operator-only RPC using the existing append-only `layout_alignment_drafts` history. It validates the revision/source, transform limits and approximate/confirmation flags, locks the revision, detects stale edits, keeps retries idempotent and audits new versions. Both coordinate and visual drafts share version numbering and stale-edit detection. Owning managers can read drafts; sales/anonymous users cannot. Saving does not approve geography, publish a buyer map or replace the source geometry.

The advanced coordinate workflow below remains available for later verification. It is not a prerequisite for this initial visual draft.

## Advanced independent coordinates


Implemented 14 November 2026. From a validated layout revision, choose **Prepare alignment evidence**. The operator can select four corners on the PDF-derived plan, enter independent site coordinates and save an immutable private draft. Organisation owners can read their own drafts; sales and anonymous users cannot. This batch does not approve or publish geographic geometry.

### Inputs for independent verification

1. Confirm which source parcels form the current phase and identify the entrance. The existing imported plan has no verified whole-site boundary.
2. Identify three well-separated, non-collinear plan corners A/B/C and a fourth different corner D to check placement.
3. Supply their latitude/longitude from survey control, geographically referenced CAD or independent on-site GPS measurements. Include the source, date/method and stated accuracy in metres. A CAD file using only local coordinates does not establish geographic placement by itself.

The restaurant pin identifies the neighbourhood only. It is not a project corner. Coordinates are not inferred from it or digitized from Google imagery. Use the visual workflow above while independent correspondence is unavailable. CAD is useful if it supplies that missing information; no CAD converter is required for this screen.

### Fit and review boundaries

The calculation fits uniform scale, rotation and translation from A/B/C in a small Web Mercator neighbourhood, respecting the plan's up/down y-axis. D is excluded from fitting. Diagnostics report ground-distance control RMS and independent check error, a tolerance of twice the declared coordinate accuracy (minimum 1 metre), and scale/rotation. The tolerance is a draft diagnostic, not a survey standard or an approval gate. Consumer GPS supports only approximate placement.

The fitter rejects nonexistent/closing vertices, duplicate points, collinear controls, controls over 5 km apart and a transformed plan extending over 5 km from the controls. It never stretches axes independently or changes source saleable areas. A poor fit can be saved as evidence for correction, with its warning retained. No fit automatically changes `layout_revisions.alignment_status`, creates approved PostGIS geometry or enables a buyer overlay. Those require the subsequent placement review batch.

### Coordinate storage and access

Migration **202611140008_alignment_drafts.sql** creates `layout_alignment_drafts`: `id`, organisation/project/revision links, per-revision `version`, `request_key`, bounded `evidence` JSON, `prepared_by` and `created_at`. Evidence includes four revision-specific vertex references, their independent coordinates, source/accuracy notes and phase notes. The evidence is canonical; diagnostics are recomputed, rather than trusted from a browser payload.

RLS limits reads to platform admins and the owning organisation's managers. No authenticated user can directly insert/update/delete drafts. `save_alignment_draft` rechecks platform-admin identity, valid revision/source, bounded evidence and existing corner references. It locks the revision, detects a changed latest draft and keeps retry keys idempotent. Each successful new version records `layout_alignment_drafted` in the private audit log. Previous drafts remain immutable; the UI lists the latest ten.

The migration was applied to hosted development through SQL Editor. Reconcile CLI history before `db push`; do not rerun the already-applied migration. No service key was added and no real control coordinates were fabricated or saved.

### Earlier coordinate verification

- Four mathematical/provenance tests cover known transforms and both y-axis conventions, D's independence, poor checks, nonexistent/duplicate/collinear/distant points, provenance and finite coordinates.
- Two database workflow tests exercise the actual migration/RLS/RPC for scope, denied writes, idempotency, stale edits, invalid input and unchanged geographic approval. PGlite's existing PostGIS validator stub is irrelevant to this evidence-only migration.
- Hosted `supabase/checks/alignment-drafts.sql`: nine checks passed; all synthetic evidence/audit rows rolled back.
- Signed-in Chrome loaded the actual corrected Revision 2 and selected a source corner; its referenced feature/corner and marker agreed. Coordinates stayed blank. Desktop and responsive 440 × 956 / 320 × 568 checks covered plan/fields; no physical-device performance claim.
- The satellite workbench's crosshair now visibly says **Reset**, explains its purpose in a tooltip and resets centre, zoom, pitch and bearing. It does not request browser GPS access.

Evidence screenshots are in ignored `tmp/phase3-alignment/`. The actual owner/sales browser journeys, real measured coordinates, reviewed overlay and public publication remain pending.

## Saved placement and precision tools (14 November 2026)

The operator's current whole-PDF placement is saved in hosted development as visual draft 1. The editor starts from that transform and opens its map once, with editing locked. It no longer defaults back to a landmark. The most recent visual draft is queried independently of the ten-row history, so later coordinate drafts cannot make the saved visual placement disappear. Centre/Reset frames the complete drawing; search moves the camera only. Unlock explicitly to change position, then use **Save and lock placement**. Locking alone does not save edits. A browser unload warning protects unsaved transform/notes changes; undo restores both.

The next alignment tools are now implemented:

- Numeric rotation and drawing span, 0.1-degree adjustments, geographic north/south/east/west nudges from 0.1 to 5 m, opacity and outline-only mode. Source rings and saleable areas stay immutable.
- Expand workspace uses browser full-screen with a resizable map and exits through its button or Escape. Standard layout remains available when a browser does not support full-screen.
- Source calibration takes two known dimensions with endpoints on the original plan, at least 30 degrees apart. Feet convert to metres; a uniform scale is proposed only when both estimates agree within 2% and the supported drawing-size range. Extent includes access roads and is explicitly not a phase boundary.
- Guided matching pairs source corners A/B/C with operator-selected site positions. D is withheld from the similarity fit and reports the remaining mismatch. The visual review threshold is separate from the independently supplied coordinate-accuracy workflow. Applying is blocked for incomplete, degenerate or out-of-threshold matches. This remains approximate operator evidence, not a survey claim.
- Both tools append their inputs and diagnostics to the editable draft notes when applied, within the existing 2,000-character bound. Raw in-progress picks are session-only. The resulting transform and notes use migration 009's existing append-only save, stale-edit detection and idempotency contract. No new migration or public access is introduced.

Files are separated into source extent/calculation helpers, shared fit math, source corner picker, numeric input, size calibration, matching form, editor orchestration and satellite rendering. Geometry/control edits do not reopen the satellite session. Expansion or navigation can request newly visible imagery; the 2,000/day and 120/minute guards, one-hour expiry and billing alerts are unchanged.

For this fixture, the two printed 36 ft and 25 ft sides of plot 128 (prepared corners 1→2 and 2→3) suggest full drawing spans of about 101.94 m and 101.92 m (0.02% disagreement). This confirms those two source dimensions are mutually consistent; it does not establish a geographic boundary or validate every dimension of an N.T.S. drawing. The user's saved placement remains about 105.67 m at 13 degrees. Calibration was tested and undone, preserving that saved baseline. Site corner correspondence and boundary/entrance review remain necessary before approval or buyer publication.

## Mobile and alignment review batch — 14 November 2026

Owner confirmation in this batch: the entrance is on the **30-ft side access road beside plots 101–105**, opposite Magical Foods, with the three longitudinal road corridors as the visual reference. The earlier confirmation covers the **whole PDF**, including 101–105, 106 and the amenity area. This identifies the entrance side; it is not an exact gate coordinate or a new approval of the far wall. The existing site pin remains a landmark. Directions stays disabled until an entrance destination is supplied.

Read-only Chrome review confirmed that saved visual draft 1 still loads locked at **13° / 105.667 m**, with unchanged notes and pending geographic approval. No transform, source rings, areas, database rows or approval state was changed in this batch. Source calibration now permits dimension comparison while placement is locked; applying a proposed size still requires unlocking. The result compares the current and proposed drawing spans and the percentage change.

The supplied `U-255-Model.pdf` and the repository copy have identical SHA-256 hashes. Re-running `scripts/prepare-crystal-city.py --check` in the existing geometry virtualenv reproduced all 35 parcels and four roads, with zero parcel/parcel or parcel/road interior overlaps. The source is marked N.T.S.; the following are scale diagnostics, not surveyed distances.

| Source dimension checked | Prepared endpoints (one-based) | Implied complete drawing span |
| --- | --- | --- |
| Plot 128, 36 ft | 1 → 2 | 101.944 m |
| Plot 128, 25 ft | 2 → 3 | 101.924 m |
| Combined 101–105, top 151 ft | 1 → 2 | 102.993 m |
| Combined 101–105, bottom 152 ft 4 in | 4 → 5 | 101.910 m |
| Plot 106, top 46 ft 10 in | 1 → 2 | 101.882 m |
| Plot 106, bottom 45 ft 9 in | 12 → 13 | 101.872 m |
| Plot 134, right 70 ft 8 in | 2 → 4 | 101.910 m |

The two-axis fit from plot 128 proposes **101.938 m** (82.797 m wide), about **3.53% smaller** than the saved drawing span. Four longer withheld edges agree within 0.07% of that span; the 151-ft label differs by about 1.04%. These samples support approximately consistent source proportions. They do not establish correspondence between the drawing edges and site walls, and do not justify stretching one axis or moving individual parcels to make a screenshot fit. The drawing extent includes access-road extensions beyond the saleable plots.

Next review needs exact source-to-site matches around the phase (A/B/C and withheld D) and the entrance point. The owner's earlier 138/127 far-wall description can guide that review but was not independently verified here. Use the existing matching tools for an approximate draft, or survey/georeferenced CAD for stronger verification. Preserve the current locked draft until a replacement can be reviewed. Local audit calculation and logs are under ignored `tmp/phase3-mobile-review/`.
