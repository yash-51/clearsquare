# Prepared layout import

## Automatic draft preparation

After migration `202612110035_layout_preparation.sql` is applied and the layout worker is running, newly verified DXF and PDF source uploads queue preparation automatically from either Files or Layout. In Layout, a platform admin selects **Review prepared draft**, compares the plan and schedule against the original, and opens **Place layout on satellite map**. The existing review and publication controls still apply. Previous source uploads are not reprocessed automatically.

- **DXF:** Export one phase in model space, with drawing units, straight closed polylines, plot labels inside their polygons, and separate layers for roads, the site boundary, and amenities. Blocks, curves, and unlabelled lots may need a simpler export.
- **PDF:** Export one vector page. If selectable text is missing, an offline OCR pass reads labels and dimensions. Some CAD exports draw boundaries as adjacent colored triangles, which the worker can join into vector faces. Compare results with the original. Scanned sheets still need a vector export because OCR alone cannot establish parcel geometry.
- **Measurements:** The first version reads supported printed area and dimension strings near the plot label. Confirm them in the schedule. Missing measurements stay blank. A PDF's page units do not give it a real-world scale.
- **Appearance:** The private buyer preview uses the same shared road, planting, amenity and selected plot styling as the published viewer. The worker only produces layout data.
- **Buyer map editing:** Platform admins can choose **Adjust layout on buyer map** to move, rotate, resize and save approximate placement directly over the buyer preview. The **Asset library** panel lets them add, move, rotate, resize or remove a tree, gate or sign, and turn off automatic roadside trees for that revision. Custom assets are stored in the drawing's local coordinates and included in the next full publication. Saving asset edits requires migration `202612110036_layout_asset_library.sql`.
- **Existing projects:** The draft cannot replace existing plot identities with different keys. Hand-prepared projects may need the manual import and identity reconciliation workflow below.

Run the worker separately from Next.js and the Cloudflare request handler. It polls a database queue, processes one private source at a time, and claims work using leases so multiple workers can run without opening duplicate revisions. Run it as a trusted service with the Supabase project URL and server secret in its environment. Keep the environment file private.

```powershell
uv run --python 3.13 --with-requirements workers/layout/requirements.txt --env-file .env.local python workers/layout/run.py
```

For OCR on a local worker, install Tesseract's English language data and set `TESSDATA_PREFIX` to the directory containing `eng.traineddata`. The Docker image includes it.

For an isolated worker, build from `workers/layout` using its Dockerfile. Pass environment variables through the host's secret configuration. Run the container as its non-root user with CPU and memory limits and a writable temporary directory. The standard Next.js release workflow does not start this process.

## Manual fallback

For sources that need manual preparation, developers upload the original through Files and an operator imports the prepared plot rings and schedule in Layout.

## Workflow

1. Upload a source PDF/DWG/DXF and wait for its ready state.
2. Prepare closed parcel/road polygons in the source coordinate system. Preserve source-stated areas independently of polygon area. Do not invent divisions for combined parcels.
3. Choose that source in Layout and load prepared JSON. The existing Crystal City example is only for its matching supplied PDF.
4. Import. Structural errors reject the request atomically; geometry issues produce an inspectable `needs_correction` revision. A passing result becomes `ready_for_review`.
5. Compare the private preview and schedule against the source. Correct issues in a new revision. Owners/admins can approve the plan/schedule or request corrections with a note; sales cannot review/import.
6. Geographic placement, phase extent confirmation and publication follow separately. A reviewed local plan still has `alignment_status = pending`.

The old Crystal City trace produced 13 parcel/road intersections in Revision 1. The current example was rebuilt from shared source vector lines and imported as Revision 2 with zero geometry errors. Plan approval and geographic placement are still pending. See [source assessment](SOURCE_ASSESSMENT.md).

## Format

```json
{
  "format": "apexplot-layout-v1",
  "coordinates": "local",
  "unit": "metres",
  "y_axis": "up",
  "title": "Example prepared plan",
  "notes": "Source areas require developer review.",
  "plots": [{
    "key": "parcel-001",
    "label": "1",
    "kind": "plot",
    "source_area": 100,
    "area_unit": "sq_m",
    "aliases": [],
    "note": "",
    "ring": [[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]]
  }],
  "features": []
}
```

