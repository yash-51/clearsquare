# Crystal City local plan and schedule review

Prepared 15 November 2026 (Asia/Kolkata). Status: approved; developer review recorded on 15 November 2026 at 17:59:46 IST.

## Scope and source

- Project: Crystal City — Phase 2, `8b331a75-e4ec-4758-bd6e-1425d68d8341`.
- Revision 2: `e9fcb6a5-c761-448c-ba52-117679edb5ba`; initially `ready_for_review`.
- Uploaded source: `crystal-city-phase-iii.pdf`, ready and not archived. Downloading it through the developer panel produced a byte-identical file to the unchanged repository PDF.
- SHA-256: `16a624159edfca0cc83155d237f7944a0a07028aa15c5d48711fa54e4600b811`.
- The source title says **Phase III**, while the app uses **Phase 2** at the owner's prior request. Preserve both meanings explicitly; do not rename or edit the source to hide the difference.
- The source is marked N.T.S. The review checks source fidelity and local geometry, not surveyed ground distances, legal approvals or amenity completion.

## Checks completed

The complete source page and its area statement were rendered and inspected. All 35 stored geometry rows were compared by stable parcel key against the PDF-derived reconstruction: labels, kind, aliases, source areas, units and every ring coordinate matched. The revision's prepared features also matched: four roads and one amenity polygon. All 35 parcel identities are active and unchanged.

The source area schedule, interpreted in square feet consistently with its foot dimensions, is:

| Plot references | Source area per parcel (sq ft) |
|---|---:|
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

This is **35 selectable parcels / 39 plot references**. References 101–105 remain one combined parcel with their five searchable aliases; no individual divisions are invented. The source parcel-area sum is **52,293 sq ft**, excluding roads, amenity space and the separately shown well. It is not a surveyed whole-project area.

The reconstruction check reproduced the stored fixture with zero parcel/parcel and parcel/road interior intersections. A fresh hosted PostGIS validation independently returned zero errors, 35 parcels and 409 closed-ring vertices, matching the stored validation report.

## Retained limitations

- The owner previously identified the whole supplied PDF as the intended phase extent. There is no independently verified project-boundary polygon in the import.
- Fresh validation retains the geographic-alignment and missing-boundary warnings. Do not remove these warnings or add a fabricated surveyed boundary to pass review.
- Saved satellite placement, Phase 1 context and entrance marks remain approximate. Illustrative perimeter trees and amenity artwork are not evidence of real completed works.
- Local plan review does not change parcel rings, source areas, stable IDs, inventory, prices, publication state or the saved approximate transform.
- Sales may update availability only after the plan is marked reviewed. Sales pricing remains read only; publishing, source access and team administration retain their separate guards.

## Validation and evidence

The hosted revision is now `reviewed`, with the controlled developer owner recorded as reviewer. The developer inventory page no longer shows the layout-review prerequisite.

After approval, a hosted transaction using the actual authenticated sales-user subject could read all 35 reviewed parcels and successfully call `save_plot_availability`. The returned status, incremented version and sales actor were checked. Calling `save_plot_prices` was denied. The complete test transaction was rolled back, with zero retained probe inventory events.

The complete business-state fingerprint remained `cbfa0c48e8dc353410b47ea09db3836f` before approval, after approval and after the rolled-back test. Geometry, inventory including versions/timestamps, prices, publication and alignment history were preserved. Only review metadata changed permanently.

A subsequent, separately authorised browser check used the controlled sales login and the normal availability form. Plot 106 changed Available → On hold → Available, with both saves verified after full reload. All 35 parcel statuses matched their initial snapshot afterward. The two real saves remain in audit history as versions 2 and 3, with a newer timestamp; the earlier full fingerprint describes the rolled-back database check and does not describe this later audited UI check. The sales session was signed out afterward. Evidence is in ignored `tmp/sales-browser-check/`; see [controlled account testing](CONTROLLED_ACCOUNT_TESTING.md).

The preceding code verification passed 154 tests, TypeScript and formatting checks. This completion adds documentation only; physical-phone checks and live email delivery remain outstanding.

Evidence is retained locally in ignored `tmp/plan-review/` and `tmp/pdfs/plan-review-2026-11-15/`: source download, complete page render, area-statement crop, stored revision export, comparison result, prepared review note and UI screenshots. The original source remains unchanged.

The review success message was corrected to describe geographic verification and publication as separate workflows; it no longer claims publication is pending when an edition is already published.
