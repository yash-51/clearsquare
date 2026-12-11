# Crystal City Phase III — source assessment

Inspected 11 November 2026. Source: `U-255-Model.pdf`, supplied by the user. The unchanged local copy is retained at `src/fixtures/source-plans/crystal-city-phase-iii.pdf`. It was moved outside the public folder on 15 November during deployment preparation and excluded from the Vercel upload. Project managers use the private uploaded source through the workspace.

## Observed in the drawing

- One A0 page, 2384 × 3370 PDF points, produced by AutoCAD 2010.
- Vector paths and some text; no embedded page scan. Many letters/numbers are outlined paths, so ordinary text extraction misses plot numbers and the area statement. Visual inspection was required.
- Project: Crystal City, Phase III. Measurement plan of Survey No. 255/Part, “As Per Vahiwat”, Uruli Dewachi, Taluka Haveli, District Pune.
- Drawing date: 15 September 2026. North arrow shown; scale marked N.T.S. (not to scale).
- References 101 through 138, plus 112A: 39 references total. References 101–105 have one shared boundary and one combined area: 35 selectable parcel features.
- Two 18-foot internal roads, a 30-foot cross-road and a 30-foot side access road. Amenity space/clubhouse and a well are marked. Existing/proposed status is not stated.

## Area statement transcribed

The displayed unit is square feet, consistent with the plan's foot dimensions and the repeated 36′ × 25′ = 900 parcels. Developer confirmation remains required.

| Plot references | Area per parcel (sq ft) |
| --- | ---: |
| 101–105 combined | 10,000 |
| 106 | 3,050 |
| 107 | 2,378 |
| 108–118 | 900 |
| 112A | 555 |
| 119 | 2,095 |
| 120 | 2,080 |
| 121–132 | 900 |
| 133 | 2,055 |
| 134 | 3,530 |
| 135 | 1,800 |
| 136–138 | 1,350 |

## Geometry preparation

The current plot topology and boundary centres are stored in `src/fixtures/crystal-city-geometry.json` and consumed by `src/fixtures/crystal-city.ts`. They are reconstructed from the PDF's cyan/red/black vector strokes and compared with the rendered page. This is assisted preparation for this specific drawing, not an automatic importer for arbitrary PDFs. The source PDF is unchanged.

Roads and parcels share their source coordinate system. Source area values are independent of the preview projection. Interior hatch marks, measurement lettering and title-block graphics are not part of the interactive geometry. The well symbol is rendered separately from the adjacent parcel.

## Location evidence and unresolved items

- User supplied a Magical Foods Google Maps link and screenshots identifying the site opposite the restaurant; the red annotation identifies the current layout area.
- The screenshot's coordinate text is 18.452715, 73.953470. This is retained as a **landmark reference only**, not a verified project centroid or corner.
- The mobile screenshots are rotated. Their orientation and red outline cannot establish an accurate transformation for this N.T.S. drawing.
- Confirm which part of the PDF corresponds to the red-marked phase, actual corner/control-point coordinates, access/entrance and orientation before geographic placement. CAD is not necessary to start; surveyed coordinates or georeferenced CAD may be needed for reliable alignment.
- No availability, prices, developer contact, amenity completion, facing confirmation or approval evidence was supplied.

The first build therefore presents a standalone plan with a clear alignment-pending label. Live Google imagery is deferred at the user's request until their Google Cloud setup is ready.

## Prepared-import validation finding — 11 November 2026

The third Phase 2 batch imported the existing preview geometry into a private revision with 35 selectable parcels (39 references). PostGIS reported **13 parcel/road interior intersections** in that traced geometry. The revision is `needs_correction`; approval is disabled. These are issues in our prepared display polygons, not evidence of defects in the real project or its legal boundaries.

The affected parcel references are 101–105 (two road intersections), 106, 107, 119, 120, 133, 134 (two), 135, 136, 137 and 138. Compare the parcel and road rings against the authoritative PDF vector paths/render, correct the prepared data and import a new revision using the same stable parcel keys. Reliable CAD may simplify that work. Do not silently clip parcels, reduce source areas or relax validation merely to obtain a passing report.

The example intentionally omits a project boundary because the current phase extent is unverified. It preserves the unsplit 101–105 parcel and its combined source area. Plan review, geographic alignment and publication are separate decisions; none has been completed for this imported revision.

## Corrected trace — Revision 2

Reconstructed 11 November 2026 from shared centres of the PDF's red/cyan/black boundary strokes. The access-road boundary now follows the source's segmented line; parcel rows, sloping bottom edges and road caps reuse the same intersection nodes. The unchanged source is fingerprinted in `src/fixtures/crystal-city-geometry.json`; `scripts/prepare-crystal-city.py --check` reproduces it and checks its local topology.

The source overlay in ignored `tmp/pdfs/corrected-source-overlay.png` was inspected against the complete plan render. Source-stated areas, all 39 references, the 35 selectable parcels and unsplit 101–105 group are preserved. No source PDF was edited. The old affected revision remains intact.

Hosted PostGIS accepted Revision 2 (`e9fcb6a5-c761-448c-ba52-117679edb5ba`) with **zero geometry errors**, status `ready_for_review`. Local GEOS also found no parcel/parcel or parcel/road interior intersections. The phase-boundary and geographic-alignment warnings remain, and no approval/publication was performed. Passing topology does not verify survey accuracy or resolve the extent shown in the user's satellite annotation.