- `unit`: `pdf_points`, `metres` or `feet`; `y_axis`: `up` or `down`. These describe local XY values, not longitude/latitude. No geographic conversion is inferred.
- `key`: stable project-specific identifier, 1–80 ASCII letters/digits/dots/underscores/hyphens, beginning with a letter/digit. Keep it unchanged when a parcel's label or shape is corrected. Never reuse an existing key for a different parcel.
- `kind`: `plot` or `group`. A combined parcel stays one polygon with its combined source area; aliases preserve its individual references for search.
- `source_area`: positive source value or `null`; `area_unit`: `sq_ft`, `sq_yd` or `sq_m`. Drawing area is not substituted for a missing source value.
- `features`: objects with `key`, `label`, `kind` (`road`, `amenity`, `boundary`) and `ring`. Use at most one boundary and only when its extent is known. Missing boundaries are flagged for review, not fabricated.
- Rings repeat their first XY point at the end. One exterior ring per object; holes/multipolygons and automatic CAD conversion are outside this import version.

Limits: JSON under 750 KB, 1–500 parcels, up to 100 site features, 4–1,001 points per ring, 20,000 total vertices, finite coordinates within ±10,000,000. Title 2–160 characters; notes 4,000; plot labels/aliases 80; up to 20 aliases per parcel; parcel note 1,000. Keys and parcel labels must be unique within their collections. Parser: `src/features/layouts/validation.ts`; authoritative spatial checks: migration `202611110005_layout_validation.sql`.

## Revision storage and access

| Table | Important columns |
| --- | --- |
| `layout_revisions` | UUID, organisation/project/source UUIDs, revision number, idempotency key, local features, validation report, status, alignment status, preparer/time, reviewer/time/note |
| `plots` | Stable UUID, organisation/project UUIDs, external key, creation time, reserved retirement time |
| `plot_geometries` | Revision + plot UUID key, organisation/project UUIDs, label, kind, aliases, source area/unit, note, local ring |

Every import is a new immutable schedule. The same parcel key resolves to the same plot UUID; old labels, areas and shapes remain attached to their original revision. Omitting a parcel from a new revision does not erase history or retire its identity. Split/merge/retirement reconciliation is future work and must not be represented by silently reassigning keys.

An import key identifies one submission. A retry with the same payload/source returns the existing revision; different data with an already-used key is rejected. Reload the import form for a new submission after a completed import.

Authenticated users have scoped SELECT policies, not direct table write privileges. Checked import/review RPCs enforce roles and audit changes. No anonymous/public read is granted. Final reviews cannot be overwritten. The application never treats a plan review as publication or survey approval.

## Verification

`npm test` covers structure and database role/revision behaviour. PGlite substitutes the private PostGIS validator only. Run the versioned SQL checks against a development database with migrations 001–005 installed for actual PostGIS and RPC checks. `hosted-layout-workflow.sql` uses the earliest existing operator revision to select a development project, source and preparer identity, then rolls its synthetic records back. Inspect that seed selection before reuse; do not run this workflow check against production.

Both new migrations were already applied through SQL Editor to `apexplot-dev`. Reconcile CLI migration history before `db push`; do not rerun these scripts on that project. A valid report checks topology, not source fidelity, survey accuracy, physical-device performance or legal approval.

## Reproducing the corrected Crystal City fixture

The source-specific preparation script reads the unchanged PDF and its thick vector-stroke centres, resolves their shared intersections, and writes `src/fixtures/crystal-city-geometry.json`. The source SHA-256 guards its fixed path references. This is a reviewed preparation recipe for this one document, not a general PDF importer.

In a separate Python environment, install `pdfplumber==0.11.10` and `shapely==2.2.0`, then run:

```sh
python scripts/prepare-crystal-city.py --check
```

The check regenerates the geometry in memory, compares it structurally with the committed fixture, and uses GEOS to reject invalid polygons, parcel overlaps and parcel/road interior intersections. Without `--check`, the script writes a replacement fixture; visually compare it with the PDF before importing. The application consumes the checked-in JSON and does not require Python or those packages at runtime.

Shared source joins differing by at most 0.12 PDF points are represented by one centre node. Coordinates are rounded to six decimal places; edge subdivisions within 0.000002 PDF points are noded consistently to avoid floating-point slivers. These are documented source reconstruction rules; the database overlap validator is unchanged and still uses exact interior-intersection tests. No parcels are clipped or source areas recomputed. A display outline stays separate from the unverified phase boundary.
